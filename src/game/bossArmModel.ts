import * as T from 'three';

/** Manufactured plate outline. Flat faces and one chamfer, not smooth muscle lofts.
 * All dimensions are rig-local; the existing boss root supplies giant scale. */
export function buildBossArm(out:number,armor:T.Material,joint:T.Material,register:(g:T.BufferGeometry)=>T.BufferGeometry,edgeSteel=armor,palmArmor=armor) {
  const upper=new T.Group(),fore=new T.Group(),hand=new T.Group();
  upper.name='Mastermind angular shoulder and upper arm';fore.name='Mastermind fork elbow and gauntlet';hand.name='Mastermind articulated mechanical palm';
  fore.position.y=-3.5;upper.add(fore);hand.position.y=-3;fore.add(hand);
  const add=(parent:T.Group,g:T.BufferGeometry,m:T.Material,p:number[],name:string)=>{
    const mesh=new T.Mesh(register(g),m);mesh.position.set(p[0],p[1],p[2]);mesh.name=name;parent.add(mesh);return mesh;
  };
  const plate=(parent:T.Group,w:number,h:number,d:number,p:number[],name:string,m=armor,taper=1,bevel=.055)=>{
    const x=w/2,y=h/2,c=Math.min(w,h)*.14,shape=new T.Shape();
    const pts=[[-x*taper+c,-y],[x*taper-c,-y],[x*taper,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c],[-x*taper,-y+c]];
    pts.forEach(([a,b],i)=>i?shape.lineTo(a,b):shape.moveTo(a,b));shape.closePath();
    const g=new T.ExtrudeGeometry(shape,{depth:d,steps:1,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,curveSegments:1});g.translate(0,0,-d/2);
    return add(parent,g,m,p,name);
  };
  const axle=(parent:T.Group,r:number,length:number,p:number[],name:string,m=joint)=>{
    const g=new T.CylinderGeometry(r,r,length,12,1);g.rotateZ(Math.PI/2);return add(parent,g,m,p,name);
  };
  // Reference shoulder cartridge has a short rounded outer cap, open spindle
  // toward the chest, and a visible gap before the long upper sleeve.
  axle(upper,.36,1.07,[0,0,0],'Shoulder axle');
  axle(upper,.32,.14,[out*.47,0,-.035],'Flush shoulder bearing guard',edgeSteel);
  plate(upper,1.43,1.03,.95,[out*.17,-.35,-.06],'Independent short shoulder cap',armor,.89,.09);
  plate(upper,.61,.64,.064,[out*.32,-.36,.495],'Pressed shoulder cartridge cover',joint,.89,.03);
  // The socket and elbow forks are still exactly where the arm contact rig
  // expects. Larger silhouette edits are limited to sleeve face and side rails.
  plate(upper,.43,2.39,.47,[0,-2.19,-.12],'Long upper structural rail',joint,1,.03);
  plate(upper,1.24,1.65,.82,[out*.13,-1.67,-.12],'Separate upper arm sleeve',armor,.81);
  plate(upper,.63,.96,.085,[out*.18,-1.52,.304],'Open rectangular upper arm recess',joint,.93,.03);
  plate(upper,.74,.22,.10,[out*.15,-2.26,.31],'Upper sleeve lower rolled lip',edgeSteel,.83,.028);
  for(const s of [-1,1])plate(upper,.16,.79,.45,[s*.36,-3.06,0],'Elbow fork cheek',armor,.91,.034);
  axle(fore,.30,.92,[0,0,0],'Exposed elbow hinge');
  for(const s of [-1,1]){
    plate(fore,.15,1.27,.29,[s*.25,-.64,-.025],'Paired forearm linkage',joint,.90,.026);
    plate(fore,.14,1.69,.18,[s*.40,-1.58,.22],'Long gauntlet side rail',edgeSteel,.86,.03);
    axle(fore,.19,.07,[s*.48,0,0],'Flush elbow hub',edgeSteel);
  }
  // Black strut inside the plate rails: no smooth mass bridges the elbow.
  add(fore,new T.CylinderGeometry(.09,.09,1.35,10,1),joint,[0,-.76,-.10],'Exposed forearm piston');
  plate(fore,1.04,1.32,.61,[0,-1.80,.015],'Long planar lower forearm plate',armor,.82,.068).userData.bossBreakPlate=true;
  plate(fore,.48,1.05,.046,[0,-1.69,.395],'Recessed lower forearm cartridge',joint,.81,.026);
  plate(fore,.64,.16,.075,[0,-2.37,.37],'Lower gauntlet conducting lip',armor,.81,.025);
  plate(fore,.41,.66,.342,[0,-2.54,0],'Exposed wrist connector',joint,1,.025);
  plate(fore,.76,.22,.58,[0,-2.80,.02],'Square wrist cuff',armor,1,.04);
  axle(hand,.22,.50,[0,.02,.26],'Wrist trunnion');
  // Positive Z is the palm contact face. Max Z=.435+.24+.06=.735.
  plate(hand,1.10,.91,.48,[0,-.08,.435],'Broad beveled palm',palmArmor,.91,.06);
  plate(hand,.73,.54,.045,[0,-.04,.14],'Dorsal hand panel',joint,.85,.025);
  const fingers:T.Group[]=[],tips:T.Group[]=[];
  for(let n=0;n<4;n++){
    const finger=new T.Group(),tip=new T.Group();finger.position.set((n-1.5)*.27,-.56,.31);
    hand.add(finger);finger.add(tip);tip.position.y=-.40;
    // Same matte material lets pin and shell batch into one draw per digit.
    axle(finger,.105,.23,[0,0,0],'Knuckle pin',palmArmor);
    plate(finger,.22,.34,.23,[0,-.18,0],'Proximal rectangular digit',palmArmor,.97,.027);
    axle(tip,.09,.21,[0,0,0],'Finger hinge',palmArmor);
    plate(tip,.21,.34,.21,[0,-.18,.01],'Distal rectangular digit',palmArmor,.85,.025);
    fingers.push(finger);tips.push(tip);
  }
  // A clearly opposed, two-segment thumb. Static mount bakes into the hand batch.
  const thumb=plate(hand,.28,.58,.30,[out*.64,-.22,.42],'Opposed thumb base',palmArmor,.85,.04);thumb.rotation.z=out*.65;
  const thumbTip=plate(hand,.25,.37,.27,[out*.77,-.59,.46],'Thumb terminal',palmArmor,.8,.035);thumbTip.rotation.z=out*.25;
  return {upper,fore,hand,fingers,tips};
}
