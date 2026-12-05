import test from 'node:test';
import assert from 'node:assert/strict';
import {gameModule} from './game-test-support.mjs';
const {GameAudio}=gameModule('audio.ts');
const {BossConsumeAudio}=gameModule('bossConsumeAudio.ts');
const {BossEncounter}=gameModule('bossEncounter.ts');
const param=()=>({value:0,setTargetAtTime(){}});
const point=()=>({positionX:param(),positionY:param(),positionZ:param()});
function context(){
 const ctx={state:'running',currentTime:0,oscillators:[],starts:[],listener:{...point(),forwardX:param(),forwardY:param(),forwardZ:param(),upX:param(),upY:param(),upZ:param()},
 createPanner:()=>({...point(),connect(){}}),
 createGain:()=>({gain:param(),connect(){}}),
 createOscillator(){const n={frequency:param(),connect(){},start(){n.started=true;}};ctx.oscillators.push(n);return n;},
 createBufferSource(){const n={playbackRate:{value:1},connect(){},disconnect(){},stop(){n.stopped=true;},start(when,offset){ctx.starts.push({when,offset,node:n});}};return n;},
 resume(){ctx.state='running';return Promise.resolve();}};
 return ctx;
}
const p={x:0,y:0,z:0};

test('repeated unlock never starts an always-on title/pause drone',()=>{
 const ctx=context(),audio=new GameAudio();
 audio.ctx=ctx;audio.master=ctx.createGain();audio.music=ctx.createGain();
 for(let i=0;i<12;i++){audio.unlock();audio.setMuted(i%2===0);}
 ctx.state='suspended';audio.unlock();
 assert.equal(ctx.oscillators.length,0);
 assert.equal(ctx.state,'running');
});

test('active-time consume voice resumes without replay after slow motion, remains original-rate and ends at twenty seconds',()=>{
 for(const fps of [24,60,144]){
  const ctx=context(),voice=new BossConsumeAudio(ctx,{}),encounter=new BossEncounter();
  voice.buffer={duration:18.48};encounter.enter('consumeOpen');
  voice.sync(0,false,p,p,p,p);
  // Engine supplies unscaled active time for consume even while combat uses .22.
  for(let i=0;i<fps*2;i++){ctx.currentTime+=1/fps;encounter.advanceConsume(1/fps);voice.sync(encounter.consumeElapsed,false,p,p,p,p);}
  assert.ok(Math.abs(encounter.consumeElapsed-2)<1e-8);
  voice.sync(encounter.consumeElapsed,true,p,p,p,p);
  assert.ok(ctx.starts[0].node.stopped);
  ctx.currentTime+=4; // Paused wall time does not advance the authored cue.
  voice.sync(encounter.consumeElapsed,true,p,p,p,p);
  assert.equal(ctx.starts.length,1);
  voice.sync(encounter.consumeElapsed,false,p,p,p,p);
  assert.equal(ctx.starts.length,2);
  assert.ok(Math.abs(ctx.starts[1].offset-2)<1e-8,'resume seeks to heard active time, not .44s');
  assert.equal(ctx.starts[1].node.playbackRate.value,1);
  for(let i=0;i<fps*18;i++)encounter.advanceConsume(1/fps);
  assert.equal(encounter.phase,'rest');
  voice.stop();assert.ok(ctx.starts[1].node.stopped);
 }
});
