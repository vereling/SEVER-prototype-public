import * as THREE from "three";
import { lightOn } from "./lightToggles.ts";
import { BossImpactFragments } from "./bossImpactFragments.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildBossHead } from "./bossHeadModel.ts";
import { bossFootRail, buildBossLowerLeg, poseBossLeg } from "./bossLegModel.ts";
import { BOSS_BEAM, bossPerformance, type BossBeamFrame, type BossBeamHit } from "./bossBeam.ts";
import { BOSS_REST_SECONDS, BOSS_PRE_ATTACK_HOLD, BOSS_FIGHT, BOSS_DECK_Y, BOSS_FIST_HEIGHT, BOSS_SLAP_TIMING, type BossEncounter } from "./bossEncounter.ts";
import { bossArmLossPose, bossArmReaction } from "./bossReaction.ts";
import { bossSlapPose } from "./bossSlapPose.ts";
import { slapCurve, slapPath } from "./bossSlapMotion.ts";
import { buildBossArm } from "./bossArmModel.ts";
import { bossHull, titanChestPlate, type BossHullRow } from "./bossHull.ts";
import { BAT_GRIP, giantBatPose, giantBatRotation } from "./bossBat.ts";
import { BossSurfaceContact } from "./bossSurface.ts";

/** Independent presentation clock. Pause supplies dt=0; no combat timers or timeouts. */
export const MASTERMIND = { wait: 3, swell: 5, hold: 3, rise: 8, scale: 3.2, outside: 7.5, deckOverhang: 6, standY: -24, bury: 27 } as const;
const REST_SETBACK = 1.1;
const SEATED_HIP = -1.22, SEATED_KNEE = 1.04, SEATED_TURN = -.20;
const SWAT_PITCH = .69, SWAT_ROOT_LIFT = 8.4;
const FEED_PITCH = .27, FEED_Z = 1.05;
const feedingPhase=(phase?: string)=>phase==="consumeOpen"||phase==="consume"||phase==="consumeClose";
const smooth = (n: number) => { const t=THREE.MathUtils.clamp(n,0,1); return t*t*t*(10+t*(-15+6*t)); };
// C2 takeoff from a held key, meeting the authored clock with unit velocity.
const awayFromHold=(time:number,span:number)=>{
  if(time<=0)return 0;if(time>=span)return time;
  const t=time/span;
  return span*t*t*t*(6+t*(-8+3*t));
};
const DROP_BLEND=.80;

export function mastermindPhase(seconds: number) {
  const reveal=MASTERMIND.wait+MASTERMIND.swell+MASTERMIND.hold;
  return { glow:smooth((seconds-MASTERMIND.wait)/MASTERMIND.swell),
    rise:smooth((seconds-reveal)/MASTERMIND.rise), eyes:smooth((seconds-reveal-1.25)/1.8) };
}
/** Head stays bowed until half the sit-up, then lifts over the second half. */
export function mastermindHeadUnbow(rise: number) {
  return smooth((rise - 0.5) / 0.5);
}

export function bossStandTime() {
  return MASTERMIND.wait + MASTERMIND.swell + MASTERMIND.hold + MASTERMIND.rise;
}

