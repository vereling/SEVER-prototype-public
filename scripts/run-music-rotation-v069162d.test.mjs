import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const { RUN_ROTATION, RunMusicRotation, pickRunTrack, BOSS_TRACK_FADE_SECONDS, RUN_TRACK_NAMES } = gameModule("runMusicRotation.ts");
const { RUN_MUSIC_FILES } = gameModule("runMusic.ts");
const settle = () => new Promise(resolve => setImmediate(resolve));

function browserAudio() {
  const fetched = [], starts = [], ramps = [], labels = [];
  const ctx = {
    state: "running", currentTime: 1, createBuffer: (_ch,length) => {
      const samples = new Float32Array(length);
      return {length, numberOfChannels:1,sampleRate:1,duration:length,getChannelData:()=>samples};
    },
    decodeAudioData: async () => ({length:4, numberOfChannels:1,sampleRate:1,duration:4,getChannelData:()=>new Float32Array(4)}),
    createGain: () => ({connect(){},disconnect(){},gain:{
      value:1,cancelScheduledValues(){},setValueAtTime(value){this.value=value;},
      linearRampToValueAtTime(value,at){ramps.push([value,at]);},
    }}),
    createBufferSource: () => ({
      connect(){},disconnect(){},start(){starts.push(this);},
      stop(at){if(at===undefined)this.stopped=true;else this.end=at;},
    }),
  };
  const transport = new RunMusicRotation(ctx, {}, () => browserAudio.roll, label => labels.push(label));
  function finish(source) {
    ctx.currentTime = source.end;
    source.stopped = true;
    source.onended?.();
  }
  const fetch = async url => {fetched.push(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)};};
  return {transport, fetched, starts, fetch, ramps, ctx, finish, labels};
}

test("nine tracks retain their source names, all equally available, and Loop 3 is gone", () => {
  assert.equal(RUN_ROTATION.length,9);
  assert.deepEqual(RUN_TRACK_NAMES,["SEVER VGM (Original)", ...[0,1,2,4,5,6,7,8].map(i=>`SEVER LOOP ${i}`)]);
  assert.equal(new Set(RUN_ROTATION.flat()).size,18);
  assert.deepEqual(RUN_ROTATION[0],RUN_MUSIC_FILES);
  for (const pair of RUN_ROTATION) for (const url of pair) {
    const loc=new URL("../public"+url,import.meta.url);
    assert.ok(existsSync(loc),url);
    assert.equal(readFileSync(loc,{encoding:null}).subarray(0,4).toString(),"OggS");
  }
  const audit=JSON.parse(readFileSync(new URL("../docs/verification/sever-v069170d-music.json",import.meta.url),"utf8"));
  for (const track of audit.tracks) for (const file of track.files) {
    const location=new URL("../public/audio/music/rotation/"+file.file,import.meta.url);
    if (track.id==="alt-03") {
      assert.equal(existsSync(location),false,"Loop 3 must not ship");
      assert.ok(!RUN_ROTATION.flat().some(url=>url.endsWith("/"+file.file)));
      continue;
    }
    const buf=readFileSync(location);
    assert.equal(createHash("sha256").update(buf).digest("hex"),file.sha256);
  }
  const normal=JSON.parse(readFileSync(new URL("../public/audio/music/manifest.json",import.meta.url),"utf8"));
  for (const file of normal.files) {
    const buf=readFileSync(new URL("../public/audio/music/"+file.file,import.meta.url));
    assert.equal(createHash("sha256").update(buf).digest("hex"),file.sha256);
  }
  assert.deepEqual(audit.repaired_assets.map(t=>t.id).sort(),["alt-02","alt-03","alt-05","alt-07","normal"]);
  for (const t of audit.repaired_assets) {
    assert.ok(t.intro_asset_unchanged && t.loop_duration_unchanged,t.id);
    assert.equal(t.source_loop_end_frame_exclusive-t.source_intro_frames,t.loop_file.decoded_frames,t.id);
    assert.ok(t.native_preroll_hold_frames>0,t.id);
    assert.ok(t.before_vs_after.lead_in_onset_corr[1]>t.before_vs_after.lead_in_onset_corr[0],t.id);
    assert.deepEqual(t.loop_integrated_lufs_before_and_after,[-14.8,-14.8],t.id);
  }
  const count=RUN_ROTATION.length;
  for (const exclude of [null, ...Array.from({length:count},(_,i)=>i)]) {
    const size=exclude===null?count:count-1;
    const choices=Array.from({length:size},(_,i)=>pickRunTrack(count,exclude,(i+.5)/size));
    assert.equal(new Set(choices).size,size);
    assert.ok(!choices.includes(exclude));
  }
});

