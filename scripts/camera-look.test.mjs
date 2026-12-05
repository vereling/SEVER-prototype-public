import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as THREE from "three";
import { gameModule } from "./game-test-support.mjs";

const read = name => readFileSync(new URL(`../src/game/${name}`, import.meta.url), "utf8");
const transpile = code => ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const module = async name => import(`data:text/javascript;base64,${Buffer.from(transpile(read(name))).toString("base64")}`);
const { mouseViewPitch, CHASE_HEIGHT_SCALE, DEFAULT_VIEW_PITCH, VIEW_PITCH_LIMIT, VIEW_PITCH_MIN } = await module("cameraLook.ts");
const {CAMERA_DEFAULTS, CAMERA_CONTROLS, normalizeCamera, loadCamera, saveCamera} = gameModule("cameraSettings.ts");
const binds = await module("binds.ts");
const source = ts.createSourceFile("engine.ts", read("engine.ts"), ts.ScriptTarget.Latest, true);
const cls = source.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === "GameEngine");
const methods = ["cameraPlacement", "containCamera"].map(name => cls.members.find(n => n.name?.getText(source) === name).getText(source)).join("\n");
function cameraFixture(scale = CHASE_HEIGHT_SCALE) {
  const C = new Function("THREE", "_fwd", "setForward", "CAMERA_DEFAULTS", transpile(`class CameraProbe { ${methods} }`) + ";return CameraProbe;")(
    THREE, new THREE.Vector3(), (yaw, out) => out.set(Math.sin(yaw), 0, Math.cos(yaw)), CAMERA_DEFAULTS);
  const g = new C(); Object.assign(g, { screen: "playing", player: { x: 0, y: 0, z: 0 }, camLookY: 1.52, camYaw: .4, camPitch: DEFAULT_VIEW_PITCH, camKick: 0, arena: { radius: 19.1, obstacles: [] }, form: () => "stand" });
  return g;
}
function view(g) {
  const from = new THREE.Vector3(), look = new THREE.Vector3(); g.cameraPlacement(from, look);
  return { from, direction: look.clone().sub(from).normalize() };
}

test("camera controls move the real eye and aim, preserving legal bounds", () => {
  const g = cameraFixture(); g.cameraSettings = {...CAMERA_DEFAULTS};
  const initial = view(g);
  g.cameraSettings.height = CAMERA_DEFAULTS.height + 2; assert.ok(Math.abs(view(g).from.y - initial.from.y - 2) < 1e-8);
  g.cameraSettings = {...CAMERA_DEFAULTS, distance:300};
  assert.ok(Math.hypot(view(g).from.x,view(g).from.z) > Math.hypot(initial.from.x,initial.from.z)*2);
  g.cameraSettings = {...CAMERA_DEFAULTS, shoulder:-2};
  assert.ok(view(g).from.distanceTo(initial.from) > 2);
  g.cameraSettings = {...CAMERA_DEFAULTS, aimDistance:8};
  assert.ok(view(g).direction.distanceTo(initial.direction) > .02);
  for (const row of CAMERA_CONTROLS) for (const value of [row.min,row.max]) {
    g.cameraSettings = {...CAMERA_DEFAULTS,[row.key]:value};
    const v = view(g); assert.ok(v.from.toArray().every(Number.isFinite)); assert.ok(v.from.y >= .4);
  }
});

