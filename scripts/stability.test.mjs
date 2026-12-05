import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import * as THREE from "three";
import { gameModule, gameSource, engineMethods, transpile } from "./game-test-support.mjs";

const camera = gameModule("cameraSettings.ts");
const pitch = gameModule("cameraLook.ts");
const resources = gameModule("renderResources.ts");
const robot = gameModule("robot.ts");
const heat = gameModule("heatPaint.ts");

test("ST48-01: mounting/reloading with stale garage data never saves the project; explicit save still works", async () => {
  const book = gameModule("lookbook.ts");
  const stale = {...book.emptyLookbook("zeta"), updatedAt:"2026-09-01T00:00:00Z", shots:[{id:"old",clip:"dump",t:1,joints:{}}]};
  const stored = JSON.stringify(stale);
  const previous = {storage:globalThis.localStorage,fetch:globalThis.fetch};
  let posts = [];
  globalThis.localStorage = {getItem:()=>stored, setItem:()=>assert.fail("mount changed local draft")};
  globalThis.fetch = async (url,options) => {posts.push({url,options}); return {ok:true};};
  try {
    const source = ts.createSourceFile("GameView.tsx",gameSource("GameView.tsx"),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
    let callback;
    const visit = n => {
      if (ts.isCallExpression(n) && n.expression.getText(source)==="useEffect" && n.arguments[0]?.getText(source).includes("new GameEngine")) callback=n.arguments[0];
      ts.forEachChild(n,visit);
    };
    visit(source);
    assert.ok(callback);
    const boot = new Function("canvasRef","loadLocal","saveProject","GameEngine","window","setEngine","setBootError","reportCrash","useGameStore",
      transpile("const boot=" + callback.getText(source)) + ";return boot;")(
        {current:{}},book.loadLocal,book.saveProject,class {ready=Promise.resolve();dispose(){}},{},()=>{},()=>{},()=>{},{getState:()=>({setHud(){}})});
    boot()(); boot()();
    assert.equal(posts.length,0);
    assert.equal(localStorage.getItem("sever-lookbook-zeta"),stored);
    await book.saveProject(stale);
    assert.equal(posts.length,1);
    assert.equal(posts[0].url,"/__lookbook");
    assert.equal(posts[0].options.method,"POST");
  } finally { globalThis.localStorage=previous.storage; globalThis.fetch=previous.fetch; }
});

test("ST48-02: contacts stop closing speed, preserve separating/tangential speed, and skip rams", () => {
  const C=engineMethods(["separateUnits"]);
  for (const angle of [0,Math.PI/2,Math.PI,-Math.PI/2,.71]) for (const closing of [true,false]) {
    const nx=Math.cos(angle),nz=Math.sin(angle),sign=closing?1:-1;
    const a={x:0,z:0,vx:sign*nx-nz*3,vz:sign*nz+nx*3,ramT:0,alive:true};
    const b={x:.8*nx,z:.8*nz,vx:-sign*nx-nz*3,vz:-sign*nz+nx*3,ramT:0,alive:true};
    const g=Object.assign(new C(),{player:a,enemies:[b],collideRadius:()=>.5});
    g.separateUnits();
    assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-1.08)<1e-9);
    const relative=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
    assert.ok(Math.abs(relative-(closing?0:-2))<1e-9);
    for (const u of [a,b]) assert.ok(Math.abs(-u.vx*nz+u.vz*nx-3)<1e-9);
    a.ramT=1; b.x=a.x+.1; b.z=a.z;
    g.separateUnits(); assert.ok(Math.abs(b.x-a.x-.1)<1e-9);
  }
});