test("Mastermind preloads silently, never interrupts the current loop, and shuffles only after the defeat fade", async () => {
  const previousFetch=globalThis.fetch, h=browserAudio();
  globalThis.fetch=h.fetch;
  try {
    await h.transport.preload();
    assert.deepEqual(h.fetched,[...RUN_ROTATION[0]]);
    assert.equal(h.starts.length,0);
    browserAudio.roll=.25;h.transport.start(true);await settle();
    assert.equal(h.transport.active.index,2);
    assert.equal(h.starts.length,1);
    h.transport.prepareAfterBoss();await settle();
    assert.deepEqual(h.fetched.slice(-2),RUN_ROTATION[3]);
    assert.equal(h.starts.length,1);
    assert.equal(h.starts[0].stopped,undefined);
    assert.equal(h.starts[0].end,undefined);
    assert.equal(h.labels.at(-1),"SEVER LOOP 1","preloading cannot change the displayed track");
    h.transport.pause();h.transport.resume();await settle();
    assert.equal(h.transport.active.index,2,"pause/resume keeps the old song during the fight");
    assert.equal(h.starts.length,2);
    const old=h.starts[1];
    h.transport.advanceAfterBoss(true);
    h.transport.advanceAfterBoss(true);
    assert.deepEqual(h.ramps,[[0,1+BOSS_TRACK_FADE_SECONDS]]);
    assert.equal(old.end,1+BOSS_TRACK_FADE_SECONDS);
    assert.equal(h.starts.length,2,"new track waits for the fade to end");
    assert.equal(h.labels.at(-1),"SEVER LOOP 1","the fading track still owns the label");
    h.finish(old);await settle();
    assert.equal(h.starts.length,3);
    assert.equal(h.transport.active.index,3);
    assert.equal(h.labels.at(-1),"SEVER LOOP 2");
    assert.equal(h.starts[2].loop,true);
    assert.equal(h.starts[2].loopStart,4);
    browserAudio.roll=0;h.transport.prepareAfterBoss();await settle();
    h.transport.pause();
    h.transport.advanceAfterBoss(false);await settle();
    assert.equal(h.starts.length,3);
    h.transport.resume();await settle();
    assert.equal(h.starts.length,4);
    assert.equal(h.transport.active.index,0);
    assert.equal(h.labels.at(-1),"SEVER VGM (Original)");
    assert.equal(h.fetched.length,6);
  } finally {h.transport.dispose();globalThis.fetch=previousFetch;}
});

test("pausing a fade or stopping a run cannot start a stale track", async () => {
  const previousFetch=globalThis.fetch, h=browserAudio();
  globalThis.fetch=h.fetch;
  try {
    browserAudio.roll=0;h.transport.start(true);await settle();
    h.transport.prepareAfterBoss();await settle();
    h.transport.advanceAfterBoss(true);
    const stale=h.starts[0].onended;
    h.transport.pause();
    stale();await settle();
    assert.equal(h.starts.length,1);
    h.transport.resume();await settle();
    assert.equal(h.starts.length,2);
    assert.equal(h.transport.active.index,1);
    h.transport.prepareAfterBoss();await settle();
    h.transport.advanceAfterBoss(true);
    const stopped=h.starts[1].onended;
    h.transport.stop();
    stopped();await settle();
    assert.equal(h.starts.length,2);
    assert.equal(h.transport.active,null);
    assert.equal(h.labels.at(-1),null,"stopped music has no label");
  } finally {h.transport.dispose();globalThis.fetch=previousFetch;}
});

test("deferred selection cannot start after a return to title or a stale completion", async () => {
  const old=globalThis.fetch, h=browserAudio(), unblock=[];
  globalThis.fetch=url=>new Promise(resolve=>unblock.push(()=>resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})));
  try {
    browserAudio.roll=.55;h.transport.start(true);await settle();
    assert.equal(unblock.length,2);
    h.transport.stop();
    for (const done of unblock)done();
    await settle();
    assert.equal(h.starts.length,0);
  } finally {h.transport.dispose();globalThis.fetch=old;}
});

test("the run gate only warms the successor; a wave transition does not touch music", () => {
  const plan = gameModule("wavePlan.ts");
  const log=[];
  const Probe=engineMethods(["waveKinds","needsRunBossBefore","nextWave","finishRunBoss"], {
    ...plan,spawnFx(){},
    gameAudio:{
      pauseRunMusic(){log.push("pause");},prepareRunMusicAfterBoss(){log.push("prepare");},
      advanceRunMusicAfterBoss(){log.push("change");},stopBossConsume(){},
    },
  });
  const e=Object.assign(new Probe(),{
    wave:15,runSeed:123,clearedRunBossBefore:0,runBossBefore:null,bossMode:false,
    scene:{add(){}}, enemies:[],pendingWave:null,bossAttack:{reset(){}},bossFeeding:{reset(){}},bossRoutes:new Map(),
    beginBossFight(w){this.runBossBefore=w;this.bossMode=true;},
    spawnWaveUnit(kind){return {rig:{root:{}},kind};},clearEnemies(){this.enemies.length=0;},pushHud(){},
  });
  for(const [last,next] of [[15,16],[30,31],[45,46],[60,61]]) {
    e.wave=last;log.length=0;
    e.nextWave();assert.deepEqual(log,["prepare"]);
    e.finishRunBoss();assert.deepEqual(log,["prepare"]);
    e.nextWave();assert.equal(e.wave,next);
    e.nextWave();assert.equal(e.wave,next+1);
    assert.deepEqual(log,["prepare"]);
  }
});

