import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule,engineMethods} from './game-test-support.mjs';
const {BossEncounter,BOSS_CONSUME_TIMING:C}=gameModule('bossEncounter.ts');
const {BossConsumeAudio}=gameModule('bossConsumeAudio.ts');

test('consume including opening and closing is twenty seconds with or without food at varied rates',()=>{
 assert.ok(Math.abs(C.open+C.feed+C.close-20)<1e-9);
 for(const fps of [24,30,60,144])for(const food of [0,5]){
  const e=new BossEncounter();e.enter('consumeOpen');let end=0;
  for(let n=1;n<=Math.ceil(21*fps);n++){
   const t=e.consumeElapsed;e.tick(0,new T.Vector3(),new T.Vector3(0,0,1),19,food,food);assert.equal(e.consumeElapsed,t);
   e.tick(1/fps,new T.Vector3(),new T.Vector3(0,0,1),19,food,food);
   if(e.phase==='rest'){end=n/fps;break;}
   assert.ok(Math.abs(e.consumeElapsed-n/fps)<1e-7);
  }
  assert.ok(end>=20-1e-7&&end-20<=1/fps+1e-7,end);
 }
});

function fakeContext(){
 const point=()=>({positionX:{value:0},positionY:{value:0},positionZ:{value:0}});
 const buffer=(channels=1,length=100,rate=10)=>{const data=Array.from({length:channels},()=>new Float32Array(length).fill(.25));return{length,sampleRate:rate,numberOfChannels:channels,duration:length/rate,getChannelData:i=>data[i]};};
 const ctx={state:'running',starts:[],nodes:[],listener:{...point(),forwardX:{},forwardY:{},forwardZ:{},upX:{},upY:{},upZ:{}},
  createPanner:()=>ctx.panner={...point(),connect(){}},
  createBuffer:buffer,decodeAudioData:async()=>buffer(2,100,10),
  createBufferSource(){const n={buffer:null,stopped:false,connect(){},disconnect(){},start(when,offset){ctx.starts.push({when,offset,node:n});},stop(){n.stopped=true;}};ctx.nodes.push(n);return n;}
 };return ctx;
}
const head={x:12,y:20,z:30},eye={x:1,y:2,z:3},forward={x:0,y:0,z:-1},up={x:0,y:1,z:0};
async function loaded(t){
 t.mock.method(globalThis,'fetch',async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}));
 const ctx=fakeContext(),voice=new BossConsumeAudio(ctx,{});await voice.preload();return{ctx,voice};
}
test('one head-local mono voice follows source/listener and resumes at the phase offset without looping',async t=>{
 const {ctx,voice}=await loaded(t);
 voice.sync(0,false,head,eye,forward,up);voice.sync(.2,false,{x:13,y:21,z:32},eye,forward,up);
 assert.equal(ctx.starts.length,1);assert.equal(ctx.starts[0].node.buffer.numberOfChannels,1);
 assert.equal(ctx.panner.positionX.value,13);assert.equal(ctx.panner.positionY.value,21);
 assert.equal(ctx.listener.positionX.value,1);assert.equal(ctx.listener.forwardZ.value,-1);
 voice.sync(2,true,head,eye,forward,up);assert.ok(ctx.nodes[0].stopped);
 voice.sync(2,false,head,eye,forward,up);assert.equal(ctx.starts.length,2);assert.equal(ctx.starts[1].offset,2);
 ctx.nodes[1].onended();voice.sync(3,false,head,eye,forward,up);assert.equal(ctx.starts.length,2);
 voice.stop();voice.sync(0,false,head,eye,forward,up);assert.equal(ctx.starts.length,3);
 voice.stop();assert.ok(ctx.nodes[2].stopped);
});
test('late decoding never resurrects an exited cue and catches up only on an active sync',async t=>{
 let complete;t.mock.method(globalThis,'fetch',()=>new Promise(r=>{complete=r;}));
 const ctx=fakeContext(),voice=new BossConsumeAudio(ctx,{}),load=voice.preload();
 voice.sync(0,false,head,eye,forward,up);voice.stop();
 complete({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});await load;assert.equal(ctx.starts.length,0);
 voice.sync(3,false,head,eye,forward,up);assert.equal(ctx.starts[0].offset,3);
 voice.stop();voice.sync(12,false,head,eye,forward,up);assert.equal(ctx.starts.length,1);
});
test('Firefox legacy listener and panner setters preserve head-following consume playback',async t=>{
 const {ctx,voice}=await loaded(t);
 for(const target of [ctx.listener,ctx.panner]){
  for(const key of ['positionX','positionY','positionZ','forwardX','forwardY','forwardZ','upX','upY','upZ'])delete target[key];
  target.setPosition=(...p)=>target.lastPosition=p;
 }
 ctx.listener.setOrientation=(...v)=>ctx.listener.lastOrientation=v;
 voice.sync(0,false,head,eye,forward,up);
 assert.deepEqual(ctx.panner.lastPosition,[12,20,30]);assert.deepEqual(ctx.listener.lastPosition,[1,2,3]);
 assert.deepEqual(ctx.listener.lastOrientation,[0,0,-1,0,1,0]);assert.equal(ctx.starts.length,1);
 voice.sync(1,false,{x:13,y:21,z:31},eye,forward,up);assert.deepEqual(ctx.panner.lastPosition,[13,21,31]);
 voice.stop();assert.ok(ctx.nodes[0].stopped);
});
test('engine audio uses the rendered head and camera; death and other modes cancel it',()=>{
 let args,stops=0;
 const E=engineMethods(['syncBossConsumeAudio'],{gameAudio:{syncBossConsume(...a){args=a;},stopBossConsume(){stops++;}}});
 const camera=new T.PerspectiveCamera();camera.position.set(3,4,5);camera.lookAt(12,20,30);
 const headMesh=new T.Group();headMesh.position.set(12,20,30);
 const e=new BossEncounter();e.enter('consumeOpen');
 const g=Object.assign(new E(),{bossMode:true,bossEncounter:e,screen:'playing',player:{alive:true},mastermind:{head:headMesh},camera,bossVoicePosition:new T.Vector3(),bossListenerForward:new T.Vector3(),bossListenerUp:new T.Vector3()});
 g.syncBossConsumeAudio();assert.deepEqual(args[2].toArray(),[12,20,30]);assert.equal(args[0],0);
 headMesh.position.y=9;g.screen='paused';g.syncBossConsumeAudio();assert.equal(args[1],true);assert.equal(args[2].y,9);
 g.player.alive=false;g.syncBossConsumeAudio();assert.equal(stops,1);
});