const vertex = `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
// Keep the painted backdrop framing, but pin its depth beyond opaque actors.
const backdropVertex = `
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    gl_Position.z=gl_Position.w*.99999;
  }`;
const backdropFragment = `
  uniform float glow; uniform float time; varying vec2 vUv;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  void main(){
    vec2 p=(vUv-.5)*vec2(1.05,1.);
    float halo=exp(-dot(p,p)*10.5);
    float cloud=.75+.20*noise(vUv*7.+vec2(time*.013,time*-.009))+.05*noise(vUv*23.);
    float a=halo*cloud*glow;
    gl_FragColor=vec4(vec3(.065,0.,0.)*a,clamp(halo*3.,0.,1.)*glow);
    #include <colorspace_fragment>
  }`;
const poolFragment = `uniform float glow;varying vec2 vUv;
  void main(){float r=length((vUv-.5)*2.);float a=pow(max(0.,1.-r),2.5)*glow;
    gl_FragColor=vec4(1.,.003,.0004,a*.16);
    #include <colorspace_fragment>
  }`;

/** Boss-only scene resources. Created once per engine, faded/reused for each entry. */
export class Mastermind {
  readonly group=new THREE.Group();
  readonly stage=new THREE.Group();
  readonly body=new THREE.Group();
  readonly spine=new THREE.Group();
  readonly head=new THREE.Group();
  readonly eyeTarget=new THREE.Object3D();
  readonly spotlights: THREE.SpotLight[]=[];
  readonly eyes: THREE.Group[]=[];
  readonly eyeWorlds=[new THREE.Vector3(), new THREE.Vector3()];
  readonly beams: THREE.Mesh[]=[];
  readonly cores: THREE.Mesh[]=[];
  readonly tips: THREE.Mesh[]=[];
  readonly impacts: THREE.Sprite[]=[];
  readonly chargeRings: THREE.Mesh[]=[];
  private beamHits: BossBeamHit[]=[];
  private fightFrame: BossBeamFrame | null = null;
  readonly hips: THREE.Group[]=[];
  readonly knees: THREE.Group[]=[];
  readonly shins: THREE.Group[]=[];
  readonly ankles: THREE.Group[]=[];
  readonly upperArms: THREE.Group[]=[];
  readonly forearms: THREE.Group[]=[];
  encounter: BossEncounter | null = null;
  readonly fists: THREE.Group[]=[];
  readonly fingers: THREE.Group[][]=[];
  readonly fingerTips: THREE.Group[][]=[];
  readonly fistWorlds=[new THREE.Vector3(),new THREE.Vector3()];
  readonly furnaceWorld=new THREE.Vector3();
  furnacePower=0;
  private slapGaze=new THREE.Vector3();
  private slapGazeWeight=0;
  private slapSettle=0;
  private slapHeadRoll=0;
  private readonly strikeFragments = new BossImpactFragments();
  private armLossChin=0;
  private recoilGazeWeight=0;
  private readonly recoilGaze=new THREE.Vector3();
  private readonly armJoin=Array.from({length:2},()=>[new THREE.Quaternion(),new THREE.Quaternion(),new THREE.Quaternion()]);
  private readonly defeatPosition=new THREE.Vector3();
  private readonly defeatSpine=new THREE.Quaternion();
  private readonly defeatHead=new THREE.Quaternion();
  private readonly defeatLegs=Array.from({length:2},()=>[new THREE.Quaternion(),new THREE.Quaternion(),new THREE.Quaternion()]);
  private readonly defeatShoulders=[new THREE.Vector3(),new THREE.Vector3()];
  readonly chestWorld=new THREE.Vector3();
  readonly warnings: THREE.Mesh[]=[];
  readonly cracks: THREE.Mesh[]=[];
  readonly furnace: THREE.Mesh;
  private looseSide=-1;
  private looseStartPosition=new THREE.Vector3();
  private looseStartRotation=new THREE.Quaternion();
  private looseStartFore=new THREE.Quaternion();
  private looseStartHand=new THREE.Quaternion();
  private looseGrip=new THREE.Vector3();
  private looseLandGrip=new THREE.Vector3();
  private looseLandRotation=new THREE.Quaternion();
  private looseFallPhase="";
  private looseFallStart=0;
  private wasCarried=false;
  private looseFromCarry=false;
  private reclaimPosition=new THREE.Vector3();
  private reclaimRotation=new THREE.Quaternion();
  private reclaimFore=new THREE.Quaternion();
  private reclaimHand=new THREE.Quaternion();
  private contact:BossSurfaceContact;
  private lastEncounterPhase="";
  private platformRadius=19.1;
  private readonly headShellBounds=new THREE.Box3();
  private readonly clearanceMeshes: {mesh:THREE.Mesh;corners:THREE.Vector3[];leg:boolean}[]=[];
  private readonly clearancePoints=Array.from({length:8},()=>new THREE.Vector3());
  private readonly clearancePoint=new THREE.Vector3();
  private readonly headCenter=new THREE.Vector3();
  carryYaw=0;
  readonly floor: THREE.Mesh;
  readonly backdrop: THREE.Mesh;
  readonly rim: THREE.DirectionalLight;
  elapsed=0;
  active=false;
  private readonly geometry=new Set<THREE.BufferGeometry>();
  private readonly materials=new Set<THREE.Material>();
  private readonly textures=new Set<THREE.Texture>();
  private readonly gaze=new THREE.Vector3();
  private readonly beamDir=new THREE.Vector3();
  private readonly beamUp=new THREE.Vector3(0, 1, 0);
  private readonly aimQ=new THREE.Quaternion();
  private readonly bowedQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(.75,0,0));
  private readonly haloMaterials: THREE.SpriteMaterial[]=[];
  private readonly flareMaterials: THREE.SpriteMaterial[]=[];
  private readonly halos: THREE.Sprite[]=[];
  private readonly flares: THREE.Sprite[]=[];
  private readonly hot: THREE.MeshStandardMaterial;
  private readonly red: THREE.MeshStandardMaterial;
  private readonly beamMat: THREE.MeshBasicMaterial;
  private readonly coreMat: THREE.MeshBasicMaterial;
  private readonly atmosphere: THREE.ShaderMaterial;
  private readonly pool: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene) {
    this.group.name="Mastermind - Codex isolated introduction";
    this.group.visible=false;
    scene.add(this.group);this.group.add(this.stage,this.eyeTarget,this.strikeFragments.mesh);
    this.stage.add(this.body);this.body.scale.setScalar(MASTERMIND.scale);
    this.spine.position.y=5.3;this.body.add(this.spine);
    this.head.position.set(0,6.3,.45);this.spine.add(this.head);
    const black=this.material(new THREE.MeshStandardMaterial({color:0x010102,roughness:.94,metalness:.08,fog:false}));
    const armor=this.material(new THREE.MeshStandardMaterial({color:0x040405,roughness:.82,metalness:.20,fog:false}));
    const rubber=this.material(new THREE.MeshStandardMaterial({color:0x030304,roughness:.94,metalness:.08,fog:false}));
    this.red=this.material(new THREE.MeshStandardMaterial({color:0x270000,emissive:0xff0000,emissiveIntensity:0,roughness:.3,fog:false,toneMapped:false}));
    this.hot=this.material(new THREE.MeshStandardMaterial({color:0xfff1c7,emissive:0xffe882,emissiveIntensity:0,roughness:.2,fog:false,toneMapped:false}));
    const plateSteel=this.material(new THREE.MeshStandardMaterial({color:0x070709,roughness:.88,metalness:.13,fog:false}));
    const armArmor=black;
    const sphere=this.geo(new THREE.SphereGeometry(1,24,16));
    const lens=this.geo(new THREE.SphereGeometry(1,32,20));
    // A slightly tapered optical core, seen through the tilted socket aperture.
    const lensPosition=lens.attributes.position;
    for(let i=0;i<lensPosition.count;i++)lensPosition.setX(i,lensPosition.getX(i)*(1-.24*Math.max(0,lensPosition.getY(i))));
    lens.computeVertexNormals();
    const ellipsoid=(parent:THREE.Group,mat:THREE.Material,p:number[],s:number[])=>this.part(parent,sphere,mat,p,s);
    const shell=(parent:THREE.Group,name:string,rows:readonly BossHullRow[],m:THREE.Material,p=[0,0,0],chamfer=.22)=>{
      const mesh=this.part(parent,this.geo(bossHull(rows,chamfer)),m,p);
      mesh.name=name;
      return mesh;
    };
    const axle=(parent:THREE.Group,name:string,r:number,length:number,p:number[],m:THREE.Material,sides=20)=>{
      const geo=new THREE.CylinderGeometry(r,r,length,sides,1);geo.rotateZ(Math.PI/2);
      const mesh=this.part(parent,this.geo(geo),m,p);mesh.name=name;
      return mesh;
    };
    // Replace the old broad chest outright. The new architecture follows the
    // reference slab, shoulder voids, an actual arch and a separately articulated abdomen.
    const facePlate=this.part(this.spine,this.geo(titanChestPlate()),black,[0,0,0]);
    facePlate.name="Titan slab chest: open lower arch";
    shell(this.spine,"Central load-bearing chest chassis",[
      [1.87,.54,.39,.70],[2.17,1.04,.48,.81],[2.56,1.59,.56,.86],
      [3.09,1.79,.62,1.00],[3.54,1.65,.58,.96],[3.94,1.13,.44,.80]],rubber,[0,0,-.14],.16);
    shell(this.spine,"Chest collar bib",[
      [3.04,1.42,.078,.18],[3.23,1.68,.185,.28],[3.61,1.61,.195,.30],
      [3.93,1.07,.13,.22],[4.10,.88,.065,.15]],armor,[0,0,.754],.29);
    shell(this.spine,"Three-sided chest service key",[
      [2.58,.16,.025,.04],[2.72,.20,.038,.075],[2.86,.18,.032,.07]],plateSteel,[0,0,.87],.23);
    // Round collar and exposed neck mounts remain separate from the torso, not
    // part of a single tapered shoulder mass. The head anchor itself is untouched.
    const collar=this.part(this.spine,this.geo(new THREE.CylinderGeometry(.72,.88,.42,20,1)),armor,[0,4.12,-.04],[1,1,.84]);
    collar.name="Titan flanged neck collar";
    const neck=this.part(this.spine,this.geo(new THREE.CylinderGeometry(.40,.50,1.27,16,1)),rubber,[0,4.84,.02],[1,1,.93]);
    neck.name="Titan separate neck cylinder";
    const ring=this.part(this.spine,this.geo(new THREE.CylinderGeometry(.49,.49,.16,20,1)),black,[0,5.45,.02],[1,1,.96]);
    ring.name="Titan neck bearing";
    // The abdomen projects into the true arch from below. It is deliberately
    // much narrower than the chest, so you can see daylight to either side.
    shell(this.spine,"Titan separate articulated abdominal body",[
      [.02,.53,.54,.50],[.16,.69,.62,.57],[.60,.72,.65,.60],
      [1.27,.62,.60,.50],[1.62,.47,.51,.37],[1.76,.35,.42,.33]],rubber,[0,0,.01],.32);
    shell(this.spine,"Titan long capsule abdomen armor",[
      [-.08,.36,.10,.14],[.09,.47,.16,.17],[.70,.52,.22,.20],
      [1.30,.43,.20,.15],[1.61,.31,.16,.11],[1.71,.16,.11,.085]],plateSteel,[0,0,.48],.38);
    const coupler=this.part(this.body,this.geo(new THREE.CylinderGeometry(.64,.67,.61,18,1)),rubber,[0,5.13,-.09],[1,1,.81]);
    coupler.name="Titan rotating waist coupler";
    shell(this.body,"Titan flat hip bridge",[
      [3.97,.72,.48,.59],[4.10,1.00,.56,.71],[4.38,1.25,.66,.77],
      [4.63,1.28,.64,.80],[4.91,.94,.60,.68],[5.03,.79,.53,.64]],black,[0,0,-.10],.30);
    shell(this.body,"Titan narrow pelvic saddle",[
      [3.67,.26,.16,.29],[3.79,.34,.23,.36],[4.40,.45,.25,.40],
      [4.55,.55,.21,.37],[4.77,.59,.17,.29]],armor,[0,0,.43],.29);
    const shoulderGuards=new THREE.Group();
    shoulderGuards.name="Titan floating shoulder guards";
    this.spine.add(shoulderGuards);
    // The detachable shoulder arm pivots keep their exact existing origins.
    for(const out of [-1,1]) {
      const offset=(n:number)=>out*n;
      const bridge=axle(this.spine,"Exposed titanium shoulder spindle",.22,1.08,[offset(2.01),2.95,-.11],rubber,16);
      bridge.rotation.z=out*.22;
      const bearing=axle(this.spine,"Shoulder seat flange",.36,.19,[offset(1.67),2.96,-.10],armor,18);
      bearing.rotation.z=out*.22;
      shell(this.spine,"Split titanium clavicle mounting tab",[
        [2.72,.21,.22,.25],[2.88,.36,.28,.28],[3.17,.37,.27,.27],
        [3.34,.25,.21,.20]],black,[offset(1.45),0,-.18],.32);
      // The armor covers the spindle from the front/top while the free arm
      // still turns underneath. It stays on the chassis when the arm is torn off.
      shell(shoulderGuards,"Titan floating shoulder guard",[
        [2.84,.27,.17,.16],[2.96,.41,.21,.23],[3.19,.47,.23,.30],
        [3.39,.45,.21,.28],[3.57,.34,.14,.21],[3.66,.20,.085,.12]],
        armor,[offset(2.19),0,.28],.31);
      shell(this.spine,"Separate dorsal shoulder blade",[
        [2.01,.25,.13,.22],[2.27,.45,.14,.28],[3.10,.50,.17,.29],
        [3.51,.41,.16,.26],[3.70,.24,.15,.18]],armor,[offset(.67),0,-.87],.29);
      const model=buildBossArm(out,armArmor,rubber,g=>this.geo(g),rubber,black);
      const {upper,fore:elbow,hand:fist,fingers:digits,tips}=model;
      upper.position.set(out*2.85,2.83,0);this.spine.add(upper);
      this.upperArms.push(upper);this.forearms.push(elbow);this.fists.push(fist);
      this.fingers.push(digits);this.fingerTips.push(tips);
      const crack=this.part(fist,this.geo(new THREE.TorusGeometry(.48,.02,5,24)),this.material(new THREE.MeshBasicMaterial({color:0xff651c,toneMapped:false})),[0,0,.58]);
      crack.visible=false;this.cracks.push(crack);
      crack.userData.noBossCollision=true;

      // Independent hip cartridges on a shared axle, then two long flat
      // thigh plates. Leave a narrow open seam between pelvis and each panel.
      axle(this.body,"Exposed pelvic pin",.39,.59,[offset(1.00),4.42,-.035],rubber);
      axle(this.body,"Rounded hip-facing bearing",.32,.12,[offset(1.35),4.43,-.035],armor);
      const hip=new THREE.Group();hip.name="Titan articulated thigh";hip.position.set(offset(1.07),4.45,-.04);
      this.body.add(hip);this.hips.push(hip);
      const thighShell=(name:string,rows:readonly BossHullRow[],m:THREE.Material,p:number[],chamfer=.22)=>{
        return shell(hip,name,rows,m,[p[0]-hip.position.x,p[1]-hip.position.y,p[2]-hip.position.z],chamfer);
      };
      thighShell("Titan upper thigh head cap",[
        [3.88,.37,.45,.40],[4.01,.46,.53,.47],[4.33,.46,.53,.51],
        [4.51,.39,.47,.46],[4.66,.29,.37,.36]],black,[offset(1.02),0,.03],.30);
      thighShell("Titan paired long thigh plates",[
        [2.57,.30,.26,.34],[2.69,.34,.34,.37],[3.06,.40,.40,.43],
        [3.73,.45,.45,.49],[3.84,.42,.43,.46]],black,[offset(1.00),0,.04],.26);
      thighShell("Titan inset rectangular thigh face",[
        [2.75,.20,.078,.11],[2.89,.25,.103,.12],[3.65,.34,.14,.12],
        [3.77,.31,.093,.12]],armor,[offset(1.02),0,.42],.24);
      thighShell("Thigh collar dark separator",[
        [3.73,.31,.35,.33],[3.89,.33,.36,.35],[3.99,.35,.40,.35]],rubber,[offset(1.00),0,.01]);
      // Keep the established knee position, then articulate the chain below it.
      const knee=new THREE.Group();knee.position.set(out*.98-hip.position.x,2.5-hip.position.y,-hip.position.z);
      hip.add(knee);this.knees.push(knee);
      axle(knee,"Mastermind knee pin",.30,.68,[0,.04,0],rubber);
      shell(knee,"Mastermind articulated knee cap",[
        [-.15,.19,.11,.14],[-.08,.30,.20,.19],[.16,.31,.23,.20],[.26,.22,.15,.16]],armor,[0,0,.16],.28);
      const {shin,ankle}=buildBossLowerLeg(knee,out,{black,armor,rubber},
        (p,g,m,at)=>this.part(p,this.geo(g),m,at));
      this.shins.push(shin);this.ankles.push(ankle);
    }
    buildBossHead(this.head,{black,armor,rubber,plateSteel},
      (geometry,material,position,scale)=>this.part(this.head,this.geo(geometry),material,position,scale));
    for(const out of [-1,1]) {
      const eye=new THREE.Group();eye.position.set(out*.66,.16,.70);eye.rotation.z=-out*.28;this.head.add(eye);this.eyes.push(eye);
      const ring=this.geo(new THREE.TorusGeometry(.295,.073,12,36));this.part(eye,ring,armor,[0,0,.22],[1,1.14,1]);
      ellipsoid(eye,this.red,[0,0,.055],[.32,.37,.12]);
      this.part(eye,lens,this.hot,[0,.012,.15],[.178,.21,.055]);
      const halo=this.halo();halo.position.z=.47;halo.scale.set(1.45,1.45,1);eye.add(halo);this.halos.push(halo);
      const flare=this.halo(true);flare.position.z=.49;flare.scale.set(2.15,.35,1);eye.add(flare);this.flares.push(flare);
      const lamp=new THREE.SpotLight(0xff0200,0,90,.092,.86,1.2);
      lamp.name=out<0?"Mastermind left eye":"Mastermind right eye";
      lamp.target=this.eyeTarget;this.group.add(lamp);this.spotlights.push(lamp);
    }
    // Exposed neck conduit visible as a hooked silhouette beside the jaw.
    const cable=new THREE.CatmullRomCurve3([new THREE.Vector3(.68,4.4,-.32),new THREE.Vector3(.95,4.98,-.3),new THREE.Vector3(1.03,5.15,-.20),new THREE.Vector3(.94,5.26,0),new THREE.Vector3(.64,5.2,.10)]);
    this.part(this.spine,this.geo(new THREE.TubeGeometry(cable,20,.08,10,false)),rubber,[0,0,0]);
    // Merge static pieces by material inside each articulated group to bound draw calls.
    for(const g of [this.body,this.spine,shoulderGuards,this.head,...this.upperArms,...this.forearms,...this.fists,...this.fingers.flat(),...this.fingerTips.flat(),...this.hips,...this.knees,...this.shins,...this.ankles,...this.eyes])this.mergeStatic(g);
    for(const guard of shoulderGuards.children)guard.userData.noBossCollision=true;
    this.furnace=this.part(this.spine,this.geo(new THREE.PlaneGeometry(2.45,.82)),this.material(new THREE.MeshBasicMaterial({color:new THREE.Color(10,3.4,.65),toneMapped:false,fog:false,side:THREE.DoubleSide})),[0,2.4,1.20]);
    this.furnace.name="Flush furnace aperture";this.furnace.visible=false;
    for(let i=0;i<2;i++) {
      const warning=this.part(this.group,this.geo(new THREE.RingGeometry(BOSS_FIGHT.slamRadius-.10,BOSS_FIGHT.slamRadius,64)),this.material(new THREE.MeshBasicMaterial({color:0xff451c,transparent:true,opacity:.65,depthWrite:false,side:THREE.DoubleSide,toneMapped:false})),[0,.04,0]);
      warning.rotation.x=-Math.PI/2;warning.visible=false;this.warnings.push(warning);
    }
    this.atmosphere=this.material(new THREE.ShaderMaterial({uniforms:{glow:{value:0},time:{value:0}},vertexShader:backdropVertex,fragmentShader:backdropFragment,transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide,fog:false,toneMapped:false}));
    this.backdrop=this.part(this.stage,this.geo(new THREE.PlaneGeometry(100,66)),this.atmosphere,[0,9,-15]);
    this.backdrop.name="Distant red swell";
    this.backdrop.renderOrder=-100; // Behind the boss’s transparent VFX as well.
    this.pool=this.material(new THREE.ShaderMaterial({uniforms:{glow:{value:0}},vertexShader:vertex,fragmentShader:poolFragment,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:false}));
    this.floor=this.part(this.group,this.geo(new THREE.PlaneGeometry(7,11)),this.pool,[0,.025,0]);this.floor.rotation.x=-Math.PI/2;this.floor.name="Eye illumination on grate";
    this.rim=new THREE.DirectionalLight(0xff1005,0);this.rim.target=this.body;this.group.add(this.rim);
    this.beamMat=this.material(new THREE.MeshBasicMaterial({color:0xff1404,transparent:true,opacity:0.55,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,fog:false}));
    // The solid hot core supplies real depth for the focus globe; the outer glow does not.
    this.coreMat=this.material(new THREE.MeshBasicMaterial({color:0xfff4cf,transparent:true,opacity:1,depthWrite:true,blending:THREE.AdditiveBlending,toneMapped:false,fog:false}));
    const sheathGeo=this.geo(new THREE.CylinderGeometry(0.22,0.22,1,12));
    const coreGeo=this.geo(new THREE.CylinderGeometry(0.065,0.065,1,10));
    const tipGeo=this.geo(new THREE.SphereGeometry(0.16,12,8));
    const ringGeo=this.geo(new THREE.RingGeometry(.48,.51,48));
    for (let i=0;i<2;i++) {
      const beam=new THREE.Mesh(sheathGeo,this.beamMat);
      const core=new THREE.Mesh(coreGeo,this.coreMat);
      const tip=new THREE.Mesh(tipGeo,this.coreMat);
      beam.name=i===0?"Mastermind left beam":"Mastermind right beam";
      core.name=i===0?"Mastermind left core":"Mastermind right core";
      tip.name=i===0?"Mastermind left impact":"Mastermind right impact";
      for (const mesh of [beam, core, tip]) {
        mesh.visible=false;
        mesh.frustumCulled=false;
        mesh.userData.bossBeam=true;
        this.group.add(mesh);
      }
      this.beams.push(beam);
      this.cores.push(core);
      this.tips.push(tip);
      const impact=this.halo();impact.visible=false;impact.userData.bossBeam=true;this.group.add(impact);this.impacts.push(impact);
      const ring=new THREE.Mesh(ringGeo,this.material(new THREE.MeshBasicMaterial({color:0xff3518,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})));
      ring.position.z=.51;this.eyes[i].add(ring);this.chargeRings.push(ring);
    }
    this.layDepth();
    // Attached armor uses exactly the torso's light isolation. The loose
    // pickup alone moves into the arena light pass; its focus tag is retained.
    this.head.updateWorldMatrix(true,true);
    const inverseHead=this.head.matrixWorld.clone().invert();
    this.head.traverse(mesh=>{
      if(!(mesh instanceof THREE.Mesh)||Array.isArray(mesh.material)||!mesh.material.depthWrite)return;
      mesh.geometry.computeBoundingBox();
      const local=inverseHead.clone().multiply(mesh.matrixWorld);
      this.headShellBounds.union(mesh.geometry.boundingBox!.clone().applyMatrix4(local));
    });
    for(const warning of this.warnings)warning.layers.set(0);
    // Lower legs are pose-solved after the core deck guard: their own support
    // path must not shove the entire torso and invalidate the locked strike.
    for(const shin of this.shins)shin.traverse(o=>o.userData.noBossCollision=true);
    this.body.traverse(o=>{
      if(!(o instanceof THREE.Mesh)||o.userData.noBossCollision)return;
      let leg=false;
      for(let parent:THREE.Object3D|null=o;parent;parent=parent.parent){
        if(this.upperArms.includes(parent as THREE.Group))return;
        if(this.hips.includes(parent as THREE.Group))leg=true;
      }
      // A rotation-independent head bound also covers the subsequent look-at.
      if(o.parent===this.head || this.head.getObjectById(o.id))return;
      o.geometry.computeBoundingBox();const b=o.geometry.boundingBox!;
      const corners=Array.from({length:8},(_,i)=>new THREE.Vector3(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z));
      this.clearanceMeshes.push({mesh:o,corners,leg});
    });
    this.update(0,new THREE.Vector3(),false);
    this.contact=new BossSurfaceContact(this.body,this.upperArms);
  }

  private restoreArms() {
    for(let i=0;i<2;i++) {
      this.spine.add(this.upperArms[i]);this.upperArms[i].position.set(i===0?-2.85:2.85,2.83,0);
      this.upperArms[i].scale.setScalar(1);this.upperArms[i].visible=true;
      this.forearms[i].visible=true;
      for(const part of this.forearms[i].children)if(part.userData.bossBreakPlate)part.visible=true;
      this.upperArms[i].traverse(o=>o.layers.set(1));
    }
    this.looseSide=-1;
    this.wasCarried=false;
    for(const w of this.warnings)w.visible=false;
    this.furnace.visible=false;
  }

  /** Analytic two-link IK in world space: -Y is the bone axis. The pole bends
   * outward/back with a small downward bias, rather than reversing the elbow.
   * No Euler sign guesses; rendered fist and combat sphere share this endpoint. */
  private reachFist(i:number,target:THREE.Vector3,raisedElbow:boolean|number=false,authoredPole?:THREE.Vector3, extensionStop=.02) {
    const upper=this.upperArms[i],fore=this.forearms[i];
    upper.updateWorldMatrix(true,true);
    const shoulder=upper.getWorldPosition(new THREE.Vector3());
    const d=target.clone().sub(shoulder),a=3.5*MASTERMIND.scale,b=3*MASTERMIND.scale;
    const distance=THREE.MathUtils.clamp(d.length(),Math.abs(a-b)+.02,a+b-extensionStop);d.normalize();
    const lift=typeof raisedElbow==="number"?raisedElbow:raisedElbow?1:0;
    const pole=(authoredPole?.clone()??new THREE.Vector3(i===0?-1:1,-.18,-.7).lerp(new THREE.Vector3(0,1,0),lift)).transformDirection(this.stage.matrixWorld);
    pole.addScaledVector(d,-pole.dot(d));
    if(pole.lengthSq()<.00001)pole.crossVectors(d,new THREE.Vector3(0,1,0));
    pole.normalize();
    const along=(a*a-b*b+distance*distance)/(2*distance);
    const elbow=shoulder.clone().addScaledVector(d,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    // Both bones share one hinge plane. A direction-only quaternion leaves
    // axial roll unspecified and flips when a folded bone crosses its -Y axis.
    // The complete frame fixes that roll, then converts once to parent space.
    const hinge=new THREE.Vector3().crossVectors(d,pole).normalize();
    const orient=(bone:THREE.Group,direction:THREE.Vector3)=>{
      const y=direction.normalize().negate(),z=new THREE.Vector3().crossVectors(hinge,y).normalize();
      const x=new THREE.Vector3().crossVectors(y,z).normalize();
      const world=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
      const parent=bone.parent!.getWorldQuaternion(new THREE.Quaternion());
      bone.quaternion.copy(parent.invert()).multiply(world);
    };
    orient(upper,elbow.clone().sub(shoulder));
    upper.updateWorldMatrix(true,true);
    const end=shoulder.clone().addScaledVector(d,distance);
    orient(fore,end.sub(elbow));
    fore.updateWorldMatrix(true,true);
  }

  /** Conservative oriented mesh bounds clipped to the deck/rim height. Keeping
   * their low portions beyond the outer rim also protects every triangle inside.
   * Reused corner buffers; no geometry scan or new collider in the frame loop. */
  private clearPlatform(feeding=false,deepReach=false,legRail=0) {
    const out=this.clearancePoint.copy(this.stage.position).setY(0).normalize();
    // Feeding stays off the actual outer grate, not the permissive reveal envelope.
    const floor=.55,limit=this.platformRadius+(feeding||deepReach?.12:-MASTERMIND.deckOverhang);
    let nearest=Infinity,nearestLeg=Infinity;
    const measure=(corners:THREE.Vector3[])=>{
      for(const p of corners)if(p.y<=floor)nearest=Math.min(nearest,p.dot(out));
      for(let i=0;i<8;i++)for(let bit=1;bit<=4;bit*=2)if(!(i&bit)){
        const a=corners[i],b=corners[i|bit];
        if((a.y<floor)!==(b.y<floor)){
          const t=(floor-a.y)/(b.y-a.y);
          nearest=Math.min(nearest,THREE.MathUtils.lerp(a.dot(out),b.dot(out),t));
        }
      }
    };
    for(const {mesh,corners,leg} of this.clearanceMeshes){
      // The non-solid shutter pane grows down toward the deck; it does not
      // drive rigid torso clearance or kick the chassis backward as it opens.
      if(feeding&&mesh===this.furnace)continue;
      if(leg&&legRail===1)continue;
      for(let i=0;i<8;i++)this.clearancePoints[i].copy(corners[i]).applyMatrix4(mesh.matrixWorld);
      if(leg&&legRail>0) {
        const bodyNearest=nearest;nearest=nearestLeg;measure(this.clearancePoints);
        nearestLeg=nearest;nearest=bodyNearest;
      } else measure(this.clearancePoints);
    }
    // The head can turn freely after this guard; a local sphere's enclosing cube
    // is unchanged by that turn. Include sockets, lenses and the tall cranium.
    const center=this.head.getWorldPosition(this.headCenter);
    const r=3.2*MASTERMIND.scale;
    for(let i=0;i<8;i++)this.clearancePoints[i].set(center.x+(i&1?r:-r),center.y+(i&2?r:-r),center.z+(i&4?r:-r));
    measure(this.clearancePoints);
    const setback=Math.max(0,limit-nearest,nearestLeg<Infinity?(1-legRail)*(limit-nearestLeg):0);
    if(setback>0){this.body.position.z-=setback;this.body.updateWorldMatrix(true,true);}
  }

  /** A vertical tangent plane at the rim: every point in every attached
   * model bound is outside, regardless of altitude. Never move the loose arm. */
  private clearStaggerRim(weight:number) {
    const outward=this.clearancePoint.copy(this.stage.position).setY(0).normalize();
    let nearest=Infinity;
    const include=(object:THREE.Object3D,bounds:THREE.Box3)=>{
      for(let i=0;i<8;i++){
        const p=this.clearancePoints[i].set(i&1?bounds.max.x:bounds.min.x,i&2?bounds.max.y:bounds.min.y,i&4?bounds.max.z:bounds.min.z);
        nearest=Math.min(nearest,p.applyMatrix4(object.matrixWorld).dot(outward));
      }
    };
    this.body.updateWorldMatrix(true,true);
    this.body.traverse(o=>{
      if(!(o instanceof THREE.Mesh)||!o.visible||o.userData.noBossCollision)return;
      if(this.head.getObjectById(o.id))return; // includes the final aim rotation below
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      include(o,o.geometry.boundingBox!);
    });
    nearest=Math.min(nearest,this.head.getWorldPosition(this.headCenter).dot(outward)-3.2*MASTERMIND.scale);
    const rim=this.platformRadius+.55;
    if(nearest<rim)this.body.position.z-=(rim-nearest)*weight;
  }

  private clearRevealHead(){
    const out=this.clearancePoint.copy(this.stage.position).setY(0).normalize(),b=this.headShellBounds;
    for(let i=0;i<8;i++)this.clearancePoints[i].set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(this.head.matrixWorld);
    // Clip the oriented head box at the top of the grate. The low part must
    // remain outside the near tangent, independent of its look-at rotation.
    const clearance=.60, rim=this.platformRadius+.12;
    let nearest=Infinity;
    for(const p of this.clearancePoints)if(p.y<=clearance)nearest=Math.min(nearest,p.dot(out));
    for(let i=0;i<8;i++)for(let bit=1;bit<=4;bit*=2)if(!(i&bit)){
      const a=this.clearancePoints[i],b=this.clearancePoints[i|bit];
      if((a.y<clearance)!==(b.y<clearance))
        nearest=Math.min(nearest,THREE.MathUtils.lerp(a.dot(out),b.dot(out),(clearance-a.y)/(b.y-a.y)));
    }
    if(nearest<rim){this.body.position.z-=rim-nearest;this.body.updateWorldMatrix(true,true);}
  }

  private swatRoot(e:BossEncounter) {
    const length=(3.5+3)*MASTERMIND.scale*.995;
    // Keep the head/upper chest above the deck while hinging at the waist.
    // Solve wrist reach from that same supported height, rather than bending
    // farther and letting the clearance guard shove the arm out of reach.
    const targets=e.sides.map(i=>this.stage.worldToLocal(e.targets[i].clone()));
    // On a long reach the hips and knee caps lift above the deck before
    // moving in. Close strikes retain the established shorter rise.
    const lunge=smooth((Math.max(...targets.map(p=>p.z))-23)/12);
    const rootLift=THREE.MathUtils.lerp(SWAT_ROOT_LIFT,18.9,lunge);
    // Fit the real rotated shoulder sockets. For two hands, intersect their
    // equal-reach circles so both wrists reach the marks without overextension.
    const socketRotation=new THREE.Euler(SWAT_PITCH,0,0);
    const centers=targets.map((target,j)=>{
      const i=e.sides[j],offset=new THREE.Vector3(i===0?-2.85:2.85,2.83,0).applyEuler(socketRotation).add(this.spine.position).multiplyScalar(MASTERMIND.scale);
      return{point:target.clone().sub(offset),radius:Math.sqrt(Math.max(1,length*length-(target.y-MASTERMIND.standY-rootLift-offset.y)**2))};
    });
    if(centers.length===2){
      const [a,b]=centers,dx=b.point.x-a.point.x,dz=b.point.z-a.point.z,d=Math.hypot(dx,dz);
      if(d>.001&&d<a.radius+b.radius&&d>Math.abs(a.radius-b.radius)){
        const along=(a.radius*a.radius-b.radius*b.radius+d*d)/(2*d),height=Math.sqrt(Math.max(0,a.radius*a.radius-along*along));
        const x=a.point.x+dx/d*along,z=a.point.z+dz/d*along;
        const side=dx<0?1:-1;
        return new THREE.Vector3(x-side*dz/d*height,rootLift,z+side*dx/d*height);
      }
    }
    const x=e.sides.length===2?targets.reduce((sum,p)=>sum+p.x,0)/targets.length:0;
    let z=-Infinity;
    for(const center of centers)z=Math.max(z,center.point.z-Math.sqrt(Math.max(1,center.radius*center.radius-(center.point.x-x)**2)));
    return new THREE.Vector3(x,rootLift,z);
  }

  private poseDigits(i:number,amount:number) {
    for(let n=0;n<4;n++){
      this.fingers[i][n].rotation.x=THREE.MathUtils.lerp(-1.25,.08,amount);
      this.fingerTips[i][n].rotation.x=THREE.MathUtils.lerp(-1.45,-.12,amount);
    }
  }
  slamFloorPoint(side:number) {
    // The wrist pivot is over three units above the grate even when the
    // curled knuckles are planted. Impacts belong at the pressure footprint.
    return this.fistWorlds[side].clone().setY(BOSS_DECK_Y);
  }
  private braceHandRotation(i:number) {
    // A stable stage-space attitude avoids shortest-path wrist flips when
    // the elbow passes underneath the bracing fist.
    return this.stage.getWorldQuaternion(new THREE.Quaternion())
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.24,i===0?Math.PI/2:-Math.PI/2,0)));
  }
  private orientFist(i:number,amount:number,front:THREE.Vector3,palmDown=1,restWorld?:THREE.Quaternion) {
    // Wrist orientation and finger closure are independent.
    this.poseDigits(i,0);
    if(amount<=0)return;
    const y=front.clone().negate(),z=new THREE.Vector3(0,-1,0),x=new THREE.Vector3().crossVectors(y,z).normalize();
    const world=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
    // Cocked hand: fingers up, palm facing outward. Roll it flat late in the
    // axe stroke, not during the entire windup. Both frames are world-space.
    if(palmDown<1){
      const raisedY=new THREE.Vector3(0,-1,0),raisedZ=new THREE.Vector3(i===0?-1:1,0,0).transformDirection(this.stage.matrixWorld);
      const raisedX=new THREE.Vector3().crossVectors(raisedY,raisedZ).normalize();
      const raised=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(raisedX,raisedY,raisedZ));
      world.copy(raised.slerp(world,palmDown));
    }
    const parent=this.forearms[i].getWorldQuaternion(new THREE.Quaternion());
    if(restWorld){
      // Turn through a forward-fingers waypoint. Directly blending the hanging
      // wrist to fingers-up crosses 180 degrees as the elbow rises and reverses
      // the quaternion's shortest path. Two explicit quarter-turns cannot flip.
      const midY=front.clone().negate(),midZ=new THREE.Vector3(i===0?-1:1,0,0).transformDirection(this.stage.matrixWorld);
      const midX=new THREE.Vector3().crossVectors(midY,midZ).normalize();
      const mid=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(midX,midY,midZ));
      // Overlapping relative turns retain the explicit safe route without
      // braking at the waypoint or taking a 180-degree quaternion shortcut.
      const turn=restWorld.clone().slerp(mid,smooth(amount/.50));
      turn.multiply(new THREE.Quaternion().slerp(mid.clone().invert().multiply(world),smooth((amount-.20)/.80)));
      this.fists[i].quaternion.copy(parent.invert().multiply(turn));
    }else this.fists[i].quaternion.slerp(parent.invert().multiply(world),amount);
  }

  private beginLooseFall(i:number) {
    this.looseFromCarry=this.wasCarried;
    const arm=this.upperArms[i];this.group.attach(arm);arm.traverse(o=>o.layers.set(0));this.group.updateWorldMatrix(true,true);
    this.looseSide=i;this.looseStartPosition.copy(arm.position);this.looseStartRotation.copy(arm.quaternion);
    this.looseStartFore.copy(this.forearms[i].quaternion);this.looseStartHand.copy(this.fists[i].quaternion);
    this.looseGrip.copy(arm.worldToLocal(this.fists[i].getWorldPosition(new THREE.Vector3())));
    this.looseLandGrip.copy(this.fists[i].getWorldPosition(new THREE.Vector3())).setY(BOSS_FIST_HEIGHT);
    const axis=this.looseLandGrip.clone().sub(this.looseStartPosition).setY(0).normalize();
    if(axis.lengthSq()<.01)axis.set(0,0,-1).transformDirection(this.stage.matrixWorld);
    this.looseLandRotation.setFromUnitVectors(new THREE.Vector3(0,-1,0),axis);
    this.looseFallPhase=this.encounter!.phase;this.looseFallStart=this.encounter!.time;
  }


  /** Interaction follows the visible bones, not an invisible arena-center point. */
  armPickupPoint(player:THREE.Vector3) {
    const side=this.encounter?.detached??-1;if(side<0)return null;
    const shoulder=this.upperArms[side].getWorldPosition(new THREE.Vector3());
    const elbow=this.forearms[side].getWorldPosition(new THREE.Vector3());
    const hand=this.fists[side].getWorldPosition(new THREE.Vector3());
    let best=hand.clone(),distance=Infinity;
    for(const [a,b] of [[shoulder,elbow],[elbow,hand]]){
      const dx=b.x-a.x,dz=b.z-a.z;
      const t=THREE.MathUtils.clamp(((player.x-a.x)*dx+(player.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
      const point=a.clone().lerp(b,t).setY(player.y),d=point.distanceToSquared(player);
      if(d<distance){distance=d;best=point;}
    }
    return best;
  }

  stolenArmContact(active:boolean) {
    const side=this.encounter?.detached??-1;
    const carried=this.encounter?.carried&&this.encounter.phase==="armed";
    return this.contact.advance(carried&&side>=0?this.upperArms[side]:null,active,
      side>=0?[this.upperArms[side].getWorldPosition(new THREE.Vector3()),this.forearms[side].getWorldPosition(new THREE.Vector3()),this.fists[side].getWorldPosition(new THREE.Vector3())]:[]);
  }

  private armGraspPoint() {
    // A deliberate grip near the exposed hinge, not the nearest point on
    // alternating bones. The goal now follows one physical segment as it lifts.
    const point=this.upperArms[this.encounter!.detached].localToWorld(new THREE.Vector3(0,-3.24,.18));
    point.y=Math.max(8,point.y+1.5);
    return point;
  }

  private poseEncounter(player:THREE.Vector3) {
    const e=this.encounter!,phase=e.phase,u=e.u;
    const feeding=feedingPhase(phase);
    const feast=phase==="consumeOpen"?smooth(u):phase==="consume"?1:phase==="consumeClose"?1-smooth(u):0;
    const stagger=phase==="stagger"?smooth(u):phase==="reclaim"?1-smooth((u-.60)/.40):e.reward||phase==="defeat"?1:0;
    // The longer warning holds the authored committed pose; it does not
    // advance the shoulder or fist into the strike before the slam begins.
    const clock=phase==="lock"?Math.min(e.time,BOSS_SLAP_TIMING.lock):
      phase==="slam"?awayFromHold(e.time,.18):phase==="exposed"?awayFromHold(e.time,.10):e.time;
    const beat=bossSlapPose(phase,clock,phase==="slam"?clock/BOSS_SLAP_TIMING.slam:u,BOSS_SLAP_TIMING);
    const {approach,coil,gather,settle,stroke,stand,torque,impact}=beat;
    const preLift=phase==="rest"&&e.nextAttackIsSlap&&e.time>=BOSS_PRE_ATTACK_HOLD;
    const attack=beat.attack||preLift;
    // The video starts the hand before the attack warning. Map its early
    // visible lift over the existing rest/tell, not over a new combat phase.
    const retimeEnd=beat.wind-.8;
    // The remap blends to a unit slope before the wind→lock boundary.
    const tellTime=preLift?e.time-BOSS_PRE_ATTACK_HOLD:BOSS_REST_SECONDS+stroke;
    // The pre-lift and wind run at different clock rates. Float through the
    // shared wrist key without a visible velocity step at handoff.
    const handoff=tellTime-BOSS_REST_SECONDS;
    const wristStroke=preLift||phase==="wind"?
      slapCurve(BOSS_REST_SECONDS+Math.sign(handoff)*awayFromHold(Math.abs(handoff),.17),
        [0,.22*BOSS_REST_SECONDS,.62*BOSS_REST_SECONDS,BOSS_REST_SECONDS,BOSS_REST_SECONDS+1.27,BOSS_REST_SECONDS+retimeEnd,BOSS_REST_SECONDS+beat.wind,BOSS_REST_SECONDS+beat.wind+1],
        [0,0,.56,1.24,beat.high,retimeEnd,beat.wind,beat.wind+1]):stroke;
    const retreat=phase==="stagger"||phase==="pickup"||phase==="armed"?1:
      phase==="reclaim"?1-smooth(u/.45):phase==="defeat"?1-smooth(e.time/.55):0;
    this.slapSettle=phase==="exposed"?slapCurve(clock,[0,.17,.38,.70,1.1],[0,1,.44,.08,0]):0;
    const side=e.sides.length===1?(e.sides[0]===0?-1:1):0;
    const dying=phase==="defeat"?smooth(u):0;
    const swat=attack?this.swatRoot(e):null;
    const loadSide=side||((e.attack%2)?-1:1);
    const beamTurn=phase==="beam"?smooth(e.time/.38)*
      (1-smooth((e.time-BOSS_BEAM.charge-BOSS_BEAM.lock-BOSS_BEAM.fire)/BOSS_BEAM.recover)):0;
    const neutralWeight=1-Math.max(approach,coil,gather,feast,retreat,beamTurn,dying);
    const readySurge=phase==="rest"&&!e.nextAttackIsSlap&&e.time>BOSS_PRE_ATTACK_HOLD?
      Math.sin(Math.PI*(e.time-BOSS_PRE_ATTACK_HOLD)/BOSS_REST_SECONDS)**2:0;
    // The short reset still feels like a breath before a charge, never a
    // new attack tell: posture rises as the next action comes into view.
    this.slapHeadRoll=loadSide*(.12*torque-.066*impact+.052*readySurge);
    // The standby stance is set back from the platform. Keep the lower body
    // outside the deck while the upper body leans forward into the target.
    const longReach=swat?smooth((swat.y-SWAT_ROOT_LIFT)/(18.9-SWAT_ROOT_LIFT)):0;
    const travel=THREE.MathUtils.lerp(approach,smooth((approach-.31)/.69),longReach);
    this.body.position.x=(swat?.x??0)*travel*(phase==="withdraw"?1-.25*smooth(u/.50):1);
    const fallBack=phase==="defeat"?12*smooth(u/.6):0;
    this.body.position.z+=((swat?.z??-REST_SETBACK)+REST_SETBACK)*travel-1.25*coil+
      (FEED_Z*feast+3.16*stagger-fallBack)*MASTERMIND.scale;
    // Keep the loaded elbow outside the rim until the shoulder can rise over it.
    // Ease the setback out before lock so the planted strike is unchanged.
    if(preLift||phase==="wind")this.body.position.z-=slapCurve(wristStroke,[0,.65,1.50,beat.wind-.95,beat.wind],[0,2.5,2.5,2.5,0]);
    // Keep the open aperture at its established delivery height even with a
    // straighter chest. Preserve the actual mesh/socket as the one aim point.
    const portY=this.furnace.position.y,portZ=this.furnace.position.z;
    const portHeight=(x:number)=>portY*Math.cos(x)-portZ*Math.sin(x);
    const feedLift=5+MASTERMIND.scale*(portHeight(.65)-portHeight(FEED_PITCH));
    const rising=THREE.MathUtils.lerp(stand,smooth(stand/.45),longReach);
    this.body.position.y+=(swat?.y??0)*rising+2.15*coil-2.25*gather-.22*settle+feedLift*feast+5.5*stagger-dying*23
      +.53*torque-.60*impact+.75*readySurge;
    this.spine.rotation.set(SWAT_PITCH*approach-.21*coil+.12*gather+.008*settle+FEED_PITCH*feast+.32*stagger+dying*.8
      -.085*torque-.020*impact-.056*readySurge,
      SEATED_TURN*neutralWeight+side*.21*coil+loadSide*(.18*torque+.08*readySurge),side*.09*coil+loadSide*(.072*torque+.018*impact));
    const reaction=bossArmReaction(e.impactTime),hitSide=e.impactSide;
    this.body.position.z-=2.25*reaction.chest;
    this.body.position.y-=.46*reaction.chest;
    this.body.position.x+=hitSide*.76*reaction.chest;
    this.spine.rotation.x-=.27*reaction.chest;
    this.spine.rotation.y+=hitSide*.48*reaction.chest;
    this.spine.rotation.z-=hitSide*.22*reaction.chest;
    if(retreat>0){
      // A hard exit is intentional: from the first sever frame neither the
      // body nor its remaining arm hangs over the playable space.
      const t=e.retreatClock+e.time;
      this.body.position.z-=retreat*(8.0+2.3*Math.exp(-3.2*t));
      this.body.position.x+=side*retreat*(1.6*Math.sin(t*4.5+.8)+.45*Math.sin(t*8.3));
      this.body.position.y+=retreat*.9*Math.sin(t*5.1+.4);
      this.spine.rotateX(retreat*(-.52-.27*Math.exp(-2*t)+.12*Math.sin(t*4.1)));
      this.spine.rotateZ(side*retreat*(.14*Math.sin(t*5.2+.2)+.06*Math.cos(t*8.1)));
      this.recoilGazeWeight=retreat;
      this.recoilGaze.copy(this.stage.localToWorld(new THREE.Vector3(
        side*(7+4*Math.sin(t*3.8+.5)),30+5*Math.sin(t*5.5),14)));
    }
    // At the sever event recoil the actual planted pose backward first.
    // Once loose, asymmetrical free-side motion decays as the arm is reclaimed.
    const loss=bossArmLossPose(phase,e.time,this.elapsed,stagger);
    const lostSide=e.detached===0?-1:1;
    this.body.position.z-=loss.back;
    this.body.position.x+=lostSide*loss.sway;
    this.spine.rotateX(-loss.chestUp);
    this.spine.rotateY(lostSide*loss.weave);
    this.spine.rotateZ(lostSide*loss.lean);
    this.armLossChin=loss.chinUp;
    for(let i=0;i<2;i++){
      const out=i===0?-1:1,hip=this.hips[i];
      const seated=(1-stand)*(1-feast)*(1-retreat), crouch=.55*gather+.24*coil;
      if(hip)hip.rotation.set(SEATED_HIP*seated-crouch*stand+(.10*approach-.08)*stand,
        out*(.13*seated+.09*stand),out*(.10*stand+.08*crouch));
      this.knees[i].rotation.set(SEATED_KNEE*seated+(phase==="reclaim"?.52*Math.sin(Math.PI*u):0)-.48*gather*stand-.14*coil*stand+.05*stand,0,0);
    }
    // Counter-tilt the pane during feeding: vertical lip, same authored socket.
    if(feeding)this.furnace.quaternion.copy(this.spine.quaternion).invert();
    else this.furnace.quaternion.identity();
    this.furnace.visible=feeding;
    this.furnace.scale.y=Math.max(.001,phase==="consumeOpen"?smooth((u-.35)/.65):phase==="consumeClose"?1-smooth(u/.5):1);
    this.furnacePower=feeding?this.furnace.scale.y*feast:0;
    const fallBlend=e.chunkCombat&&phase==="defeat"?smooth(e.time/DROP_BLEND):1;
    if(fallBlend<1){
      // Start from the pose actually hit, not the distant authored fall pose.
      // Delay the rim correction until the last part of the backward recoil.
      this.body.position.lerp(this.defeatPosition,1-fallBlend);
      this.spine.quaternion.slerp(this.defeatSpine,1-fallBlend);
      for(let i=0;i<2;i++){
        const [hip,knee,ankle]=this.defeatLegs[i];
        this.hips[i].quaternion.slerp(hip,1-fallBlend);
        this.knees[i].quaternion.slerp(knee,1-fallBlend);
        this.ankles[i].quaternion.slerp(ankle,1-fallBlend);
      }
    }
    this.body.updateWorldMatrix(true,true);
    // Through the lunge, the foot rail takes over leg clearance. Do not
    // push the body away using stale seated thigh/knee bounds before solving
    // the actual leg pose; doing that clipped the fist's final IK reach.
    if(fallBlend===1)this.clearPlatform(feeding,longReach>.45,attack&&longReach>.45?smooth((stand-.3)/.45):0);
    if(attack&&swat){
      const main=e.sides[0]??0;
      for(let i=0;i<2;i++){
        const out=i===0?-1:1,rail=bossFootRail(out,i===main,stand,preLift?0:beat.stroke/beat.contact,swat,longReach,this.platformRadius,MASTERMIND.scale,phase==="withdraw"?u:undefined);
        poseBossLeg(this.hips[i],this.knees[i],this.shins[i],this.ankles[i],this.body,this.stage,
          rail.foot,rail.pitch,out,MASTERMIND.scale,smooth(stand/.19),rail.deck);
      }
      this.body.updateWorldMatrix(true,true);
    }
    this.furnace.getWorldPosition(this.furnaceWorld);
    this.chestWorld.copy(this.furnaceWorld);
    const front=new THREE.Vector3(0,0,1).transformDirection(this.stage.matrixWorld);
    this.slapGazeWeight=beat.gaze;
    this.slapGaze.copy(e.targets[e.sides[0]]);
    if(e.sides.length===2)this.slapGaze.lerp(e.targets[e.sides[1]],.5);

    for(let i=0;i<2;i++) {
      const warning=this.warnings[i];
      warning.visible=e.sides.includes(i)&&["wind","lock","slam"].includes(phase);
      warning.position.copy(e.targets[i]).setY(.045);
      (warning.material as THREE.MeshBasicMaterial).opacity=phase==="lock"?.95:.45+.2*Math.sin(e.time*7);
      this.cracks[i].visible=e.arms[i]<BOSS_FIGHT.armHealth;
      this.cracks[i].scale.setScalar(1+.08*Math.sin(e.time*11));
      if(i===e.detached)continue;
      if(attack && e.sides.includes(i)) {
        this.upperArms[i].position.x=(i===0?-1:1)*(2.85-.12*coil);
        this.upperArms[i].position.y=2.83+.95*coil;
        this.upperArms[i].position.z=-.20*coil;
        this.upperArms[i].updateWorldMatrix(true,true);
        const target=e.targets[i].clone();
        const shoulder=this.upperArms[i].getWorldPosition(new THREE.Vector3());
        const out=i===0?-1:1;
        const offset=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z).multiplyScalar(MASTERMIND.scale).applyQuaternion(this.stage.quaternion).add(shoulder);
        const rest=this.fists[i].getWorldPosition(new THREE.Vector3());
        const restHand=this.fists[i].getWorldQuaternion(new THREE.Quaternion());
        const homeUpper=this.upperArms[i].quaternion.clone(),homeFore=this.forearms[i].quaternion.clone();
        // Photo pairs 2/3, 4/5, 6/7, 8/9: wide elbow, upright forearm,
        // then shoulder-led extension. Keep the loaded reach short enough to
        // retain an actual bent elbow, rather than a straight overhead spoke.
        const gathered=offset(out*1.9,-2.0,-1.2),elbowLead=offset(out*3.4,.35,-1.8),loaded=offset(out*3.15,4.45,-1.1);
        const finalLoad=offset(out*3.08,4.65,-.68);
        const lateral=new THREE.Vector3(1,0,0).transformDirection(this.stage.matrixWorld);
        const aimAcross=e.targets[i].clone().sub(shoulder).dot(lateral)/MASTERMIND.scale;
        const release=offset(THREE.MathUtils.clamp(out*1.38+aimAcross*.26,-2.7,2.7),4.05,.30);
        // Once committed the last part of the punch is nearly vertical over
        // the actual locked mark; there is no big lateral swat after lock.
        const above=e.targets[i].clone().addScaledVector(front,-.45).add(new THREE.Vector3(0,7.25,0));
        let influence=1,elbowLift=.22,wristTurn=1,palmDown=1;
        if(preLift||phase==="wind"){
          // Shoulder/elbow rise before the wrist follows. Three connected
          // targets hold a visible folded arm rather than tracing a pinwheel.
          influence=smooth(wristStroke/.85);wristTurn=smooth(wristStroke/1.60);palmDown=0;
        }
        if(phase==="lock")palmDown=0;
        if(preLift||phase==="wind"||phase==="lock"||phase==="slam"){
          slapPath(target,wristStroke,[0,.56,1.24,beat.high,beat.late,beat.wind,beat.prep,beat.fall,beat.contact],
            [rest,gathered,elbowLead,loaded,loaded,finalLoad,release,above,e.targets[i]],true);
          elbowLift=slapCurve(wristStroke,[0,.57,1.24,beat.high,beat.prep,beat.fall,beat.contact],[.22,.72,.72,0,0,.12,.22]);
        }
        if(phase==="slam"){
          // The torso uncoils first; the hand cuts down then rolls the closed knuckles down
          // before impact. The last quarter finishes directly on the mark.
          palmDown=smooth((u-.20)/.58);
        }
        if(phase==="withdraw"){
          const peeled=e.targets[i].clone().addScaledVector(front,-2).add(new THREE.Vector3(0,7,0));
          // Peel vertically, then glide the hand itself into the live home
          // socket. Blending two joints independently across the whole stroke
          // sent the wrist far outside both its pickup and resting marks.
          const tuck=peeled.clone().lerp(rest,.56);
          tuck.y=Math.max(tuck.y,shoulder.y-3.5);
          slapPath(target,u,[0,.24,.55,1],[e.targets[i],peeled,tuck,rest]);
          influence=1-smooth((u-.76)/.24);wristTurn=1-smooth((u-.63)/.37);
          elbowLift=.22+.16*smooth(u/.25);
        }
        // Blend through the back/outside of the shoulder, not across the
        // shoulder-to-wrist ray (which would flip the IK hinge at the apex).
        const referencePole=new THREE.Vector3(out,-.18,-1.8);
        const pole=new THREE.Vector3(out,-.18,-.7).lerp(new THREE.Vector3(0,1,0),elbowLift);
        const fold=slapCurve(wristStroke,[0,1.24,beat.high,beat.wind,beat.prep,beat.fall,beat.contact],[0,0,1,1,.86,.19,0]);
        pole.lerp(referencePole,fold);
        if(phase==="withdraw") {
          // Transport the planted hinge around the shorter wrist arc. A fixed
          // upward pole becomes collinear on an edge mark and spins the elbow.
          const inverse=this.stage.matrixWorld.clone().invert();
          const planted=e.targets[i].clone().sub(shoulder).transformDirection(inverse);
          const current=target.clone().sub(shoulder).transformDirection(inverse);
          pole.set(out,-.18,-.7).lerp(new THREE.Vector3(0,1,0),.22);
          pole.addScaledVector(planted,-pole.dot(planted)).normalize();
          pole.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(planted,current));
        }
        this.reachFist(i,target,elbowLift,pole);
        this.upperArms[i].quaternion.slerp(homeUpper,1-influence);
        this.forearms[i].quaternion.slerp(homeFore,1-influence);
        this.upperArms[i].updateWorldMatrix(true,true);
        this.orientFist(i,wristTurn,front,palmDown,preLift||phase==="wind"?restHand:undefined);
      } else if(attack) {
        // The free arm counterbalances the loaded shoulder instead of hanging
        // rigidly while the chest turns. It stays on the outside of the pit.
        this.upperArms[i].rotation.x+=.22*coil-.06*settle+.19*torque-.11*impact;
        this.upperArms[i].rotation.z+=(i===0?-1:1)*(.085*torque+.055*impact);
        this.forearms[i].rotation.x-=.42*coil+.10*settle+.24*torque-.09*impact;
      } else if(e.reward) {
        // The surviving arm hangs beside the retreating body. Reclaim starts
        // from this same pose; only its own lift takes the arm into the reach.
        const out=i===0?-1:1;
        this.upperArms[i].rotation.set(.10-.105*reaction.arm,0,out*(.17+.13*reaction.arm+.36*loss.armRoll));
        this.forearms[i].rotation.set(-.25-.18*reaction.arm-.50*loss.armPitch,0,0);
        this.fists[i].rotation.set(.04,-out*Math.PI/2,0);
      }
      // The body must clear the deck at sever. Carry the surviving limb's
      // actual local pose with it, then let the arm fall to its side instead
      // of resetting the humerus/wrist on the same frame.
      if(phase==="stagger"||phase==="defeat") {
        const blend=phase==="defeat"&&e.chunkCombat?fallBlend:smooth(e.time/(phase==="stagger"?.60:.55));
        if(fallBlend<1)this.upperArms[i].position.lerp(this.defeatShoulders[i],1-fallBlend);
        this.upperArms[i].quaternion.slerp(this.armJoin[i][0],1-blend);
        this.forearms[i].quaternion.slerp(this.armJoin[i][1],1-blend);
        this.fists[i].quaternion.slerp(this.armJoin[i][2],1-blend);
      }
    }
    if(retreat>0&&fallBlend===1){
      this.clearStaggerRim(retreat);
      this.furnace.getWorldPosition(this.furnaceWorld);this.chestWorld.copy(this.furnaceWorld);
    }
    if(e.detached>=0) {
      const arm=this.upperArms[e.detached];
      // Capture the presented wrist and elbow before the loose-fall defaults
      // run. A carried fist has a different local wrist orientation.
      if(phase==="reclaim"&&this.lastEncounterPhase!==phase){this.reclaimPosition.copy(arm.position);this.reclaimRotation.copy(arm.quaternion);this.reclaimFore.copy(this.forearms[e.detached].quaternion);this.reclaimHand.copy(this.fists[e.detached].quaternion);}
      const fall=this.looseFallPhase===phase?smooth((e.time-this.looseFallStart)/(phase==="stagger"?1.8:1)):1;
      const rot=this.looseStartRotation.clone().slerp(this.looseLandRotation,fall);
      const straight=this.looseLandGrip.clone().sub(new THREE.Vector3(0,-6.5,0).multiplyScalar(MASTERMIND.scale).applyQuaternion(this.looseLandRotation));
      const pos=this.looseStartPosition.clone().lerp(straight,fall);pos.y+=.25*Math.sin(Math.PI*fall);
      this.forearms[e.detached].quaternion.copy(this.looseStartFore).slerp(new THREE.Quaternion(),fall);
      this.fists[e.detached].quaternion.copy(this.looseStartHand);
      if(e.carried && phase!=="reclaim") {
        const bat=giantBatPose(player,this.carryYaw,e.swingTime);
        rot.copy(giantBatRotation(bat.axis));
        pos.copy(bat.grip).sub(BAT_GRIP.clone().multiplyScalar(MASTERMIND.scale).applyQuaternion(rot));
        this.forearms[e.detached].quaternion.identity();
        this.fists[e.detached].quaternion.identity();
      }
      if(phase==="reclaim") {
        pos.copy(this.reclaimPosition);rot.copy(this.reclaimRotation);
        const shoulder=this.spine.localToWorld(new THREE.Vector3(e.detached===0?-2.85:2.85,2.83,0));
        const home=this.spine.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,e.detached===0?-.12:.12)));
        const outside=front.clone().negate(),high=shoulder.clone().addScaledVector(outside,2).add(new THREE.Vector3(0,8,0));
        const down=new THREE.Vector3(0,-1,0),outRotation=new THREE.Quaternion().setFromUnitVectors(down,outside);
        if(u>.42&&u<.70){
          const t=smooth((u-.42)/.28);pos.lerp(high,t);
          // Lift the heavy end clear before rolling its captured orientation.
          // This overlapping arch avoids dragging a corner through the deck.
          pos.y+=6*Math.sin(Math.PI*t);
          // Keep captured wrist roll instead of reconstructing only the long axis.
          rot.slerp(outRotation,smooth((u-.48)/.22));
        }else if(u>=.70){const t=smooth((u-.70)/.30);pos.copy(high).lerp(shoulder,t);rot.copy(outRotation).slerp(home,t);}
        const t=smooth((u-.70)/.30);
        this.forearms[e.detached].quaternion.copy(this.reclaimFore).slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.24,0,0)),t);
        this.fists[e.detached].quaternion.copy(this.reclaimHand).slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,e.detached===0?Math.PI/2:-Math.PI/2,0)),t);

      }
      arm.position.copy(pos);arm.quaternion.copy(rot);arm.scale.setScalar(MASTERMIND.scale);
      arm.updateWorldMatrix(true,true);
      if(phase!=="reclaim"&&!e.carried)this.orientFist(e.detached,this.looseFromCarry?fall:1,front);
      this.poseDigits(e.detached,0);
      // The thicker forearm can become the support surface as it unfolds.
      // Measure the rigid mesh vertices without allocating/translating vectors;
      // this only runs for the one detached, uncarried arm, not every actor.
      if(!e.carried&&phase!=="reclaim"){
        arm.updateWorldMatrix(true,true);
        let lowest=Infinity;
        arm.traverse(o=>{
          if(!(o instanceof THREE.Mesh)||o.userData.noBossCollision)return;
          const p=o.geometry.attributes.position,m=o.matrixWorld.elements;
          for(let n=0;n<p.count;n++)lowest=Math.min(lowest,m[1]*p.getX(n)+m[5]*p.getY(n)+m[9]*p.getZ(n)+m[13]);
        });
        // At sever the shoulder still hangs outside the rim below deck level.
        // Ease support in before that shoulder falls onto the platform, keeping
        // the exact detached pose on the first frame instead of popping upward.
        const palm=this.fists[e.detached].localToWorld(new THREE.Vector3(0,0,.94766546));
        arm.position.y+=Math.max(0,BOSS_DECK_Y-palm.y,(BOSS_DECK_Y-lowest)*(this.looseFromCarry?1:smooth(fall/.2)));
      }
    }else if(this.looseSide>=0)this.restoreArms();
    this.group.updateWorldMatrix(true,true);
    if(phase==="reclaim" && e.detached>=0) {
      const good=1-e.detached,brace=this.stage.localToWorld(new THREE.Vector3(good===0?-3:3,8,6));
      brace.lerp(this.armGraspPoint(),smooth(u/.42));
      const arm=this.upperArms[good],fore=this.forearms[good],fist=this.fists[good];
      const previous=[arm.quaternion.clone(),fore.quaternion.clone(),fist.quaternion.clone()];
      this.reachFist(good,brace,true,new THREE.Vector3(good===0?-.78:.78,1,-.72),.42);
      fist.quaternion.copy(fore.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.braceHandRotation(good)));
      // Lift from the lowered rest before extending out across the lip.
      const follow=smooth(u/.25);
      arm.quaternion.slerp(previous[0],1-follow);
      fore.quaternion.slerp(previous[1],1-follow);
      fist.quaternion.slerp(previous[2],1-follow);
      const release=smooth((u-.78)/.22),out=good===0?-1:1;
      this.upperArms[good].quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,out*.12)),release);
      this.forearms[good].quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.24,0,0)),release);
      this.fists[good].quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-out*Math.PI/2,0)),release);
      this.group.updateWorldMatrix(true,true);
    }
    for(let i=0;i<2;i++)this.fists[i].getWorldPosition(this.fistWorlds[i]);
    this.lastEncounterPhase=phase;
  }

  start(yaw:number,radius:number) {
    this.platformRadius=radius;
    this.restoreArms();this.encounter=null;this.lastEncounterPhase="";
    this.contact?.reset();
    this.strikeFragments.clear();
    this.beamHits=[];this.fightFrame=null;
    this.elapsed=0;this.active=true;this.group.visible=true;
    this.stage.position.set(Math.sin(yaw)*(radius+MASTERMIND.outside),0,Math.cos(yaw)*(radius+MASTERMIND.outside));
    this.stage.rotation.y=yaw+Math.PI;
    this.floor.rotation.z=-yaw;
    this.rim.position.set(this.stage.position.x*1.45,24,this.stage.position.z*1.45);
    this.update(0,this.gaze.set(0,0,0),false);
  }
  stop() {this.strikeFragments.clear();this.active=false;this.elapsed=0;this.fightFrame=null;this.beamHits=[];this.group.visible=false;for(const s of this.spotlights)s.intensity=0;this.rim.intensity=0;this.furnacePower=0;}

  refreshLighting() {
    const p=mastermindPhase(this.elapsed);
    const on=this.active && lightOn("boss");
    this.rim.intensity=on?p.glow*.7:0;
    const v=bossPerformance(this.fightFrame);
    for(const lamp of this.spotlights)lamp.intensity=on?p.eyes*100*(1+v.energy*7+v.discharge*4):0;
    this.pool.uniforms.glow.value=on?p.eyes*(1+v.energy*.35+v.discharge*.4):0;
  }

  spawnStrikeFragments(point: THREE.Vector3, direction: number) {
    this.strikeFragments.emit(point,
      new THREE.Vector3(1,0,0).transformDirection(this.stage.matrixWorld),
      new THREE.Vector3(0,0,-1).transformDirection(this.stage.matrixWorld),direction);
  }

  setBeamHits(hits: BossBeamHit[]) { this.beamHits=hits; }

  update(dt:number,player:THREE.Vector3,playing=true,fight:BossBeamFrame|null=null,glowOnly=false) {
    if(!this.active || (!playing && this.elapsed>0))return;
    if(playing)this.strikeFragments.tick(dt);
    const phase=this.encounter?.phase;
    if(phase!==this.lastEncounterPhase&&(phase==="stagger"||phase==="defeat")){
      if(phase==="defeat"&&this.encounter!.chunkCombat){
        this.defeatPosition.copy(this.body.position);this.defeatSpine.copy(this.spine.quaternion);this.defeatHead.copy(this.head.quaternion);
        for(let i=0;i<2;i++){
          this.defeatShoulders[i].copy(this.upperArms[i].position);
          this.defeatLegs[i][0].copy(this.hips[i].quaternion);
          this.defeatLegs[i][1].copy(this.knees[i].quaternion);
          this.defeatLegs[i][2].copy(this.ankles[i].quaternion);
        }
      }
      for(let i=0;i<2;i++){
        const [upper,fore,fist]=this.armJoin[i];
        upper.copy(this.upperArms[i].quaternion);fore.copy(this.forearms[i].quaternion);fist.copy(this.fists[i].quaternion);
      }
    }
    if(this.encounter && this.encounter.detached>=0){
      const side=this.encounter.detached;
      if(this.looseSide!==side || (this.wasCarried&&!this.encounter.carried&&!["reclaim","defeat"].includes(this.encounter.phase)))this.beginLooseFall(side);
      if(!this.wasCarried&&this.encounter.carried){this.looseGrip.copy(this.upperArms[side].worldToLocal(this.fists[side].getWorldPosition(new THREE.Vector3())));this.looseStartFore.copy(this.forearms[side].quaternion);}
      this.wasCarried=this.encounter.carried;
    }
    this.fightFrame=fight;
    this.recoilGazeWeight=0;this.slapGazeWeight=0;this.slapSettle=0;this.slapHeadRoll=0;this.furnacePower=0;this.armLossChin=0;
    if(playing){
      this.elapsed+=Math.max(0,Math.min(dt,.1));
      if(glowOnly)this.elapsed=Math.min(this.elapsed,MASTERMIND.wait+MASTERMIND.swell+MASTERMIND.hold);
    }
    // The fight cannot fall back to a seated/reveal pose after the combat
    // clock has left reveal, even after a render stall or skipped frames.
    if(this.encounter&&this.encounter.phase!=="reveal")this.elapsed=Math.max(this.elapsed,bossStandTime());
    const p=mastermindPhase(this.elapsed);
    const v=bossPerformance(fight);
    this.atmosphere.uniforms.glow.value=p.glow;this.atmosphere.uniforms.time.value=this.elapsed;
    this.refreshLighting();
    if (glowOnly && p.rise === 0) {
      // The main-run horizon cue is glow only. Leave the buried skeleton
      // at its start pose until the fight resumes the full reveal.
      this.body.visible = false;
      return;
    }
    this.body.position.y=MASTERMIND.standY-(1-p.rise)*MASTERMIND.bury-v.coil*.32+v.recoil*.24;
    this.spine.rotation.x=(1-p.rise)*.55+v.coil*.12-v.recoil*.11;
    this.spine.rotation.y=SEATED_TURN*p.rise;
    this.spine.rotation.z=THREE.MathUtils.lerp(-.035,.065,p.rise);
    if(this.encounter){
      // Finish the reveal's asymmetry before the fight pose takes ownership.
      const enterFight=1-smooth((p.rise-.80)/.20);
      this.spine.rotation.z*=enterFight;
    }
    // The bowed cranium passes deck height halfway through the closer reveal.
    // Give that passage a small outward arc, not a permanent anchor change or
    // the fight guard's much larger allowance for fully buried bounds. sin^4
    // settles smoothly into the slight standby setback.
    this.body.position.z=p.rise > 0 ? -REST_SETBACK*p.rise-(p.rise<1 ? 1.2*Math.sin(Math.PI*p.rise)**4 : 0) : 0;
    this.body.position.x=0;
    for(let i=0;i<2;i++){
      const out=i===0?-1:1;
      if(i!==this.encounter?.detached){
        this.upperArms[i].position.set(out*2.85,2.83,0);
        this.upperArms[i].rotation.set(.28*(1-p.rise)+v.coil*.20-v.recoil*.24,0,out*(.12+.11*(1-p.rise)+v.coil*.055+v.recoil*.04));
        this.forearms[i].rotation.set(-.24-.48*(1-p.rise)-v.coil*.22+v.recoil*.10,0,0);
        this.fists[i].rotation.set(0,-out*Math.PI/2,0);
        this.orientFist(i,0,new THREE.Vector3());
      }
      this.hips[i]?.rotation.set(SEATED_HIP,i===0?-.13:.13,0);
      this.knees[i].rotation.set(SEATED_KNEE-.35*(1-p.rise)-v.coil*.065,0,0);
      this.ankles[i].rotation.set(.14, i===0?-.095:.095,0);
    }
    this.body.visible=p.rise>0;
    if(this.encounter && p.rise>=1)this.poseEncounter(player);
    if(this.encounter?.chunkCombat)for(let i=0;i<2;i++){
      const stage=this.encounter.armStage(i);
      this.forearms[i].visible=stage<2;
      for(const part of this.forearms[i].children)if(part.userData.bossBreakPlate)part.visible=stage===0;
    }
    this.body.updateWorldMatrix(true,true);
    const feeding=feedingPhase(this.encounter?.phase);
    this.gaze.copy(player);this.gaze.y+=1.35;
    if(fight&&!feeding){
      // Match the exact live collision target throughout lock/fire; only
      // blend the head in the non-firing ends of the beam performance.
      const follow=fight.kind==="charge"?smooth(fight.u/.30):
        fight.kind==="recover"?1-smooth(fight.u):fight.kind==="gap"?0:1;
      this.gaze.lerp(fight.target,follow);
    }
    if(!feeding){
      if(this.slapGazeWeight>0)this.gaze.lerp(this.slapGaze,this.slapGazeWeight);
      if(this.recoilGazeWeight>0)this.gaze.lerp(this.recoilGaze,this.recoilGazeWeight);
    }
    this.head.lookAt(this.gaze);this.aimQ.copy(this.head.quaternion);
    this.head.quaternion.slerpQuaternions(this.bowedQ,this.aimQ,mastermindHeadUnbow(p.rise));
    this.head.rotateZ(-.095*p.rise+this.slapHeadRoll); // roll about the gaze axis; +Z still points at the player
    if(!feeding){
      this.head.rotateX(v.coil*.06-v.recoil*.075+.035*this.slapSettle-this.armLossChin);
      if(this.encounter){
        const recoil=bossArmReaction(this.encounter.impactTime),side=this.encounter.impactSide;
        this.head.rotateY(side*.77*recoil.head);
        this.head.rotateZ(-side*.36*recoil.head);
        this.head.rotateX(-.26*recoil.head);
      }
    }
    if(phase==="defeat"&&this.encounter!.chunkCombat)
      this.head.quaternion.slerp(this.defeatHead,1-smooth(this.encounter!.time/DROP_BLEND));
    this.head.updateWorldMatrix(true,true);
    if(p.rise>0&&p.rise<1)this.clearRevealHead();
    this.eyeTarget.position.set(fight?.target.x ?? player.x,.045,fight?.target.z ?? player.z);
    if(feeding) {
      const phase=this.encounter!.phase,u=this.encounter!.u;
      const rise=phase==="consumeOpen"?smooth(u):phase==="consumeClose"?1-smooth(u):1;
      // Track Roger throughout, blending the light up to torso height rather
      // than snapping at the beginning/end of the shutters.
      this.eyeTarget.position.lerp(this.gaze,rise);
    } else if(this.recoilGazeWeight>0)this.eyeTarget.position.lerp(this.recoilGaze,this.recoilGazeWeight);
    const firing=fight?.kind==="fire";
    const charging=fight?.kind==="charge" || fight?.kind==="lock";
    this.beamMat.opacity=firing?.68+.22*v.discharge:0;
    this.coreMat.opacity=firing?1:0;
    for(const lamp of this.spotlights)lamp.angle=firing?.14:charging?.092+v.energy*.10:.092;
    for(let i=0;i<2;i++) {
      this.eyes[i].getWorldPosition(this.eyeWorlds[i]);
      this.spotlights[i].position.copy(this.eyeWorlds[i]);
      const glow=Math.min(1, p.eyes*(.72+v.energy*.45));
      this.haloMaterials[i].opacity=glow;
      this.flareMaterials[i].opacity=Math.min(1, p.eyes*((i===0?.16:.28)+v.energy*.5+v.discharge*.5));
      const swell=1+v.energy*1.3+v.discharge*1.4;
      this.halos[i].scale.set(1.45*swell,1.45*swell,1);
      this.flares[i].scale.set(2.15*(1+v.energy*.9+v.discharge*2),.35*(1+v.discharge),1);
      const ring=this.chargeRings[i];ring.visible=charging;
      ring.scale.setScalar(2.2-v.energy*1.4);
      (ring.material as THREE.MeshBasicMaterial).opacity=charging?.12+v.energy*.6:0;
      const hit=this.beamHits[i];
      const show=firing && !!hit;
      this.beams[i].visible=this.cores[i].visible=this.tips[i].visible=this.impacts[i].visible=show;
      if(show) {
        this.aimBeam(this.beams[i],this.cores[i],this.tips[i],hit.from,hit.point,hit.from.distanceTo(hit.point),.9+v.discharge*.35);
        this.impacts[i].position.copy(hit.point);
        this.impacts[i].scale.setScalar(hit.kind==="shield"?1.5:1.1);
        (this.impacts[i].material as THREE.SpriteMaterial).opacity=.8*v.discharge;
      }
    }
    const flare=v.energy*9+v.discharge*15;
    this.red.emissiveIntensity=p.eyes*4.8+flare*0.65;this.hot.emissiveIntensity=p.eyes*1.4+flare;
    this.floor.visible=this.recoilGazeWeight===0;
    this.floor.position.copy(this.eyeTarget.position).setY(.027);
    if(this.encounter?.phase==="defeat") {
      const fade=1-smooth(this.encounter.u*2);
      this.red.emissiveIntensity*=fade;this.hot.emissiveIntensity*=fade;
      for(const lamp of this.spotlights)lamp.intensity*=fade;
      for(const mat of [...this.haloMaterials,...this.flareMaterials])mat.opacity*=fade;
      this.pool.uniforms.glow.value*=fade;
    }
  }
  private aimBeam(sheath: THREE.Mesh, core: THREE.Mesh, tip: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, length: number, girth: number) {
    this.beamDir.subVectors(to, from);
    const full=this.beamDir.length()||1;
    this.beamDir.multiplyScalar(1/full);
    const span=Math.min(Math.max(0, length), full);
    const show=span>0.05;
    sheath.visible=show;core.visible=show;tip.visible=show;
    if(!show) return;
    this.aimQ.setFromUnitVectors(this.beamUp, this.beamDir);
    sheath.position.copy(from).addScaledVector(this.beamDir, span*0.5);
    core.position.copy(sheath.position);
    sheath.quaternion.copy(this.aimQ);core.quaternion.copy(this.aimQ);
    sheath.scale.set(girth, span, girth);
    core.scale.set(girth, span, girth);
    tip.position.copy(from).addScaledVector(this.beamDir, span);
    tip.scale.setScalar(0.85*girth);
  }
  dispose() {
    this.stop();this.strikeFragments.dispose();this.group.removeFromParent();
    for(const g of this.geometry)g.dispose();for(const m of this.materials)m.dispose();for(const t of this.textures)t.dispose();
    this.geometry.clear();this.materials.clear();this.textures.clear();
  }
  private geo<T extends THREE.BufferGeometry>(g:T):T {this.geometry.add(g);return g;}
  private material<T extends THREE.Material>(m:T):T {this.materials.add(m);return m;}
  private layDepth() {
    this.group.traverse((o) => {
      if (o === this.group || o === this.floor) return;
      if (o instanceof THREE.Light) {
        o.layers.enable(0);
        o.layers.enable(1);
        return;
      }
      o.layers.set(1);
    });
  }
  private part(parent:THREE.Group,g:THREE.BufferGeometry,m:THREE.Material,p:number[],s=[1,1,1]) {
    const mesh=new THREE.Mesh(g,m);mesh.position.set(p[0],p[1],p[2]);mesh.scale.set(s[0],s[1],s[2]);parent.add(mesh);return mesh;
  }
  private mergeStatic(group:THREE.Group) {
    const groups=new Map<THREE.Material,THREE.Mesh[]>();
    for(const n of group.children)if(n instanceof THREE.Mesh&&!Array.isArray(n.material)&&!n.userData.bossBreakPlate){
      const list=groups.get(n.material)??[];list.push(n);groups.set(n.material,list);
    }
    for(const [mat,list] of groups) {
      if(list.length<2)continue;
      const pieces=list.map(mesh=>{mesh.updateMatrix();const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();g.applyMatrix4(mesh.matrix);return g;});
      const merged=mergeGeometries(pieces);for(const p of pieces)p.dispose();
      if(merged){for(const mesh of list)group.remove(mesh);this.part(group,this.geo(merged),mat,[0,0,0]);}
    }
  }
  private halo(streak=false) {
    const size=64,data=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const dx=(x+.5-size/2)/(size/2),dy=(y+.5-size/2)/(size/2),d=Math.hypot(dx,dy);
      const a=streak?Math.pow(Math.max(0,1-Math.abs(dx)),2)*Math.exp(-dy*dy*75):Math.pow(Math.max(0,1-d),3);
      const i=(y*size+x)*4;data[i]=255;data[i+1]=streak?48:0;data[i+2]=0;data[i+3]=Math.round(a*255);
    }
    const texture=new THREE.DataTexture(data,size,size);texture.needsUpdate=true;texture.colorSpace=THREE.SRGBColorSpace;this.textures.add(texture);
    const mat=this.material(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,opacity:0,fog:false}));
    (streak?this.flareMaterials:this.haloMaterials).push(mat);return new THREE.Sprite(mat);
  }
}

