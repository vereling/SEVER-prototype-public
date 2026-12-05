import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { engineMethods, gameModule } from './game-test-support.mjs';

const { buildRobot, KIND_STATS, limbWorldPos } = gameModule('robot.ts');
const { MOVE } = gameModule('tuning.ts');
const { applyHangingPose } = gameModule('rig.ts');
const { RollPresentation } = gameModule('rollPresentation.ts');
const Baseline = engineMethods(['poseDodge'], { MOVE, KIND_STATS, applyHangingPose });

// Execute the unchanged simulation tuck on the real mesh hierarchy, then the
// render transaction. These are geometry tests, not browser/feel acceptance.
test('actual robot geometry stays above the roll floor and combat limb centers restore', () => {
  const baseline = new Baseline();
  for (const [kind, dx, dz] of [['zeta',0,1],['delta',0,-1],['beta',1,0]]) {
    const rig = buildRobot(kind);
    const u = { kind, rig, yaw: 0, y: 0, alive: true, dodgeT: 0, rollDx: dx, rollDz: dz,
      limbs: Object.fromEntries(['head','torso','leftArm','rightArm','leftLeg','rightLeg'].map(id=>[id,{attached:true}])),
      slamT:0, downT:0, getupT:0, flipGetup:false, left:{kind:'idle'},right:{kind:'idle'},leftKick:{kind:'idle'},rightKick:{kind:'idle'} };
    const view = new RollPresentation(); view.begin(u,dx,dz,MOVE.rollDur);
    const point = new THREE.Vector3(), axis = new THREE.Vector3(dz,0,-dx);
    for (const phase of [.1,.2,.3,.4,.5,.6,.69,.75,.85,.95]) {
      u.dodgeT = MOVE.rollDur*(1-phase); baseline.poseDodge(u);
      rig.root.position.set(2,Math.sin(phase*Math.PI)*.28+MOVE.footLift,-3);
      rig.root.quaternion.setFromAxisAngle(axis,phase*Math.PI*2); rig.pelvis.position.y=.68;
      const before = Object.keys(u.limbs).map(id=>limbWorldPos(rig,id,new THREE.Vector3()).toArray());
      view.observe(u);
      try {
        view.apply(u,1,KIND_STATS[kind].hunch);
        let low=Infinity;
        rig.root.traverse(mesh=>{
          if (!mesh.isMesh || !mesh.visible) return;
          const positions=mesh.geometry.attributes.position;
          for(let i=0;i<positions.count;i++) {
            point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
            low=Math.min(low,point.y);
          }
        });
        assert.ok(low>=.036999, `${kind} phase ${phase} penetrates floor: ${low}`);
        assert.ok(low<.12, `${kind} phase ${phase} floats: ${low}`);
      } finally { view.restore(); }
      const after = Object.keys(u.limbs).map(id=>limbWorldPos(rig,id,new THREE.Vector3()).toArray());
      assert.deepEqual(after,before,'render posing must not enter hit selection');
    }
  }
});

test('roll integration stays presentation-only and keeps existing clocks/queue/damage contracts', () => {
  const engine=readFileSync(new URL('../src/game/engine.ts',import.meta.url),'utf8');
  assert.match(engine,/private stashPose\(u: Unit, dt = 0\) \{\s*this.syncRoot\(u\);\s*this.rollPresentation.observe\(u, this.froze\(u\) \? 0 : dt\)/);
  assert.match(engine,/private beginRollFrom\(p: Unit, dx: number, dz: number\) \{\s*this.rollPresentation.begin\(p, dx, dz, MOVE.rollDur\)/);
  assert.match(engine,/finally \{\s*this.getupPresentation.restore\(\);\s*this.rollPresentation.restore\(\);/);
  assert.equal(MOVE.rollDur,.58); assert.equal(MOVE.rollDist,2.09); assert.equal(MOVE.rollDmg,16);
  assert.ok(engine.includes('this.rollBuf = 0.2'));
  assert.ok(engine.includes('p.dodgeT > 0.18'));
  assert.ok(engine.includes('p.dodgeT > 0.12'));
  assert.ok(engine.includes('u.dodgeT > 0.06'));
  assert.ok(engine.includes('p.dodgeT / MOVE.rollDur < 0.78 && p.dodgeT / MOVE.rollDur > 0.34'));
  assert.ok(engine.includes('MOVE.rollDist / (MOVE.rollDur * 0.72)'));
  assert.ok(engine.includes('MOVE.rollDist / (MOVE.rollDur * 0.58)'));
});