function cameraFixture(names=[]) {
  const C=engineMethods(["getCameraSettings","setCameraSettings","stepFrame","cameraPlacement","containCamera",...names],{
    THREE,...camera,...pitch,input:{sample:()=>({ix:0,iy:0,lookX:0,lookY:0,rateX:0,rateY:0})},
    applyPauseInput:s=>s,shouldRequestLock:()=>false,LOOK:gameModule("tuning.ts").LOOK,FIXED:1/60,
    _fwd:new THREE.Vector3(),_desired:new THREE.Vector3(),_look:new THREE.Vector3(),
    setForward:(yaw,out)=>out.set(Math.sin(yaw),0,Math.cos(yaw)),useGameStore:{getState:()=>({setHud(){}})},
  });
  return Object.assign(new C(),{disposed:false,timer:{update(){},getDelta:()=>0},fpsFrames:0,fpsT:0,renderGovernor:{sample:()=>false},
    screen:"paused",lockGrace:0,camWhipT:0,camYaw:0,slowMo:0,acc:0,present(){},
    cameraSettings:{...camera.CAMERA_DEFAULTS},player:{x:0,y:0,z:0},camLookY:1.52,camPitch:pitch.DEFAULT_VIEW_PITCH,camKick:0,
    arena:{radius:19.1,obstacles:[]},form:()=>"stand"});
}
const legalEye=(g,eye)=>{
  assert.ok(eye.toArray().every(Number.isFinite));
  assert.ok(eye.y>=.4);
  // 131g removes the pit-wall camera clamp; floor/pillar collision still applies.
  for(const o of g.arena.obstacles) assert.ok(Math.hypot(eye.x-o.x,eye.z-o.z)>=o.r+.5-1e-7,"eye inside pillar");
};
test("ST48-03: pitch controls and old saved extremes stay unchanged across a no-input frame", () => {
  const g=cameraFixture();
  const control=camera.CAMERA_CONTROLS.find(x=>x.key==="pitch");
  assert.equal(control.min,pitch.VIEW_PITCH_MIN*180/Math.PI);
  assert.equal(control.max,pitch.VIEW_PITCH_LIMIT*180/Math.PI);
  for(const angle of [-70,-30,control.min,-8,0,control.max,50,70]) {
    g.setCameraSettings({pitch:angle});
    const before=g.camPitch;
    g.stepFrame();
    assert.ok(Math.abs(g.camPitch-before)<1e-12);
    assert.ok(before>=pitch.VIEW_PITCH_MIN-1e-12 && before<=pitch.VIEW_PITCH_LIMIT+1e-12);
  }
});
test("ST48-04: full yaw/shoulder/pitch/distance sweep keeps floor and pillar fallback legal", () => {
  const g=cameraFixture(),eye=new THREE.Vector3(),look=new THREE.Vector3();
  g.arena.obstacles=[{x:7.4,z:7.4,r:.55},{x:0,z:11.2,r:.55},{x:18.2,z:9.4,r:1.1}];
  for(const [x,z] of [[18.4,0],[-18.4,0],[0,18.4],[0,-18.4],[7.4,6.45],[0,10.25]]) {
    Object.assign(g.player,{x,z});
    for(let i=0;i<32;i++) for(const shoulder of [-3,.72,3]) for(const distance of [60,100,500]) for(const value of [pitch.VIEW_PITCH_MIN,pitch.VIEW_PITCH_LIMIT]) {
      g.camYaw=i*Math.PI/16;g.camPitch=value;
      g.cameraSettings={...camera.CAMERA_DEFAULTS,shoulder,distance};
      g.cameraPlacement(eye,look);legalEye(g,eye);
    }
  }
});
test("ST48-04: smoothed eye crossing a pillar is contained before rendering", () => {
  const g=cameraFixture(["followCamera"]);
  g.arena.obstacles=[{x:0,z:-3,r:.55}];
  Object.assign(g,{camera:new THREE.PerspectiveCamera(),camFollow:new THREE.Vector3(-2,2,-3),
    camLookFollow:new THREE.Vector3(),camFollowReady:true,hasBody:()=>true,
    cameraPlacement:(eye,look)=>{eye.set(2,2,-3);look.set(0,1,0);}});
  g.followCamera(Math.log(2)/g.cameraSettings.follow);
  legalEye(g,g.camera.position);
  assert.deepEqual(g.camFollow.toArray(),g.camera.position.toArray());
});

