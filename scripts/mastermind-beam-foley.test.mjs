import test from "node:test";
import assert from "node:assert/strict";
import { gameModule } from "./game-test-support.mjs";

const { BossBeamAudio, beamFoleyControls } = gameModule("bossBeamAudio.ts");
const { GameAudio } = gameModule("audio.ts");

test("the three foley layers build, maintain charge into lock, and shift weight into the milling motor for fire", () => {
  const start = beamFoleyControls("charge",0);
  const lock = beamFoleyControls("lock",1);
  const fire = beamFoleyControls("fire",.3);
  assert.ok(lock.motor > start.motor * 2 && lock.coilHz > start.coilHz * 4);
  assert.deepEqual(beamFoleyControls("charge",1),lock);
  assert.deepEqual(beamFoleyControls("fire",0),lock);
  assert.ok(fire.motor > lock.motor && fire.rasp > lock.rasp && fire.coil < lock.coil);
});

test("one procedural voice follows the eye, survives rapid pause/resume without stacking, and releases once", async () => {
  const osc=[], gain=[];
  const param=()=>({value:0,events:[],cancelAndHoldAtTime(){},setTargetAtTime(...v){this.events.push(v)}});
  const node=()=>({connect(dest){return dest;},disconnect(){}});
  const ctx={
    currentTime:0,state:"running",
    createGain(){const n={...node(),gain:param()};gain.push(n);return n;},
    createOscillator(){const n={...node(),frequency:param(),start(){this.started=true},stop(){this.stopped=true}};osc.push(n);return n;},
    createBiquadFilter(){return {...node(),frequency:param(),Q:param()};},
  };
  const foley=new BossBeamAudio(ctx), a={x:1,y:2,z:3},b={x:2,y:3,z:4};
  const mix={lowpass:16000,dry:.8,send:.1};
  let opened=0,released=0;
  const points=[];
  const acquire=()=>{opened++;return {input:node(),move(p,m){points.push([p,m]);},release(){released++;}};};
  foley.sync("charge",.2,a,acquire,mix);
  foley.sync("lock",.5,b,acquire,mix);
  foley.stop();
  assert.equal(gain[0].gain.events.at(-1)[0],0);
  foley.sync("fire",.5,b,acquire,mix);
  assert.equal(opened,1);
  assert.deepEqual(points,[[a,mix],[b,mix],[b,mix]]);
  assert.ok(osc.every(o=>o.started && !o.stopped));
  assert.equal(osc.length,5);
  assert.ok(gain[0].gain.events.at(-1)[0]>.6);
  foley.stop(); foley.stop();
  await new Promise(resolve=>setTimeout(resolve,140));
  assert.equal(released,1);
  assert.ok(osc.every(o=>o.stopped));
  foley.sync("charge",0,a,acquire,mix);
  assert.equal(opened,2);
  ctx.state="closed";
  foley.stop();
  assert.equal(released,2);
});

test("GameAudio gates the foley on unlock, mute, effects and context state", () => {
  const audio=new GameAudio();
  let syncs=0,stops=0;
  audio.ctx={state:"running"};
  audio.spatialPool={};
  audio.beamFoley={sync(){syncs++;},stop(){stops++;}};
  const sync=()=>audio.syncBossBeam("charge",.2,{x:1,y:2,z:3});
  audio.quietUntilGesture=true; sync(); assert.equal(syncs,0);
  audio.quietUntilGesture=false; sync(); assert.equal(syncs,1);
  audio.setEffects(0); sync(); assert.equal(syncs,1);
  audio.setEffects(100); audio.setMuted(true); assert.equal(stops,3);
  sync(); assert.equal(syncs,1);
  audio.setMuted(false); audio.ctx.state="suspended"; sync(); assert.equal(syncs,1);
  audio.ctx.state="running"; sync(); assert.equal(syncs,2);
});