test("176d versions only the three repaired run tracks and retains exact decoded playback length", () => {
  const audit=JSON.parse(readFileSync(new URL("../docs/verification/sever-v069176d-music.json",import.meta.url),"utf8"));
  const prior=JSON.parse(readFileSync(new URL("../docs/verification/sever-v069170d-music.json",import.meta.url),"utf8"));
  assert.deepEqual(audit.tracks.map(t=>t.track),[2,4,5]);
  for(const t of audit.tracks){
    assert.deepEqual(RUN_ROTATION[RUN_TRACK_NAMES.indexOf(`SEVER LOOP ${t.track}`)],t.files.map(f=>"/audio/music/rotation/"+f.file));
    for(const f of t.files){
      const pcm=readFileSync(new URL("../public/audio/music/rotation/"+f.file,import.meta.url));
      assert.equal(pcm.length,f.bytes);
      assert.equal(createHash("sha256").update(pcm).digest("hex"),f.sha256);
      assert.equal(f.channels,2);assert.equal(f.source_rate,48000);
    }
    const f=t.files.find(f=>f.kind==="loop");
    assert.equal(f.decoded_frames_at_48k,t.end_frame_exclusive-t.start_frame);
    assert.equal(t.before.loop_clipped_samples,0);assert.equal(t.after.loop_clipped_samples,0);
    assert.deepEqual(t.after.first_entry.flags,[]);assert.deepEqual(t.after.repeat.flags,[]);
    assert.ok(t.after.lead_in.windows.approach_1500_650ms.onset_corr>t.before.lead_in.windows.approach_1500_650ms.onset_corr+.20);
    const old=prior.tracks.find(x=>x.id===`alt-0${t.track}`);
    assert.ok(old);
    if(t.track===4)assert.equal(t.files[0].sha256,t.previous_sha256[0]);
  }
  for(const i of [0,1,7,8]){
    const name=`alt-0${i}`;
    assert.deepEqual(RUN_ROTATION[RUN_TRACK_NAMES.indexOf(`SEVER LOOP ${i}`)],["intro","loop"].map(kind=>`/audio/music/rotation/${name}-${kind}.ogg`));
  }
});

test("209d remasters only Loop 6's repeat and keeps its intro and 48-bar sample clock", () => {
  const a=JSON.parse(readFileSync(new URL("../docs/verification/sever-v069209d-loop6.json",import.meta.url),"utf8"));
  const files=a.assets;
  assert.deepEqual(RUN_ROTATION[RUN_TRACK_NAMES.indexOf("SEVER LOOP 6")],files.map(f=>"/audio/music/rotation/"+f.file));
  for(const f of files) {
    const data=readFileSync(new URL("../public/audio/music/rotation/"+f.file,import.meta.url));
    assert.equal(data.length,f.bytes);
    assert.equal(createHash("sha256").update(data).digest("hex"),f.sha256);
    assert.equal(f.source_rate,48000);
    assert.equal(f.channels,2);
  }
  const prior=JSON.parse(readFileSync(new URL("../docs/verification/sever-v069170d-music.json",import.meta.url),"utf8")).tracks.find(t=>t.id==="alt-06");
  assert.equal(files[0].sha256,prior.files[0].sha256);
  assert.equal(files[0].decoded_frames_at_48k,a.loop_start_frame);
  assert.equal(files[1].decoded_frames_at_48k,a.loop_end_frame_exclusive-a.loop_start_frame);
  assert.equal(files[1].decoded_frames_at_48k,prior.files[1].decoded_frames);
  assert.deepEqual(a.before.first_entry,a.after.first_entry);
  assert.equal(a.after.loop_clipped_samples,0);
  assert.deepEqual(a.after.repeat.flags,[]);
  assert.deepEqual(a.mix_window.flags,[]);
  const old=a.before.lead_in, now=a.after.lead_in;
  assert.ok(now.windows.last_500ms.bass_corr>old.windows.last_500ms.bass_corr+.20);
  assert.ok(now.windows.last_500ms.chroma_cosine>.99);
  assert.ok(Math.abs(now.repeat_minus_intro_level_db)<.03);
});