function inventory(root, extra=[]) {
  const all=new Set(extra);
  root.traverse(o=>{
    if(o.geometry)all.add(o.geometry);
    for(const mat of Array.isArray(o.material)?o.material:[o.material])if(mat)all.add(mat);
  });
  return all;
}
function watch(all) {
  const disposed=new Map();
  for(const value of all) value.addEventListener("dispose",()=>disposed.set(value,(disposed.get(value)??0)+1));
  return disposed;
}
test("ST48-05: heated graft survives either owner's disposal; unique materials release once", () => {
  for(const first of ["donor","recipient"]) {
    const donor=robot.buildRobot("gamma"),recipient=robot.buildRobot("zeta"),scene=new THREE.Scene();
    scene.add(donor.root,recipient.root);
    robot.dressArmVerb(donor.leftFore,donor.palette,-1,"laser");
    heat.paintHeatMaterials(donor.leftArm,.8);
    const arm=robot.detachLimb(donor,"leftArm",scene);
    const removed=robot.detachLimb(recipient,"leftArm",scene);
    resources.disposeRenderTree(removed);
    robot.attachLimb(recipient.sockets.leftArm,arm);
    const all=new Set([...inventory(donor.root,Object.values(donor.palette)),...inventory(recipient.root,Object.values(recipient.palette))]);
    const disposed=watch(all),held=inventory(arm);
    const firstRig=first==="donor"?donor:recipient;
    robot.disposeRobot(firstRig);
    if(first==="donor")for(const item of held)assert.equal(disposed.has(item),false,"graft prematurely disposed");
    robot.disposeRobot(first==="donor"?recipient:donor);
    robot.disposeRobot(donor);robot.disposeRobot(recipient);
    for(const item of all) {
      if(item.isMaterial) assert.equal(disposed.get(item),1,"material leak/double disposal");
      else if(item.type==="PlaneGeometry") assert.equal(disposed.get(item),1,"glyph geometry leak");
      else assert.equal(disposed.has(item),false,"shared geometry disposed");
    }
  }
});
test("ST48-05: replaced materials share textures until their final mesh is discarded", () => {
  const texture=new THREE.Texture(),geometry=new THREE.PlaneGeometry();
  const original=new THREE.MeshPhongMaterial({map:texture,emissiveMap:texture});
  const a=new THREE.Mesh(geometry,original),b=new THREE.Mesh(geometry,original),root=new THREE.Group().add(a,b);
  resources.trackRenderTree(root);
  const clone=original.clone(),disposed=watch([texture,geometry,original,clone]);
  a.material=clone; resources.trackRenderMesh(a);
  resources.disposeRenderTree(b);
  assert.equal(disposed.get(original),1);assert.equal(disposed.has(texture),false);assert.equal(disposed.has(geometry),false);
  resources.disposeRenderTree(root);
  resources.disposeRenderTree(root);
  for(const item of [texture,geometry,original,clone])assert.equal(disposed.get(item),1);
});
test("ST48-05: actual arm, leg and torso graft completion releases the marker, never the graft", () => {
  const kinds=gameModule("kinds.ts"),unit=gameModule("unit.ts");
  const C=engineMethods(["graftPickup","finishGraft","restoreHead"],{
    ...resources,...robot,...unit,...gameModule("types.ts"),...gameModule("carry.ts"),...gameModule("tuning.ts"),
    _limb:new THREE.Vector3(),gameAudio:{graft(){}},noteVerb(){},
  });
  for(const [id,slot] of [["leftArm","arm"],["leftLeg","leg"],["torso","torso"]]) {
    const scene=new THREE.Scene(),donor=robot.buildRobot("gamma"),rig=robot.buildRobot("zeta");
    scene.add(donor.root,rig.root);
    const limb=robot.detachLimb(donor,id,scene),held=inventory(limb);
    const marker=new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial());
    const loot={root:new THREE.Group().add(limb,marker),limb,marker,source:"gamma",slot,side:"left",arm:"laser"};
    scene.add(loot.root);
    const p={rig,alive:true,kind:"zeta",x:0,z:0,limbs:unit.copyLimbs(kinds.KINDS.zeta.hp,"zeta"),
      left:unit.idleArm(false),right:unit.idleArm(false)};
    const dropped=[];
    const g=Object.assign(new C(),{scene,player:p,pickups:[loot],trauma:0,addFloater(){},pushHud(){},resetLaser(){},
      unitHasLaser:()=>false,tossDropped:obj=>dropped.push(obj)});
    const disposed=watch([...held,marker.geometry,marker.material]);
    g.graftPickup(loot,true,p,"left");
    assert.equal(g.pickups.length,0);assert.equal(loot.root.parent,null);
    assert.equal(rig.groups[id],limb);
    assert.equal(disposed.get(marker.geometry),1);assert.equal(disposed.get(marker.material),1);
    robot.disposeRobot(donor);
    for(const item of held)assert.equal(disposed.has(item),false,"completion/donor disposal destroyed a graft");
    robot.disposeRobot(rig);
    for(const obj of dropped)resources.disposeRenderTree(obj);
    for(const item of held)if(item.isMaterial)assert.equal(disposed.get(item),1);
  }
});
test("ST48-05: repeated robot, husk, debris and discarded loot cleanup has no owned material survivors", () => {
  const C=engineMethods(["disposeUnit","clearEnemies","clearUnits","clearHusks","clearPickups","disposePickup","clearBooms"],{...resources,...robot,gameAudio:{clearLimbBreaks(){}}});
  const g=Object.assign(new C(),{bankClaims:[],lastBankClaims:[],applyBankLights(){},skate:new Map(),motionTrails:{clear(){}},pickups:[],debris:[],husks:[],enemies:[],ejectEffects:{clear(){}}});
  for(let cycle=0;cycle<6;cycle++) {
    const materials=new Set(),glyphs=new Set();
    g.enemies=["zeta","epsilon","delta","gamma","beta","alpha"].map((kind,id)=>{
      const rig=robot.buildRobot(kind);
      heat.paintHeatMaterials(rig.leftArm,.75);
      for(const item of inventory(rig.root,Object.values(rig.palette)))if(item.isMaterial)materials.add(item);else if(item.type==="PlaneGeometry")glyphs.add(item);
      const arm=robot.detachLimb(rig,"leftArm",new THREE.Scene());
      if(id%3===0)g.husks.push({parts:[arm]});
      else if(id%3===1)g.debris.push({obj:arm});
      else {
        const marker=new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial());
        materials.add(marker.material);glyphs.add(marker.geometry);
        g.pickups.push({root:new THREE.Group().add(arm,marker),marker});
      }
      return {id,rig};
    });
    const disposed=watch([...materials,...glyphs]);
    g.clearUnits(true);
    for(const item of [...materials,...glyphs])assert.equal(disposed.get(item),1);
    assert.equal(g.pickups.length+g.debris.length+g.husks.length+g.enemies.length,0);
  }
});

