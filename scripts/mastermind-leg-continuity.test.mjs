import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {gameModule} from "./game-test-support.mjs";

const {Mastermind}=gameModule("mastermind.ts"),{BossEncounter,BOSS_DECK_Y}=gameModule("bossEncounter.ts");
const vec=()=>new T.Vector3(), quat=()=>new T.Quaternion();
const position = o => o.getWorldPosition(vec());
const rotation = o => o.getWorldQuaternion(quat());
const radius=19.1;

test("a long standing strike returns each articulated ankle without teleporting or flipping either knee",()=>{
  for(const yaw of [0,.43,Math.PI/2])for(const sides of [[0],[1],[0,1]]){
    const boss = new Mastermind(new T.Scene()), e = new BossEncounter(true);
    const front = new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    const across = new T.Vector3(front.z,0,-front.x);
    const player = front.clone().multiplyScalar(-14).addScaledVector(across,5);
    boss.start(yaw,radius); boss.elapsed=19; boss.encounter=e;
    e.enter("wind"); e.sides=sides; e.tick(.01,player,front,radius);
    try {
      let lastPosition, lastRotation;
      for(const phase of ["wind","lock","slam","exposed","withdraw","rest"]){
        e.enter(phase);
        // Following a strike, sample the quiet first frame of rest. A new
        // attack would establish its own mark, not reuse this locked mark.
        const span = phase==="exposed"?.5:phase==="rest"?0:e.duration;
        const frames=Math.max(1,Math.ceil(span/e.attackClockRate*120));
        for(let f=0;f<=frames;f++){
          e.time=span*f/frames;
          boss.update(0,player);
          const feet=boss.ankles.map(position), knees=boss.knees.map(rotation);
          const local=feet.map(p=>boss.stage.worldToLocal(p.clone()));
          assert.ok(local[1].x-local[0].x>3.5,"the feet crossed or collapsed into a single leg");
          if(lastPosition)for(let i=0;i<2;i++){
            const context=`${yaw}/${sides}/${phase}/${e.time.toFixed(3)}/${i}`;
            assert.ok(feet[i].distanceTo(lastPosition[i])<2.8,`${context}: ankle jumped across the deck`);
            assert.ok(knees[i].angleTo(lastRotation[i])<.53,`${context}: knee hinge reversed`);
          }
          lastPosition=feet;
          lastRotation=knees;
        }
      }
    } finally { boss.dispose(); }
  }
});

test("shins and feet are permanently articulated meshes on the boss depth pass and the final hit remains planted",()=>{
  const scene=new T.Scene(), boss=new Mastermind(scene), e=new BossEncounter(true);
  const front=new T.Vector3(0,0,1), player=new T.Vector3(5,0,-14);
  boss.start(0,radius); boss.encounter=e;
  // Check hierarchy and layer membership even when the platform is meant to
  // hide his feet. No per-phase removal, opacity switch or global depth order.
  for(const elapsed of [0,12,16,19]){
    boss.elapsed=elapsed; boss.update(0,player);
    for(let i=0;i<2;i++){
      assert.equal(boss.shins[i].parent,boss.knees[i]);
      assert.equal(boss.ankles[i].parent,boss.shins[i]);
      assert.ok(boss.shins[i].children.some(o=>o.isMesh&&o.visible&&o.layers.isEnabled(1)));
      assert.ok(boss.ankles[i].children.some(o=>o.isMesh&&o.visible&&o.layers.isEnabled(1)));
    }
  }
  e.enter("wind"); e.sides=[0,1]; e.tick(.01,player,front,radius);
  e.enter("slam");e.time=e.duration;boss.update(0,player);
  const planted=boss.ankles.map(position);
  e.enter("exposed");boss.update(0,player);
  for(let i=0;i<2;i++){
    assert.ok(position(boss.ankles[i]).distanceTo(planted[i])<1e-8);
    assert.ok(boss.fistWorlds[i].distanceTo(e.targets[i])<.08);
    const box=new T.Box3().setFromObject(boss.ankles[i],true);
    assert.ok(Math.abs(box.min.y-BOSS_DECK_Y)<.01,"rendered sole misses the surface");
  }
  boss.dispose();
});
