import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule,engineMethods} from './game-test-support.mjs';
const {Mastermind}=gameModule('mastermind.ts');
const {BossEncounter,BOSS_FIGHT:B}=gameModule('bossEncounter.ts');
const {BossFeeding}=gameModule('bossFeeding.ts');
const {paintHeatMaterials}=gameModule('heatPaint.ts');
const {lightOn,setLightFlags,defaultLightFlags}=gameModule('lightToggles.ts');

test('slap turns the head and chest while the lifted elbow leads the following wrist',()=>{
 const boss=new Mastermind(new T.Scene()),player=new T.Vector3(0,0,10);
 for(const yaw of [0,.4,Math.PI/2])for(const i of [0,1]){
  boss.start(yaw,19.1);boss.elapsed=19;const e=new BossEncounter();e.attack=i===0?1:0;boss.encounter=e;
  e.enter('rest');
  const front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  let frame=0;
  const pose=n=>{for(;frame<n;frame++){e.tick(1/(24*e.attackClockRate),player,front,19.1);boss.update(0,player);}};
  pose(19);const head=boss.head.getWorldQuaternion(new T.Quaternion());
  // At f15 the shoulder/elbow lead. The wrist reaches the high fold around
  // f49. These are engagement-relative, not normalized wind fractions.
  pose(33);const elbow=boss.forearms[i].getWorldPosition(new T.Vector3()),wrist=boss.fistWorlds[i].clone();
  assert.ok(elbow.y>wrist.y+1,'hand led the elbow through the gathering lift');
  pose(67);assert.ok(boss.fistWorlds[i].y>wrist.y+8,'wrist never followed into the overhead load');
  assert.ok(Math.abs(boss.spine.rotation.y)>.1,'chest failed to turn into the loaded side');
  // .96c video keeps the eyes engaged; counter-rotate some chest yaw instead of
  // the older large look-away. The head must still visibly accompany the load.
  // 101g moved the anchor to7.5m. The required turn now varies with heading
  // and target distance; a fixed .20rad minimum rejected correct near-side aim.
  // Require the full geometric turn to the loaded gaze, not just any small motion.
  pose(135); // late upright/lock, before the fast final descent
  const aimed=boss.gaze.clone().sub(boss.head.getWorldPosition(new T.Vector3())).normalize();
  const initial=new T.Vector3(0,0,1).applyQuaternion(head);
  const actual=boss.head.getWorldDirection(new T.Vector3());
  assert.ok(initial.angleTo(aimed)>.05,'fixture must demand a visible head turn');
  assert.ok(actual.dot(aimed)>.9999,'head failed to follow the loaded gaze');
  assert.ok(boss.head.getWorldQuaternion(new T.Quaternion()).angleTo(head)>=initial.angleTo(aimed)-1e-5,'head ignored part of the coil');
 }boss.dispose();
});

test('consume lowers the flush opening to carrier height and fades its reusable light through both shutters',()=>{
 const boss=new Mastermind(new T.Scene()),player=new T.Vector3();
 for(const yaw of [0,.4,Math.PI/2,Math.PI]){
  boss.start(yaw,19.1);boss.elapsed=19;const e=new BossEncounter();boss.encounter=e;
  const pose=(phase,u)=>{e.enter(phase);e.time=e.duration*u;boss.update(0,player);return boss.furnacePower;};
  assert.equal(pose('consumeOpen',0),0);
  const early=pose('consumeOpen',.5);assert.ok(early>0&&early<1);
  assert.equal(pose('consume',0),1);
  assert.ok(boss.furnaceWorld.y>1&&boss.furnaceWorld.y<2.1,'opening is out of reach');
  assert.ok(Math.hypot(boss.furnaceWorld.x,boss.furnaceWorld.z)<20,'opening retreated from the rim');
  assert.equal(boss.furnace.geometry.type,'PlaneGeometry');
  assert.ok(boss.furnace.material.color.r>5,'aperture lacks luminous headroom');
  assert.ok(pose('consumeClose',.25)<1);assert.equal(pose('consumeClose',1),0);
  pose('consume',0);boss.stop();assert.equal(boss.furnacePower,0);
 }boss.dispose();
});

test('a thrown part arcs under gravity and disappears inside the furnace',()=>{
 const f=new BossFeeding(),scene=new T.Scene(),root=new T.Group(),marker=new T.Object3D();scene.add(root);root.add(marker);
 const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshPhongMaterial({color:0x333333}));root.add(mesh);
 const piece={root,marker,enemyFood:true,vx:0,vz:0},a={id:1,x:0,y:0,z:0,yaw:0,ready:true};
 const mouth=new T.Vector3(0,0,16),opening=new T.Vector3(0,1.75,18.7),food=[piece];let deposits=0;
 const deposit=p=>{deposits++;assert.equal(p.consumeGlow,1);assert.ok(p.root.position.distanceTo(opening)<1e-6);assert.equal(p.root.scale.x,0);food.splice(0);root.removeFromParent();};
 f.tick(.1,[a],food,mouth,deposit,opening);assert.equal(piece.consumeGlow??0,0,'pickup heated before it was in throwing range');
 a.z=9;
 f.tick(.1,[a],food,mouth,deposit,opening);f.tick(.1,[a],food,mouth,deposit,opening);
 assert.equal(deposits,0);assert.ok(piece.consumeGlow>0&&piece.consumeGlow<1);assert.equal(f.flights.length,0);
 a.ready=false;f.tick(.1,[a],food,mouth,deposit,opening);assert.equal(piece.consumeGlow,undefined);assert.equal(piece.carrier,undefined);
 paintHeatMaterials(root,0);assert.equal(mesh.material.emissiveIntensity,1);assert.equal(mesh.material.emissive.getHex(),0);
 a.ready=true;a.z=9;piece.root.position.set(0,0,9);
 let peaked=0;
 for(let i=0;i<20&&deposits===0;i++){
  f.tick(.05,[a],food,mouth,deposit,opening);
  if(f.flights.length)peaked=Math.max(peaked,piece.root.position.y);
 }
 assert.ok(peaked>2.2,'toss had no readable arc');
 assert.equal(deposits,1);assert.equal(f.claims.size,0);assert.equal(f.flights.length,0);f.reset();mesh.geometry.dispose();mesh.material.dispose();
});