test("v0.69.50g restore drops a stale pose cache after same-count limb and torso swaps", () => {
  const pose = gameModule("poseBlend.ts");
  const C = engineMethods(["restoreSimPose"], pose);
  const g = new C();
  const scene = new THREE.Scene();

  const host = robot.buildRobot("zeta"), donor = robot.buildRobot("zeta");
  scene.add(host.root, donor.root);
  const armBones = pose.listPoseBones(host.root);
  const armSnap = pose.makePoseSnap(armBones.length);
  pose.capturePose(armBones, armSnap, 0, 0, 0, 0);
  const dropped = robot.detachLimb(host, "leftArm", scene);
  const graft = robot.detachLimb(donor, "leftArm", scene);
  robot.attachLimb(host.sockets.leftArm, graft);
  dropped.position.set(9, 9, 9);
  const armUnit = { poseReady: true, poseSim: armSnap, poseBones: armBones, rig: host };
  g.restoreSimPose(armUnit);
  assert.equal(armUnit.poseReady, false);
  assert.equal(dropped.position.x, 9);
  assert.equal(pose.poseBonesMatch(armBones, pose.listPoseBones(host.root)), false);

  const chestHost = robot.buildRobot("zeta"), chestDonor = robot.buildRobot("epsilon");
  scene.add(chestHost.root, chestDonor.root);
  const torsoBones = pose.listPoseBones(chestHost.root);
  const torsoSnap = pose.makePoseSnap(torsoBones.length);
  pose.capturePose(torsoBones, torsoSnap, 0, 0, 0, 0);
  const chest = robot.detachLimb(chestDonor, "torso", scene);
  robot.detachLimb(chestHost, "torso", scene);
  robot.attachTorso(chestHost, chest, 0);
  chestHost.head.position.set(0, 0.46, 0);
  const torsoUnit = { poseReady: true, poseSim: torsoSnap, poseBones: torsoBones, rig: chestHost };
  g.restoreSimPose(torsoUnit);
  assert.equal(torsoUnit.poseReady, false);
  assert.equal(chestHost.head.position.y, 0.46);
});
