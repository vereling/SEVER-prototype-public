// Disposable browser: real MP3 decode/output, positional tracking and encounter clock.
const {createRequire}=require('node:module'),{resolve}=require('node:path'),assert=require('node:assert/strict');
const {chromium}=createRequire(resolve(process.cwd(),'package.json'))('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:700}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.SEVER_URL||'http://127.0.0.1:8113/',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.__sever?.player);
  await page.evaluate(()=>{const g=window.__sever;g.renderer.setAnimationLoop(null);for(let i=0;i<130;i++)g.fixed(1/60,0,0);g.pushHud(true);g.present(0);});
  await page.getByRole('button',{name:/Boss/i}).first().click();
  const metadata=await page.evaluate(async()=>{
   const url=performance.getEntriesByType('resource').map(e=>e.name).find(s=>/\/src\/game\/audio(?:\.ts)?(?:\?|$)/.test(s));
   const {gameAudio:a}=await import(url);window.qaAudio=a;await a.consumeVoice.preload();await a.ctx.resume();
   const v=a.consumeVoice,b=v.buffer;if(!b)throw Error('No decoded consume sound');
   window.qaStarts=[];const original=a.ctx.createBufferSource.bind(a.ctx);
   a.ctx.createBufferSource=()=>{const source=original(),start=source.start.bind(source);source.start=(...args)=>{if(source.buffer===v.buffer)qaStarts.push(args);start(...args);};return source;};
   window.qaAnalyser=a.ctx.createAnalyser();v.panner.connect(qaAnalyser);const silent=a.ctx.createGain();silent.gain.value=0;qaAnalyser.connect(silent);silent.connect(a.ctx.destination);
   const g=window.__sever;g.mastermind.elapsed=19;g.testInvincible=true;g.bossEncounter.enter('consumeOpen');g.present(0);
   const samples=b.getChannelData(0);let peak=0;for(const x of samples)peak=Math.max(peak,Math.abs(x));
   return{duration:b.duration,channels:b.numberOfChannels,peak,starts:qaStarts.length,offset:qaStarts[0]?.[1]};
  });
  assert.equal(metadata.channels,1);assert.ok(metadata.peak>.01);assert.equal(metadata.starts,1);assert.equal(metadata.offset,0);
  await page.waitForTimeout(350);
  const output=await page.evaluate(()=>{const a=new Float32Array(qaAnalyser.fftSize);qaAnalyser.getFloatTimeDomainData(a);return Math.max(...a.map(Math.abs));});
  assert.ok(output>.00001,'voice graph produced no audio');
  const tracking=await page.evaluate(()=>{
   const g=window.__sever,v=qaAudio.consumeVoice,initial=[v.panner.positionX.value,v.panner.positionY.value,v.panner.positionZ.value];
   for(let i=0;i<240;i++)g.fixed(1/60,0,0);g.present(0);
   const p=v.panner,at=[p.positionX.value,p.positionY.value,p.positionZ.value],head=g.mastermind.head.position.clone();g.mastermind.head.getWorldPosition(head);
   return{initial,at,head:head.toArray(),starts:qaStarts.length,elapsed:g.bossEncounter.consumeElapsed};
  });
  assert.equal(tracking.starts,1);assert.ok(tracking.at.some((x,i)=>Math.abs(x-tracking.initial[i])>.1));
  assert.ok(tracking.at.every((x,i)=>Math.abs(x-tracking.head[i])<.0001));
  const lifecycle=await page.evaluate(async()=>{
   const g=window.__sever,v=qaAudio.consumeVoice;g.pause();const stopped=v.source===null,time=g.bossEncounter.consumeElapsed;
   for(let i=0;i<60;i++)g.fixed(1/60,0,0);g.present(0);const frozen=g.bossEncounter.consumeElapsed===time;
   g.resume();g.present(0);const resumeOffset=qaStarts.at(-1)?.[1],resumeCount=qaStarts.length;
   qaAudio.setMuted(true);await new Promise(r=>setTimeout(r,180));const muted=qaAudio.master.gain.value<.02;qaAudio.setMuted(false);
   for(let i=0;i<960;i++)g.fixed(1/60,0,0);g.present(0);const end=g.bossEncounter.phase,ended=v.source===null;
   g.startBoss();g.mastermind.elapsed=19;g.bossEncounter.enter('consumeOpen');g.present(0);const restarted=v.source!==null;
   g.toTitle();return{stopped,frozen,time,resumeOffset,resumeCount,muted,end,ended,restarted,titleStopped:v.source===null,crashed:g.crashed};
  });
  assert.ok(lifecycle.stopped&&lifecycle.frozen&&lifecycle.muted&&lifecycle.ended&&lifecycle.restarted&&lifecycle.titleStopped);
  assert.equal(lifecycle.resumeCount,2);assert.ok(Math.abs(lifecycle.resumeOffset-lifecycle.time)<1e-7);
  assert.equal(lifecycle.end,'rest');assert.equal(lifecycle.crashed,false);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({metadata,output,tracking,lifecycle,errors},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
