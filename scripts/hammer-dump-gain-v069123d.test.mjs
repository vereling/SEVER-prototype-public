import test from 'node:test';
import assert from 'node:assert/strict';
import {gameModule,engineMethods} from './game-test-support.mjs';
const {HitAudio}=gameModule('hitAudio.ts');
const {GameAudio}=gameModule('audio.ts');
const near=(actual,wanted)=>assert.ok(Math.abs(actual-wanted)<1e-12,`${actual} != ${wanted}`);

test('only the complete hammer dump cue scales both layers to 64%, once per strike',()=>{
 const calls=[],placed={weaponHit:(kind,gain)=>calls.push({kind,gain})};
 const Probe=engineMethods(['meleeHitCue'],{gameAudio:{at:()=>placed,weaponHit:placed.weaponHit}}),p=new Probe();
 for(const [verb,dump,wanted]of [['hammer',true,[['hammer',.64],['jabber',.64]]],['hammer',false,[['jabber',1]]],['punch',false,[['jabber',1]]],['kick',true,[['jabber',1]]]]){
  calls.length=0;const cue=p.meleeHitCue(verb,dump,{x:1,y:2,z:3});cue();cue();
  assert.deepEqual(calls,wanted.map(([kind,gain])=>({kind,gain})));
 }
 calls.length=0;assert.equal(p.meleeHitCue('sword',true),undefined);assert.equal(calls.length,0);
});

test('decoded dump layers have gains1.12/.56 without altering other samples or pitch',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
 try{
  const sources=[],ctx={state:'running',decodeAudioData:async()=>({}),createGain:()=>({gain:{value:1},connect(){},disconnect(){}}),createBufferSource(){const s={playbackRate:{value:1},connect(out){this.out=out;},start(){},stop(){},disconnect(){}};sources.push(s);return s;}};
  const a=new HitAudio(ctx,{});await a.preload();
  a.play('hammer',undefined,undefined,.64);a.play('jabber',undefined,undefined,.64);a.play('hammer');a.play('jabber');
  [1.4 * .64, .7 * .64, 1.4, .7].forEach((gain,i)=>near(sources[i].out.gain.value,gain));
  assert.ok(sources.every(s=>s.playbackRate.value===1));
 }finally{globalThis.fetch=old;}
});

test('dump gain is forwarded to samples and scales only fallback envelope amplitudes',()=>{
 const a=new GameAudio(),bursts=[],tones=[],sampleGains=[];
 a.ctx={state:'running'};a.burst=(...args)=>bursts.push(args);a.tone=(...args)=>tones.push(args);
 a.hitAudio={play:(kind,into,done,gain)=>{sampleGains.push([kind,gain]);return false;}};
 a.weaponHit('hammer',.64);a.weaponHit('jabber',.64);a.heavy();a.hit();
 assert.deepEqual(sampleGains,[['hammer',.64],['jabber',.64]]);
 [.55 * .64, .45 * .64, .55, .45].forEach((gain,i)=>near(bursts[i][3],gain));
 [.4 * .64, .28 * .64, .4, .28].forEach((gain,i)=>near(tones[i][2],gain));
 assert.deepEqual(bursts[0].filter((_,i)=>i!==3),bursts[2].filter((_,i)=>i!==3));
 assert.deepEqual(tones[0].filter((_,i)=>i!==2),tones[2].filter((_,i)=>i!==2));
 assert.deepEqual(bursts[1].filter((_,i)=>i!==3),bursts[3].filter((_,i)=>i!==3));
 assert.deepEqual(tones[1].filter((_,i)=>i!==2),tones[3].filter((_,i)=>i!==2));
 const count=bursts.length;a.hitAudio.play=()=>true;a.weaponHit('hammer',.64);assert.equal(bursts.length,count);
});
