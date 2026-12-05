import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {gameModule} from './game-test-support.mjs';
const {LimbBreakAudio,LIMB_BREAK_FILES,LIMB_BREAK_MAX_VOICES}=gameModule('limbBreakAudio.ts');
const {GameAudio}=gameModule('audio.ts');
function ctx(){const c={state:'running',sources:[],createGain(){return {gain:{value:1},connect(n){this.output=n},disconnect(){this.dead=true}}},createBufferSource(){const s={playbackRate:{value:1},connect(n){this.output=n},disconnect(){this.dead=true},start(){this.started=true},stop(){this.stopped=true;this.onended?.()}};c.sources.push(s);return s},async decodeAudioData(bytes){return {id:new Uint8Array(bytes)[0]}}};return c}
function mock(t,fail=()=>false){const old=globalThis.fetch,calls=[];globalThis.fetch=async url=>{calls.push(url);return {ok:!fail(url),arrayBuffer:async()=>Uint8Array.of(Number(url.match(/(\d+)\.mp3/)[1])).buffer}};t.after(()=>globalThis.fetch=old);return calls}
test('all11original files have exact manifest hashes and MPEG frame headers',()=>{
 const m=JSON.parse(fs.readFileSync('public/audio/limb-breaks/manifest.json'));assert.equal(m.files.length,11);assert.equal(LIMB_BREAK_FILES.length,11);
 for(const f of m.files){const b=fs.readFileSync('public/audio/limb-breaks/'+f.file);assert.equal(b.length,f.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),f.sha256);assert.equal(b[0],255);assert.equal(b[1]&224,224)}
});
test('preload once, silent, random boundaries and no immediate repeat, native pitch',async t=>{
 const calls=mock(t),c=ctx(),a=new LimbBreakAudio(c,{}),r=Math.random;t.after(()=>Math.random=r);
 assert.equal(a.play(),false);const p=a.preload();assert.equal(a.preload(),p);assert.equal(await p,true);assert.equal(c.sources.length,0);assert.equal(calls.length,11);
 Math.random=()=>0;a.play();a.play();Math.random=()=>.999999;a.play();
 assert.deepEqual(c.sources.map(s=>s.buffer.id),[1,2,11]);assert.ok(c.sources.every(s=>s.playbackRate.value===1&&s.output.gain.value===.7));
});
test('partial HTTP/decode failure keeps good clips, all failure falls back',async t=>{
 mock(t,u=>u.endsWith('-1.mp3'));const c=ctx();c.decodeAudioData=async b=>{const id=new Uint8Array(b)[0];if(id===2)throw Error();return {id}};
 const a=new LimbBreakAudio(c,{});assert.equal(await a.preload(),false);assert.equal(a.buffers.length,9);a.play();assert.ok(c.sources[0].buffer.id>=3);
 const b=new LimbBreakAudio(c,{});globalThis.fetch=async()=>({ok:false});await b.preload();assert.equal(b.play(),false);
});
test('aborted late decode cannot repopulate pool or replay an earlier cue',async t=>{
 mock(t);let done;const wait=new Promise(r=>done=r),c=ctx(),abort=new AbortController();c.decodeAudioData=async()=>{await wait;return {id:1}};const a=new LimbBreakAudio(c,{});const p=a.preload(abort.signal);await new Promise(r=>setImmediate(r));assert.equal(a.play(),false);abort.abort();done();assert.equal(await p,false);assert.equal(a.play(),false);assert.equal(c.sources.length,0);
});
test('voice cap, exact-once leases, stopAll and mute-cleanup contract',async t=>{
 mock(t);const c=ctx(),a=new LimbBreakAudio(c,{});await a.preload();let released=0;
 for(let i=0;i<12;i++)a.play({},()=>released++);assert.equal(LIMB_BREAK_MAX_VOICES,8);assert.equal(a.active.size,8);assert.equal(released,4);a.stopAll();a.stopAll();assert.equal(released,12);assert.ok(c.sources.every(s=>s.dead&&s.output.dead));assert.equal(a.play(),true);
});
test('suspended and failed start release ownership correctly without delayed playback',async t=>{
 mock(t);const c=ctx(),a=new LimbBreakAudio(c,{});await a.preload();let released=0;c.state='suspended';assert.equal(a.play(null,()=>released++),true);assert.equal(released,1);assert.equal(c.sources.length,0);c.state='running';const make=c.createBufferSource;c.createBufferSource=()=>{const s=make();s.start=()=>{throw Error()};return s};assert.equal(a.play(null,()=>released++),false);assert.equal(released,1,'caller retains ownership on false');assert.equal(a.active.size,0);assert.ok(c.sources[0].dead&&c.sources[0].output.dead);
});
test('GameAudio holds spatial lease until sample completion; fallback uses same current point',()=>{
 const a=new GameAudio();let retained=0,released=0,closed=0;const input={};a.open=()=>true;a.close=()=>closed++;a.held=input;a.lease={retain(){retained++;return()=>released++}};
 let end;a.limbBreakAudio={play(into,done){assert.equal(into,input);end=done;return true}};a.limbBreak('glass');assert.equal(retained,1);assert.equal(released,0);assert.equal(closed,1);end();assert.equal(released,1);
 a.limbBreakAudio={play(){return false}};let fallback=0;a.glass=()=>{fallback++;assert.equal(a.held,input)};a.limbBreak('glass');assert.equal(released,2);assert.equal(fallback,1);assert.equal(closed,2);
});
test('cleanup includes samples and startup/paused gate does not consume a future cue',()=>{
 const a=new GameAudio();let stops=0,plays=0;a.limbBreakAudio={stopAll(){stops++},play(){plays++;return true}};a.stopWeaponHits();assert.equal(stops,1);a.limbBreak();assert.equal(plays,0);a.setMuted(true);assert.equal(stops,2);
});
test('damage, eject, shed and swap crack at the socket; the husk blast stays an explosion',()=>{
 const s=fs.readFileSync('src/game/engine.ts','utf8');
 // 137g also sheds Alpha's redundant shield through the socket cue.
 assert.equal((s.match(/this\.noteSnap\(/g)||[]).length,9);
 assert.match(s,/snd\(e\.drop\.x,e\.drop\.y,e\.drop\.z\)\.limbBreak\("bossDischarge"\)/);
 assert.equal(s.includes('snd(hx, 1.1, hz).glass()'), false);
 assert.match(s,/this\.snd\(h\.x, 0\.9, h\.z\)\.ejectBoom\(\)/);
 assert.match(s,/private noteSnap/);
});