test("saved camera defaults round trip; experiments and bad storage cannot overwrite them", () => {
  const data = new Map();
  globalThis.localStorage = {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  try {
    assert.deepEqual(loadCamera(),CAMERA_DEFAULTS);
    const saved = {...CAMERA_DEFAULTS,fov:73,height:2,distance:240,pitch:-8,impact:false};
    assert.equal(saveCamera(saved),true); assert.deepEqual(loadCamera(),saved);
    const draft = loadCamera(); draft.fov=35; assert.equal(loadCamera().fov,73);
    assert.equal(normalizeCamera({fov:Infinity,height:999,lookSpeed:-5}).fov,55);
    assert.equal(normalizeCamera({height:999}).height,6);
    localStorage.setItem=()=>{throw Error("storage unavailable");};
    assert.equal(saveCamera(draft),false); assert.deepEqual(loadCamera(),saved);
  } finally { delete globalThis.localStorage; }
});

test("live settings drive engine lens, follow response, pitch, sensitivity and save/revert", () => {
  const names = ["getCameraSettings","setCameraSettings","saveCameraDefault","restoreCameraDefault","resetCameraFactory","followCamera"];
  const body = names.map(name=>cls.members.find(n=>n.name?.getText(source)===name).getText(source)).join("\n");
  let saved = {...CAMERA_DEFAULTS};
  const C = new Function("THREE","normalizeCamera","saveCamera","loadCamera","CAMERA_DEFAULTS","useGameStore","_desired","_look",transpile(`class Probe {${body}}`)+";return Probe;")(
    THREE,normalizeCamera,v=>{saved={...v};return true;},()=>({...saved}),CAMERA_DEFAULTS,{getState:()=>({setHud(){}})},new THREE.Vector3(),new THREE.Vector3());
  const g = new C(); Object.assign(g,{cameraSettings:{...CAMERA_DEFAULTS},screen:"paused",camera:new THREE.PerspectiveCamera(),camFollow:new THREE.Vector3(),camLookFollow:new THREE.Vector3(),camFollowReady:false,hasBody:()=>true,containCamera(){},cameraPlacement:(eye,look)=>{eye.set(0,2,4);look.set(0,1,0);}});
  g.setCameraSettings({fov:80,pitch:-8,lookSpeed:2}); g.followCamera(.016);
  assert.equal(g.camera.fov,80); assert.ok(Math.abs(g.camPitch+8*Math.PI/180)<1e-10); assert.equal(g.lookScale,2);
  assert.equal(g.saveCameraDefault(),true); g.resetCameraFactory(); assert.equal(g.getCameraSettings().fov,55);
  g.restoreCameraDefault(); assert.equal(g.getCameraSettings().fov,80);
  g.camFollowReady=true; g.camFollow.set(0,0,0); g.cameraSettings.follow=1; g.followCamera(.1); const slow=g.camera.position.length();
  g.camFollow.set(0,0,0); g.cameraSettings.follow=25; g.followCamera(.1); assert.ok(g.camera.position.length()>slow*5);
  g.camLookFollow.set(5,5,5); g.cameraSettings.turn=1; g.followCamera(.1); const slowTurn=g.camLookFollow.distanceTo(new THREE.Vector3(0,1,0));
  g.camLookFollow.set(5,5,5); g.cameraSettings.turn=25; g.followCamera(.1); assert.ok(g.camLookFollow.distanceTo(new THREE.Vector3(0,1,0))<slowTurn/5);
});

test("default elevated view keeps player chest and head inside the picture", () => {
  const g = cameraFixture(); g.camPitch = DEFAULT_VIEW_PITCH;
  for (const yaw of [0, .4, Math.PI, -1.8]) for (const aspect of [16 / 9, 21 / 9]) {
    g.camYaw = yaw;
    const v = view(g), camera = new THREE.PerspectiveCamera(55, aspect, .1, 100);
    camera.position.copy(v.from); camera.lookAt(v.from.clone().add(v.direction)); camera.updateMatrixWorld();
    for (const y of [1.1, 1.65]) {
      const ndc = new THREE.Vector3(0, y, 0).project(camera);
      assert.ok(Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1, "player stays on screen at spawn");
    }
  }
});
test("v0.9.2 pitch moves the chase eye and keeps look on the player", () => {
  const g = cameraFixture();
  assert.equal(mouseViewPitch(0, 72, 1), VIEW_PITCH_LIMIT);
  assert.equal(mouseViewPitch(0, -72, 1), VIEW_PITCH_MIN);
  for (const yaw of [0, .4, Math.PI, -1.8]) {
    g.camYaw = yaw; g.camPitch = 0;
    const neutral = view(g);
    g.camPitch = mouseViewPitch(0, 72, .001066);
    const down = view(g);
    assert.ok(down.from.y > neutral.from.y, "mouse down raises the chase eye");
    assert.ok(down.direction.y < neutral.direction.y, "mouse down looks down at the player");
    g.camPitch = mouseViewPitch(0, -72, .001066);
    const up = view(g);
    assert.ok(up.from.y < neutral.from.y, "mouse up lowers the chase eye");
  }
});
test("factory chase matches v0.69.34g stand distance", () => {
  const g = cameraFixture();
  g.form = () => "stand"; g.player.y = 0; g.cameraSettings = {...CAMERA_DEFAULTS};
  const stand = view(g).from;
  assert.ok(Math.hypot(stand.x, stand.z) > 2.5);
  const baseline = cameraFixture();
  g.screen = baseline.screen = "title"; assert.deepEqual(view(g), view(baseline));
});
test("collision containment keeps the chase eye off pillars and above the floor", () => {
  const g = cameraFixture(); g.player.x = 18.4; g.arena.obstacles = [{ x: 17.3, z: -1.5, r: .5 }];
  for (const pitch of [VIEW_PITCH_MIN, 0, DEFAULT_VIEW_PITCH, VIEW_PITCH_LIMIT]) {
    g.camPitch = pitch; const v = view(g);
    const o = g.arena.obstacles[0];
    assert.ok(Math.hypot(v.from.x - o.x, v.from.z - o.z) >= o.r + .5 - .05);
    assert.ok(v.from.y >= .4);
  }
  const outside = new THREE.Vector3(24, 2, 0);
  g.containCamera(outside);
  assert.ok(Math.hypot(outside.x, outside.z) > g.arena.radius - .45);
  assert.ok(outside.y >= .4);
});

test("crane look continues above the old ceiling without lowering the eye or changing saved factory framing", () => {
  const g=cameraFixture();g.cameraSettings={...CAMERA_DEFAULTS};
  for(const height of [-1,1,6])for(const distance of [60,115,500]){
    g.cameraSettings.height=height;g.cameraSettings.distance=distance;g.camPitch=-.18;
    const eye=view(g).from;let last=view(g).direction.y;
    for(let step=1;step<=100;step++){
      g.camPitch=-.18+(VIEW_PITCH_MIN+.18)*step/100;const v=view(g);
      assert.ok(v.from.distanceTo(eye)<1e-9,'upward gaze pushed the physical eye into the floor');
      assert.ok(v.direction.y>=last-1e-9,'upward input reversed');last=v.direction.y;
    }
  }
  g.cameraSettings={...CAMERA_DEFAULTS};g.camPitch=VIEW_PITCH_MIN;
  assert.ok(view(g).direction.y>.85,'cannot look high enough at Mastermind');
  assert.equal(CAMERA_DEFAULTS.pitch,-7.63);
  assert.equal(normalizeCamera({...CAMERA_DEFAULTS,pitch:-65}).pitch,-65);
});

test("real input accepts up/down drag with zero movementY, and locked movement is counted once", () => {
  const listeners = new Map();
  const canvas = { addEventListener: (type, fn) => listeners.set(type, fn), setPointerCapture() {}, releasePointerCapture() {} };
  const document = { addEventListener() {}, removeEventListener() {}, hasFocus: () => true, hidden: false };
  const window = { addEventListener() {}, removeEventListener() {} };
  const sense = gameModule("dualsense.ts");
  const code = transpile(read("input.ts")).replace(/import[\s\S]*?from "\.\/(?:binds|dualsense|haptics)";/g, "").replace(/export /g, "");
  const dependencies = { ...binds, ...sense, ...gameModule("haptics.ts") };
  const Input = new Function("window", "document", ...Object.keys(dependencies), code + ";return Input;")(window, document, ...Object.values(dependencies));
  const input = new Input(); input.attach(canvas);
  const emit = (type, values) => listeners.get(type)({ pointerId: 1, button: 0, buttons: 1, clientX: 200, clientY: 200, movementX: 0, movementY: 0, ...values });
  emit("pointerdown"); emit("pointermove", { clientY: 160 }); assert.equal(input.mouseDy, -40);
  emit("pointermove", { clientY: 230 }); assert.equal(input.mouseDy, 30);
  emit("pointerup", { buttons: 0 }); emit("pointermove", { clientY: 300, buttons: 0 }); assert.equal(input.mouseDy, 30);
  input.mouseDy = 0; input.pointerLocked = true;
  emit("mousemove", { movementY: -25 }); emit("pointermove", { movementY: -25 }); assert.equal(input.mouseDy, -25);
  input.detach();
});
