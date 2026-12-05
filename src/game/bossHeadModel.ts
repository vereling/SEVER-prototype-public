import * as THREE from "three";

type Palette = {
  black: THREE.Material;
  armor: THREE.Material;
  rubber: THREE.Material;
  plateSteel: THREE.Material;
};
type Attach = (
  geometry: THREE.BufferGeometry, material: THREE.Material, position: number[], scale?: number[]
) => THREE.Mesh;

// Sculpted crown/back casting. Each strip defines y, lateral width, front,
// rear, and cross-sectional exponent. A broad flat forehead rolls directly
// into the crown; the rear shell ends well above the chin to clear the neck.
function casting() {
  const rows = [
    [-1.48,.32,.64,.11,3.1], [-1.37,.57,.66,-.19,3.6],
    [-1.08,.81,.64,-.48,3.8], [-.73,.98,.60,-.84,3.8],
    [-.42,1.10,.58,-1.12,3.6], [.03,1.18,.55,-1.24,3.5],
    [.66,1.21,.55,-1.27,3.5], [1.24,1.19,.55,-1.25,3.4],
    [1.64,1.10,.50,-1.17,3.25], [1.96,.91,.37,-1.04,3.0],
    [2.13,.66,.17,-.87,2.8], [2.21,.37,-.05,-.62,2.5],
    [2.24,.10,-.23,-.44,2.2],
  ];
  const pos:number[]=[], indices:number[]=[];
  const N=40;
  const sp=(x:number,p:number)=>Math.sign(x)*Math.pow(Math.abs(x),p);
  for (const [y,w,front,rear,n] of rows) {
    for(let i=0;i<N;i++){
      const a=i*Math.PI*2/N;
      pos.push(w*sp(Math.sin(a),2/n),y,
        (front+rear)/2+(front-rear)/2*sp(Math.cos(a),2/n));
    }
  }
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<N;i++){
    const a=j*N+i,b=j*N+(i+1)%N,c=a+N,d=b+N;
    indices.push(a,b,d,a,d,c);
  }
  const bottom=pos.length/3;pos.push(0,rows[0][0],.39);
  const top=pos.length/3;pos.push(0,rows[rows.length-1][0],-.335);
  for(let i=0;i<N;i++){
    const next=(i+1)%N,last=N*(rows.length-1);
    indices.push(bottom,next,i,top,last+i,last+next);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function visor() {
  // Molded, nearly featureless front as on the physical reference, with
  // completely open eye apertures behind the original optical assemblies.
  const s=new THREE.Shape();
  s.moveTo(-.49,2.05);s.quadraticCurveTo(-.91,2.01,-1.03,1.76);
  s.quadraticCurveTo(-1.13,1.56,-1.14,1.2);
  s.lineTo(-1.13,.29);s.quadraticCurveTo(-1.12,-.19,-1.00,-.47);
  s.lineTo(-.72,-1.03);s.quadraticCurveTo(-.52,-1.38,-.32,-1.46);
  s.quadraticCurveTo(0,-1.55,.32,-1.46);
  s.quadraticCurveTo(.52,-1.38,.72,-1.03);
  s.lineTo(1.00,-.47);s.quadraticCurveTo(1.12,-.19,1.13,.29);
  s.lineTo(1.14,1.2);s.quadraticCurveTo(1.13,1.56,1.03,1.76);
  s.quadraticCurveTo(.91,2.01,.49,2.05);s.quadraticCurveTo(0,2.13,-.49,2.05);
  s.closePath();
  for(const side of [-1,1]){
    const eye=new THREE.Path();
    eye.absellipse(side*.66,.16,.365,.425,0,2*Math.PI,true,-side*.28);s.holes.push(eye);
  }
  const g=new THREE.ExtrudeGeometry(s,{
    depth:.12,steps:1,bevelEnabled:true,bevelThickness:.032,bevelSize:.033,
    bevelSegments:3,curveSegments:14,
  });
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    // Front plane has shallow corner roll and a restrained crown slope;
    // no large human nose, mouth or facebulge.
    const slope=.13*(x/1.16)**4+.33*Math.max(0,y-1.31)**1.35+.035*Math.max(0,-y-.77);
    p.setZ(i,p.getZ(i)-slope);
  }
  g.computeVertexNormals();
  return g;
}

const POD_PROJECTION = .32;
const POD_SCALE = .75;

function housing() {
  // Side profile: softly chamfered upper corners and a broad machined base.
  const s=new THREE.Shape(),w=.64,h=.79;
  s.moveTo(-w+.16,-h);s.lineTo(w-.16,-h);s.quadraticCurveTo(w,-h,w,-h+.17);
  s.lineTo(w,h-.20);s.quadraticCurveTo(w,h,w-.20,h);
  s.lineTo(-w+.20,h);s.quadraticCurveTo(-w,h,-w,h-.20);
  s.lineTo(-w,-h+.17);s.quadraticCurveTo(-w,-h,-w+.16,-h);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{
    depth:.16+POD_PROJECTION,steps:1,bevelEnabled:true,bevelThickness:.055,bevelSize:.053,bevelSegments:3,curveSegments:7,
  });
  g.rotateY(Math.PI/2);
  return g;
}

/**
 * All opaque geometry attaches to the existing head pivot and depth pass.
 * Eyes and their light/halo/beam origins are intentionally outside this builder.
 * Bounded head local radius is under 2.85, including both pods.
 */
export function buildBossHead(head:THREE.Group,mat:Palette,attach:Attach) {
  const add=(name:string,g:THREE.BufferGeometry,m:THREE.Material,p:number[],scale?:number[])=>{
    const mesh=attach(g,m,p,scale);mesh.name=name;
    if(mesh.parent!==head)head.add(mesh);
    return mesh;
  };
  add("Mastermind moulded cranial casting",casting(),mat.black,[0,0,0]);
  add("Mastermind recessed open optical face",visor(),mat.black,[0,0,.674]);
  // Only the neck bearing is exposed behind the punched-out lower cowl:
  // the camera keeps the separate head silhouette without adding a bulky chin box.
  add("Mastermind neck saddle",new THREE.CylinderGeometry(.38,.31,.28,18),mat.rubber,[0,-1.26,-.31],[1,1,.86]);
  for(const side of [-1,1]){
    // Scale each whole R-pod assembly about its original casting seat.
    const mount = [side*1.08,.20,-.29];
    const pod = (name:string,g:THREE.BufferGeometry,m:THREE.Material,x:number,y=.21) =>
      add(name,g,m,[mount[0]+(side*x-mount[0])*POD_SCALE,
        mount[1]+(y-mount[1])*POD_SCALE,mount[2]], [POD_SCALE,POD_SCALE,POD_SCALE]);
    const seat=housing();if(side<0)seat.rotateY(Math.PI);
    pod("Mastermind industrial R-pod socket",seat,mat.rubber,1.08,.20);
    const axle=(r1:number,r2:number,length:number)=>{
      const g=new THREE.CylinderGeometry(r1,r2,length,36,1);g.rotateZ(-side*Math.PI/2);return g;
    };
    // Extrude straight out from the casting, not along the head’s profile.
    pod("Mastermind wide flat R-pod bezel",axle(.735,.766,.15),mat.armor,1.31+POD_PROJECTION);
    pod("Mastermind flat recessed R-pod disc",axle(.646,.656,.037),mat.black,1.394+POD_PROJECTION);
    pod("Mastermind R-pod service inset",axle(.207,.207,.012),mat.plateSteel,1.416+POD_PROJECTION);
  }
}
