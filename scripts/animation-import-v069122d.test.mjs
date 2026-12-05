import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { gameModule, engineMethods } from './game-test-support.mjs';
const { buildRobot, detachLimb } = gameModule('robot.ts');
const { copyLimbs } = gameModule('unit.ts');
const { KINDS } = gameModule('kinds.ts');
const { JointGasEffects } = gameModule('jointGas.ts');
const { RollPresentation } = gameModule('rollPresentation.ts');
const { GetupPresentation } = gameModule('getupPresentation.ts');
function setup() {
  const scene = new THREE.Scene();
  const u = { rig: buildRobot('zeta'), limbs: copyLimbs(KINDS.zeta.hp, 'zeta'),
    alive:true, yaw:0, y:0, dodgeT:0, rollDx:0, rollDz:1, downT:0, getupT:0,
    slamT:0, flipDur:0, flipGetup:false,
    left:{kind:'idle'},right:{kind:'idle'},leftKick:{kind:'idle'},rightKick:{kind:'idle'} };
  scene.add(u.rig.root);
  return {scene,u};
}
function world(scene) {
  scene.updateMatrixWorld(true);
  const out=[];scene.traverse(node=>out.push([node,[...node.matrixWorld.elements],node.position.clone(),node.quaternion.clone()]));
  return out;
}
function same(scene,before) {
  scene.updateMatrixWorld(true);
  for(const [node,m,p,q] of before) {
    assert.ok(node.position.distanceTo(p)<1e-10, `${node.name}: local position`);
    assert.ok(1-Math.abs(node.quaternion.dot(q))<1e-10, `${node.name}: local orientation`);
    node.matrixWorld.elements.forEach((v,i)=>assert.ok(Math.abs(v-m[i])<1e-10,`${node.name}: world ${i}`));
  }
}
function active(u,kind) {
  if(kind==='roll') {
    const view=new RollPresentation();view.begin(u,0,1,.58);u.dodgeT=.29;view.observe(u);view.observe(u);return view;
  }
  const view=new GetupPresentation();u.getupT=.9;view.observe(u);u.getupT=.45;view.observe(u);return view;
}
for(const kind of ['roll','getup']) {
  test(`122d ${kind} restores real broken-joint sockets before subsequent gas emissions`,()=>{
    const {scene,u}=setup(),gas=new JointGasEffects(scene);
    u.limbs.rightArm.attached=false;
    const loose=detachLimb(u.rig,'rightArm',scene);loose.position.set(9,7,3);
    gas.startLimb(u,'rightArm');
    const view=active(u,kind),before=world(scene);
    const socket=u.rig.sockets.rightArm;
    const expected=socket.localToWorld(new THREE.Vector3(0,-.06,0));
    try { view.apply(u,1,0); } finally { view.restore(); }
    same(scene,before);
    gas.tick(1/60);
    assert.ok(gas.puffs.some(p=>p.life>0&&p.position.distanceTo(expected)<1e-8));
    assert.equal(gas.activeEmitters,1);
    gas.dispose();
  });
  test(`122d ${kind} tolerates head loss then yields to torso destruction without moving debris`,()=>{
    const {scene,u}=setup(),view=active(u,kind);
    u.limbs.head.attached=false;
    const head=detachLimb(u.rig,'head',scene);head.position.set(7,5,-8);
    let before=world(scene);
    try {view.apply(u,1,0);}finally{view.restore();}
    same(scene,before);
    // Mirror 121c's destruction order: extremities first, then the chest.
    for(const id of ['leftArm','rightArm','leftLeg','rightLeg','torso']) {
      u.limbs[id].attached=false;
      const part=detachLimb(u.rig,id,scene);if(part)part.position.x+=4;
    }
    before=world(scene);
    view.apply(u,1,0);
    same(scene,before); // Deferral must be a no-op even before restoration.
    view.restore();same(scene,before);
  });
}


test('122d actual draw syncs joint flashes after both poses and restores on sync/render errors', () => {
  const { KIND_STATS } = gameModule('robot.ts');
  const Probe = engineMethods(['draw'], { THREE, FIXED:1/60, KIND_STATS, _look:new THREE.Vector3() });
  for (const failure of ['', 'sync', 'render']) {
    const events=[], bloom={enabled:true};
    const info={autoReset:true,render:{calls:99,triangles:99},reset(){this.render.calls=0;this.render.triangles=0;}};
    const g=Object.assign(new Probe(), {
      renderer:{info},screen:'playing',acc:0,player:{kind:'zeta',x:0,y:0,z:0},enemies:[{kind:'epsilon'}],hasBody:()=>true,
      rollPresentation:{apply(){events.push('roll');},restore(){events.push('restore-roll');}},
      getupPresentation:{apply(u){events.push('getup:'+u.kind);},restore(){events.push('restore-getup');}},
      jointGas:{syncRender(){events.push('sync');if(failure==='sync')throw Error('sync');}},
      updateMotionTrails(){},bossPass:{configure(){}},dofPass:{configure(){}},smaaPass:{},
      composer:{passes:[bloom],render(){events.push('render');info.render.calls+=2;info.render.triangles+=12;if(failure==='render')throw Error('render');}},
    });
    if(failure)assert.throws(()=>g.draw(),new RegExp(failure));else g.draw();
    assert.deepEqual(events,failure==='sync'?['roll','roll','getup:zeta','getup:epsilon','sync','restore-getup','restore-roll']:['roll','roll','getup:zeta','getup:epsilon','sync','render','restore-getup','restore-roll']);
    assert.equal(bloom.enabled,true);
    assert.equal(info.autoReset,true);
    assert.equal(g.frameDrawCalls,failure==='sync'?undefined:2);
    assert.equal(g.frameTriangles,failure==='sync'?undefined:12);
  }
});
