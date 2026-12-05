import test from 'node:test';
import assert from 'node:assert/strict';
import {gameModule} from './game-test-support.mjs';

const {HitAudio,HIT_AUDIO_FILES,HIT_AUDIO_MAX_VOICES}=gameModule('hitAudio.ts');
function context() {
  const ctx={state:'running',sources:[],decodeAudioData:async data=>({id:new Uint8Array(data)[0]}),
    createGain(){return {gain:{value:1},connect(output){this.output=output;},disconnect(){this.disconnected=true;}};},
    createBufferSource(){const node={buffer:null,playbackRate:{value:1},onended:null,
      connect(output){this.output=output;},disconnect(){this.disconnected=true;},
      start(){this.started=true;},stop(){this.stopped=true;this.onended?.();}};
      ctx.sources.push(node);return node;}};
  return ctx;
}
function fakeFetch(fail=()=>false) {
  const calls=[];
  return {calls,fetch:async url=>{
    calls.push(url);const id=calls.length;
    if(fail(url)) return {ok:false};
    return {ok:true,arrayBuffer:async()=>Uint8Array.of(id).buffer};
  }};
}

test('eleven separate WAVs load once, with no queued hit replay',async()=>{
  const mock=fakeFetch(),old=globalThis.fetch;globalThis.fetch=mock.fetch;
  try {
    const ctx=context(),audio=new HitAudio(ctx,{});
    assert.equal(audio.play('hammer'),false);
    const loading=audio.preload();assert.equal(audio.preload(),loading);
    await loading;
    assert.equal(mock.calls.length,11);
    assert.deepEqual(mock.calls,[...HIT_AUDIO_FILES.jabber,...HIT_AUDIO_FILES.hammer]);
    assert.equal(ctx.sources.length,0);
    await audio.preload();assert.equal(mock.calls.length,11);
  } finally {globalThis.fetch=old;}
});

test('random selection covers pool boundaries without pitch alteration or cross-pool leakage',async()=>{
  const mock=fakeFetch(),old=globalThis.fetch,random=Math.random;globalThis.fetch=mock.fetch;
  try {
    const ctx=context(),output={},audio=new HitAudio(ctx,output);await audio.preload();
    Math.random=()=>0;assert.equal(audio.play('jabber'),true);
    Math.random=()=>.999999;audio.play('jabber');audio.play('hammer');
    Math.random=()=>0;audio.play('hammer');
    assert.deepEqual(ctx.sources.map(n=>n.buffer.id),[1,8,11,9]);
    assert.equal(HIT_AUDIO_MAX_VOICES,8);
    assert.deepEqual(ctx.sources.map(n=>n.output.gain.value),[0.7,0.7,1.4,1.4]);
    assert.ok(ctx.sources.every(n=>n.playbackRate.value===1&&n.output.output===output&&n.started));
  } finally {globalThis.fetch=old;Math.random=random;}
});

test('individual HTTP/decode failures preserve available pool; missing pool falls back',async()=>{
  const mock=fakeFetch(url=>url.includes('hammer')||url.endsWith('jabber-1.wav'));
  const old=globalThis.fetch,random=Math.random;globalThis.fetch=mock.fetch;
  try {
    const ctx=context();ctx.decodeAudioData=async data=>{
      const id=new Uint8Array(data)[0];if(id===3)throw Error('decode failed');return {id};
    };
    const audio=new HitAudio(ctx,{});await audio.preload();
    assert.equal(audio.play('hammer'),false);
    Math.random=()=>0;assert.equal(audio.play('jabber'),true);assert.equal(ctx.sources[0].buffer.id,2);
    Math.random=()=>.9999;audio.play('jabber');assert.equal(ctx.sources[1].buffer.id,8);
  } finally {globalThis.fetch=old;Math.random=random;}
});

test('voice limit stops oldest; ended/stopAll clean up without discarding decoded buffers',async()=>{
  const mock=fakeFetch(),old=globalThis.fetch;globalThis.fetch=mock.fetch;
  try {
    const ctx=context(),audio=new HitAudio(ctx,{});await audio.preload();
    for(let i=0;i<HIT_AUDIO_MAX_VOICES+2;i++)assert.equal(audio.play('hammer'),true);
    assert.ok(ctx.sources[0].stopped&&ctx.sources[1].stopped);
    assert.equal(ctx.sources.filter(n=>!n.stopped).length,HIT_AUDIO_MAX_VOICES);
    ctx.sources[2].onended();assert.equal(ctx.sources[2].disconnected,true);
    audio.stopAll();audio.stopAll();
    assert.ok(ctx.sources.every(n=>n.disconnected));
    assert.equal(audio.play('jabber'),true);assert.equal(mock.calls.length,11);
  } finally {globalThis.fetch=old;}
});

test('suspended context consumes contact without deferred playback; start failure falls back cleanly',async()=>{
  const mock=fakeFetch(),old=globalThis.fetch;globalThis.fetch=mock.fetch;
  try {
    const ctx=context(),audio=new HitAudio(ctx,{});await audio.preload();
    ctx.state='suspended';assert.equal(audio.play('hammer'),true);assert.equal(ctx.sources.length,0);
    ctx.state='running';assert.equal(ctx.sources.length,0);
    const create=ctx.createBufferSource.bind(ctx);ctx.createBufferSource=()=>{
      const n=create();n.start=()=>{throw Error('audio unavailable');};return n;
    };
    assert.equal(audio.play('hammer'),false);assert.ok(ctx.sources[0].disconnected);
  } finally {globalThis.fetch=old;}
});
