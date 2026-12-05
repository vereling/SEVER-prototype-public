import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {gameModule} from './game-test-support.mjs';
const {RunMusic,RUN_MUSIC_FILES}=gameModule('runMusic.ts');
const {GameAudio,TITLE_MUSIC_FILES,MUSIC_BUS}=gameModule('audio.ts');
const settled=()=>new Promise(r=>setImmediate(r));
function context(state='running') {
 const ctx={state,currentTime:0,sources:[],
 createBuffer(ch,length,rate){const a=Array.from({length:ch},()=>new Float32Array(length));return {length,sampleRate:rate,numberOfChannels:ch,duration:length/rate,getChannelData:i=>a[i]};},
 async decodeAudioData(b){return ctx.createBuffer(2,new Uint8Array(b)[0]===1?250:720,10);},
 createBufferSource(){const s={connect(n){this.output=n;},disconnect(){this.disconnected=true;},start(t,offset){this.offset=offset;},stop(){this.stopped=true;}};ctx.sources.push(s);return s;}
 }; return ctx;
}
function fixture(t,state='running') {
 const original=globalThis.fetch,urls=[];
 globalThis.fetch=async url=>{urls.push(url);return {ok:true,arrayBuffer:async()=>Uint8Array.of(url.includes('intro')?1:2).buffer};};
 t.after(()=>globalThis.fetch=original);
 const ctx=context(state),output={},title=new RunMusic(ctx,output,TITLE_MUSIC_FILES);
 return {ctx,title,urls,output};
}
test('title uses separate asset pair and a single sample-clock source: 25s intro then72s loop',async t=>{
 const {ctx,title,urls,output}=fixture(t);
 await title.preload();assert.equal(ctx.sources.length,0);
 title.start();await settled();title.resume();await settled();
 assert.deepEqual(urls,[...TITLE_MUSIC_FILES]);assert.equal(ctx.sources.length,1);
 const s=ctx.sources[0];assert.equal(s.output,output);assert.equal(s.loop,true);assert.equal(s.loopStart,25);assert.equal(s.loopEnd,97);assert.equal(s.offset,0);
 assert.deepEqual(RUN_MUSIC_FILES,['/audio/music/normal-intro.ogg','/audio/music/normal-loop.ogg']);
});
test('mute cursor, late decode, return and suspended context do not leak title playback',async t=>{
 const {ctx,title}=fixture(t,'suspended');
 title.start();await settled();assert.equal(ctx.sources.length,0);
 title.stop();ctx.state='running';title.contextReady();assert.equal(ctx.sources.length,0);
 title.start();ctx.currentTime=109;title.pause();title.resume();assert.equal(ctx.sources[1].offset,37);
 title.stop();title.start();assert.equal(ctx.sources[2].offset,0);
 title.dispose();title.contextReady();assert.ok(ctx.sources.every(s=>s.stopped));
});
test('title respects unlock and mute; starting run shuts title off; stale unmute cannot restart title',()=>{
 const a=new GameAudio(),events=[];
 a.titleMusic={stop(){events.push('title-stop')},pause(){events.push('title-pause')},resume(){events.push('title-resume')}};
 a.runMusic={start(on){events.push('run-stop');if(on)events.push('run-resume')},stop(){events.push('run-stop')},pause(){},resume(){events.push('run-resume')}};
 a.startTitleMusic();assert.deepEqual(events,['title-stop']);
 a.unlocked=true;a.startTitleMusic();assert.equal(events.at(-1),'title-resume');
 a.setMuted(true);assert.equal(events.at(-1),'title-pause');a.setMuted(false);assert.equal(events.at(-1),'title-resume');
 a.startRunMusic();assert.equal(a.titleMusicPlaying,false);assert.equal(events.at(-1),'run-resume');
 const count=events.filter(x=>x==='title-resume').length;a.setMuted(true);a.setMuted(false);
 assert.equal(events.filter(x=>x==='title-resume').length,count);
 a.music={gain:{value:0}};a.setMusic(25);assert.equal(a.music.gain.value,MUSIC_BUS*.25);a.setMusic(0);assert.equal(a.music.gain.value,0);
});
test('title asset load failures are bounded and retryable, with no late unwanted source',async t=>{
 const {ctx,title}=fixture(t);const working=globalThis.fetch;
 globalThis.fetch=async()=>({ok:false});title.start();await settled();assert.equal(ctx.sources.length,0);
 globalThis.fetch=working;let release;const wait=new Promise(r=>release=r),decode=ctx.decodeAudioData;
 ctx.decodeAudioData=async b=>{await wait;return decode(b);};
 title.start();title.stop();release();await settled();assert.equal(ctx.sources.length,0);
 title.start();await settled();assert.equal(ctx.sources.length,1);
});
test('engine starts title independently of boot progress and stops it for all exits',()=>{
 const s=fs.readFileSync('src/game/engine.ts','utf8');
 assert.match(s,/gameAudio\.beginTitle\(\);\s*this\.ready = this\.initialize\(/);
 assert.doesNotMatch(s,/if \(ready\) gameAudio\.startTitleMusic/);
 const root=fs.readFileSync('src/routes/__root.tsx','utf8');
 assert.ok(root.indexOf('__html: TITLE_AUDIO_BOOT_SCRIPT') < root.indexOf('id="sever-boot"'));
 for(const name of ['showCrash','openGarage','bootPlay','dispose']) {
  const i=s.search(new RegExp('\\n  (?:private )?'+name+'\\('));
  assert.match(s.slice(i,i+350),/stopTitleMusic/);
 }
 const title=s.slice(s.indexOf('\n  toTitle()'),s.indexOf('\n  dispose()'));
 assert.match(title,/startTitleMusic/);
});
test('packaged title assets match exact verified stereo48k sample lengths and SHA256',()=>{
 const p=JSON.parse(fs.readFileSync('public/audio/music/title-manifest.json'));
 assert.equal(p.method.intro_seconds,25);assert.equal(p.method.loop_duration_seconds,72);
 for(const name of ['sever-title-intro.ogg','sever-title-loop.ogg']){
  const asset=p.assets[name],data=fs.readFileSync('public/audio/music/'+name);
  assert.equal(data.length,asset.bytes);assert.equal(crypto.createHash('sha256').update(data).digest('hex'),asset.sha256);
  assert.equal(asset.decoded.samples_at_or_above_full_scale,0);
 }
 assert.equal(p.assets['sever-title-intro.ogg'].decoded.samples_per_channel,1200000);
 assert.equal(p.assets['sever-title-loop.ogg'].decoded.samples_per_channel,3456000);
 assert.ok(p.assets['sever-title-loop.ogg'].decoded.boundary.jump_to_local_difference_rms_ratio<1);
 assert.ok(p.separate_intro_to_loop_decoded_join.boundary.jump_to_local_difference_rms_ratio<1);
});

test('inline bootstrap starts one early request per file, rejects simulated gestures, and transfers ownership',async()=>{
 const vm=await import('node:vm');const {TITLE_AUDIO_BOOT_SCRIPT}=gameModule('titleAudioBoot.ts');
 const calls=[],handlers=new Map();let resumes=0;
 const window={
  AudioContext:class{state='suspended';async resume(){resumes++;this.state='running';}},
  addEventListener(name,handler){handlers.set(name,handler);},
  removeEventListener(name,handler){if(handlers.get(name)===handler)handlers.delete(name);},
 };
 const env={window,navigator:{userActivation:{isActive:false}},AbortController,setTimeout,clearTimeout,fetch:async url=>{calls.push(url);return {ok:true,arrayBuffer:()=>new ArrayBuffer(4)};}};
 vm.runInNewContext(TITLE_AUDIO_BOOT_SCRIPT,env);
 vm.runInNewContext(TITLE_AUDIO_BOOT_SCRIPT,env);
 assert.deepEqual(calls,[...TITLE_MUSIC_FILES]);
 handlers.get('keydown')({isTrusted:true});assert.equal(resumes,0);
 env.navigator.userActivation.isActive=true;
 handlers.get('click')({isTrusted:false});assert.equal(resumes,0);
 handlers.get('pointerup')({isTrusted:true});assert.equal(resumes,1);
 const boot=window.__severTitleBoot;
 assert.equal(boot.takeContext().state,'running');assert.equal(handlers.size,0);
 assert.equal(boot.takeContext(),null);
 assert.equal((await boot.takeBytes()).length,2);assert.equal(boot.takeBytes(),null);
});

test('failed early bytes fall back to ordinary title fetch without affecting gameplay transport',async t=>{
 const {ctx,urls,output}=fixture(t);
 const early=new RunMusic(ctx,output,TITLE_MUSIC_FILES,Promise.resolve(null));
 early.resume();await settled();
 assert.deepEqual(urls,[...TITLE_MUSIC_FILES]);assert.equal(ctx.sources.length,1);
});
