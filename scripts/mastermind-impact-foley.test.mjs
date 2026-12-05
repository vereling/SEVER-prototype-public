import test from "node:test";
import assert from "node:assert/strict";
import { gameModule } from "./game-test-support.mjs";

const { GameAudio, SFX_BUS, bossSlamMix, roomMix } = gameModule("audio.ts");
const { SpatialAudioPool, SPATIAL_AUDIO_CAPACITY } = gameModule("spatialAudio.ts");
const { renderBossImpact, BOSS_IMPACT_RATE } = gameModule("bossImpactAudio.ts");
const measure = (data,a,b) => {
  let energy=0,peak=0,brightness=0;
  const start=Math.round(a*BOSS_IMPACT_RATE), end=Math.min(data.length,Math.round(b*BOSS_IMPACT_RATE));
  for(let i=start;i<end;i++){
    const v=data[i];
    energy+=v*v; peak=Math.max(peak,Math.abs(v));
    if(i)brightness+=(v-data[i-1])**2;
  }
  return {rms:Math.sqrt(energy/(end-start)),peak,brightness:Math.sqrt(brightness/energy)};
};

test("authored impact signals are strong, differentiated and end at zero without clipping",()=>{
  const slam=renderBossImpact("slam"), ignition=renderBossImpact("ignition");
  assert.equal(slam.length/BOSS_IMPACT_RATE,.74);
  assert.equal(ignition.length/BOSS_IMPACT_RATE,.41);
  for(const sound of [slam,ignition]){
    assert.ok(Math.abs(sound[0])===0 && Math.abs(sound.at(-1))===0);
    assert.ok(measure(sound,0,.07).rms>.30);
    assert.ok(measure(sound,0,1).peak*SFX_BUS<.8);
    assert.ok(measure(sound,sound.length/BOSS_IMPACT_RATE-.05,1).peak<.023);
  }
  assert.ok(measure(ignition,0,.07).brightness>measure(slam,0,.07).brightness*1.3);
  assert.ok(measure(slam,.10,.28).rms>measure(ignition,.10,.28).rms*2.9);
});

test("boss impact player owns one movable-world lease per event, drains cleanly on mute and retains old break fallback",()=>{
  const a=new GameAudio(), sources=[], leases=[];
  a.ctx={state:"running",createBufferSource(){
    const src={connect(n){this.destination=n},disconnect(){this.disconnected=true},start(){this.started=true},stop(){this.onended?.();}};
    sources.push(src);return src;
  }};
  a.spatialPool={acquire(at,mix){
    const lease={input:{},refs:1,retain(){this.refs++;return ()=>this.refs--;},release(){this.refs--;}};
    leases.push({at,lease,mix});return lease;
  }};
  a.bossImpacts={slam:{kind:"slam"},ignition:{kind:"ignition"}};
  a.at(11,.02,-4).bossSlam();
  assert.equal(leases[0].at.y,.02);
  assert.equal(leases[0].mix.pressure,true);
  assert.equal(sources[0].buffer.kind,"slam");
  assert.equal(sources[0].destination,leases[0].lease.input);
  assert.equal(leases[0].lease.refs,1);
  sources[0].onended();
  assert.equal(leases[0].lease.refs,0);
  a.at(2,9,-4).bossDischarge();
  assert.equal(leases[1].at.y,9);
  assert.equal(leases[1].mix.pressure,undefined);
  assert.equal(sources[1].buffer.kind,"ignition");
  a.setMuted(true);
  assert.equal(leases[1].lease.refs,0);
  a.at(4,1,2).bossDischarge();
  assert.equal(sources.length,2);
  assert.ok(sources.every(src=>src.disconnected));
  a.setMuted(false);
  let originalBreak=0;
  a.bossBreakFallback=()=>originalBreak++;
  a.at(5,3,1).limbBreak("bossDischarge");
  assert.equal(originalBreak,1);
  assert.equal(sources.length,2);
});

test("slam has one reserved position-aware pressure route with local peak control; normal cues stay HRTF",()=>{
  const panners=[],shapers=[];
  const param=()=>({value:0});
  const node=()=>({connect(){},disconnect(){}});
  const ctx={
    createGain:()=>({...node(),gain:param()}),
    createBiquadFilter:()=>({...node(),frequency:param()}),
    createPanner(){
      const p={...node(),positionX:param(),positionY:param(),positionZ:param()};panners.push(p);return p;
    },
    createWaveShaper(){const s=node();shapers.push(s);return s;},
  };
  const pool=new SpatialAudioPool(ctx,node(),node()), at={x:18,y:.035,z:3};
  const common=Array.from({length:SPATIAL_AUDIO_CAPACITY},()=>pool.acquire(at,roomMix(18)));
  assert.ok(common.every(Boolean));
  const pressure=pool.acquire(at,bossSlamMix(18));
  assert.ok(pressure,"even a full normal effects pool cannot exclude the slam");
  assert.equal(pool.acquire(at,bossSlamMix(18)),null,"never stacks pressure wave tails");
  assert.ok(panners.slice(0,-1).every(p=>p.panningModel==="HRTF" && p.rolloffFactor===.25));
  assert.match(panners.at(-1).panningModel,/^equalpower$/);
  assert.equal(panners.at(-1).rolloffFactor,.035);
  assert.ok(shapers[0].curve.at(-1)<.92 && shapers[0].curve.at(-1)>.88);
  assert.equal(panners.at(-1).positionX.value,18);
  pressure.release();
  const reused=pool.acquire({x:2,y:.035,z:3},bossSlamMix(2));
  assert.equal(reused.input,pressure.input); assert.equal(panners.at(-1).positionX.value,2);
  reused.release(); for(const lease of common) lease.release();
});