test('furnace bank illumination fades, respects the boss switch, and reuses existing light objects',()=>{
 const C=engineMethods(['tickBossEncounter','claimBank','applyBankLights'],{THREE:T,BOSS_FIGHT:B,input:{},gameAudio:{},_up:new T.Vector3(0,1,0),lightOn});
 const scene=new T.Scene(),boss=new Mastermind(scene);boss.start(0,19.1);boss.elapsed=19;
 const e=new BossEncounter();e.enter('consumeOpen');e.time=e.duration;boss.encounter=e;
 const player={alive:true,limbs:{torso:{attached:true}},rig:{root:new T.Group()},yaw:0,downT:0,dodgeT:0,slamT:0};
 const g=Object.assign(new C(),{bossMode:true,screen:'playing',player,bossEncounter:e,bossFeeding:new BossFeeding(),bossRoutes:new Map(),mastermind:boss,arena:{radius:19.1},enemies:[],pickups:[],debris:[],arms:()=>2,froze:()=>false,pushHud(){},bankClaims:[],lastBankClaims:[],lightBank:Array.from({length:64},()=>new T.PointLight())});
 const lamps=g.lightBank.slice();
 try{
  for(const u of [.5,.7,.95]){e.enter('consumeOpen');e.time=e.duration*u;g.bankClaims=[];g.tickBossEncounter(0);g.lastBankClaims=g.bankClaims;g.applyBankLights();assert.equal(g.bankClaims.length,3);assert.ok(g.bankClaims.every(c=>c.light==='boss'));}
  assert.ok(g.lightBank.some(l=>l.intensity>1000));
  setLightFlags({...defaultLightFlags(),boss:false});g.applyBankLights();assert.ok(g.lightBank.every(l=>l.intensity===0));
  setLightFlags(defaultLightFlags());e.enter('rest');g.bankClaims=[];g.tickBossEncounter(0);g.lastBankClaims=g.bankClaims;g.applyBankLights();assert.ok(g.lightBank.every(l=>l.intensity===0));assert.deepEqual(g.lightBank,lamps);
 }finally{setLightFlags(defaultLightFlags());boss.dispose();}
});

test('feeding keeps the solid torso beyond the actual grate and follows Roger through both shutters',()=>{
 const boss=new Mastermind(new T.Scene()),point=new T.Vector3(),out=new T.Vector3(),radius=19.1;
 for(const yaw of [0,.48,Math.PI/2,Math.PI]){
  boss.start(yaw,radius);boss.elapsed=19;const e=new BossEncounter();boss.encounter=e;
  out.copy(boss.stage.position).normalize();
  let previous=Infinity;
  for(const phase of ['consumeOpen','consume','consumeClose']){
   e.enter(phase);
   for(let frame=0;frame<=16;frame++){
    e.time=e.duration*frame/16;
    const roger=new T.Vector3(-3+frame*.6,frame%2*.7,1+Math.sin(frame)*4);
    boss.update(0,roger);
    const focus=roger.clone().add(new T.Vector3(0,1.35,0));
    const u=frame/16,s=u*u*u*(10+u*(-15+6*u));
    const lift=phase==='consumeOpen'?s:phase==='consumeClose'?1-s:1;
    const expectedLight=roger.clone().setY(.045).lerp(focus,lift);
    assert.ok(boss.eyeTarget.position.distanceTo(expectedLight)<1e-6);
    assert.ok(boss.spotlights.every(light=>light.target===boss.eyeTarget));
    const intended=focus.sub(boss.head.getWorldPosition(new T.Vector3())).normalize();
    assert.ok(boss.head.getWorldDirection(new T.Vector3()).dot(intended)>.99999);
    const lip=boss.furnace.getWorldDirection(new T.Vector3());
    assert.ok(Math.abs(lip.y)<1e-6,'furnace is not upright');
    const station=boss.furnaceWorld.dot(out);
    assert.ok(phase==='consumeClose'?station>=previous-1e-6:station<=previous+1e-6,'chassis reverses as the shutter moves');
    previous=station;
    boss.body.traverseVisible(mesh=>{
     if(!mesh.isMesh||mesh===boss.furnace||mesh.userData.noBossCollision)return;
     for(let parent=mesh.parent;parent;parent=parent.parent){
      if(parent===boss.head||boss.upperArms.includes(parent))return;
     }
     const {position}=mesh.geometry.attributes;
     for(let n=0;n<position.count;n++){
      point.fromBufferAttribute(position,n).applyMatrix4(mesh.matrixWorld);
      if(point.y<=.55)assert.ok(point.dot(out)>=radius+.1,'torso crosses grate: '+mesh.name);
     }
    });
   }
  }
 }
 boss.dispose();
});
