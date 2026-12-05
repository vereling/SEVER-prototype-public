const {createRequire}=require('node:module'),{resolve}=require('node:path'),{mkdirSync,writeFileSync}=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=createRequire(resolve(process.cwd(),'package.json'))('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const dir=resolve(process.env.SEVER_QA_DIR||'../outputs/v06994c');mkdirSync(dir,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.SEVER_URL||'http://127.0.0.1:8113/',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.__sever?.player);
  await page.evaluate(()=>{
   const g=window.__sever;g.renderer.setAnimationLoop(null);for(let i=0;i<130;i++)g.fixed(1/60,0,0);
   g.startBoss();g.mastermind.elapsed=19;g.testInvincible=true;g.player.limbs.torso.hp=10000;
   const e=g.bossEncounter;e.sides=[0];e.enter('wind');g.fixed(1/60,0,0);e.enter('exposed');g.mastermind.update(0,g.player.rig.root.position);
   e.hitFist(0,999);g.mastermind.update(0,g.player.rig.root.position);e.time=e.duration;g.mastermind.update(0,g.player.rig.root.position);e.enter('pickup');
   g.player.x=e.drop.x;g.player.z=e.drop.z;g.player.yaw=g.camYaw;g.player.poseReady=false;g.syncRoot(g.player);g.stashPose(g.player);
   if(!e.pickup(g.player.rig.root.position,g.mastermind.armPickupPoint(g.player.rig.root.position)))throw Error('fixture pickup failed');
   g.mastermind.carryYaw=g.player.yaw;
   window.batChunks=[];window.batRecorder=new MediaRecorder(g.renderer.domElement.captureStream(60),{mimeType:'video/webm'});
   window.batRecorder.ondataavailable=e=>window.batChunks.push(e.data);window.batRecorder.start();
   window.batReaction={maxChestTurn:0,maxHeadTurn:0,frames:0};
   g.renderer.setAnimationLoop(()=>{g.frame();const e=g.bossEncounter,b=g.mastermind;if(e.impactTime>=0){
    batReaction.frames++;batReaction.maxChestTurn=Math.max(batReaction.maxChestTurn,Math.abs(b.spine.rotation.y));
    batReaction.maxHeadTurn=Math.max(batReaction.maxHeadTurn,Math.abs(b.head.rotation.z));
   }});
  });
  await page.waitForFunction(()=>window.__sever.bossBatCameraWeight>.995);await page.screenshot({path:resolve(dir,'bat-loaded.png')});
  console.log('CAMERA',await page.evaluate(()=>{const g=window.__sever;return {eye:g.camera.position.toArray(),fov:g.camera.fov,weight:g.bossBatCameraWeight,settings:g.cameraSettings};}));
  await page.evaluate(()=>window.__sever.bossEncounter.swing());
  for(let i=0;i<12;i++){await page.waitForTimeout(200);await page.screenshot({path:resolve(dir,`bat-swing-${i}.png`)});}
  await page.evaluate(()=>window.__sever.bossEncounter.dropArm(window.__sever.player.rig.root.position));
  await page.waitForTimeout(2700);await page.screenshot({path:resolve(dir,'bat-camera-return.png')});
  const result=await page.evaluate(()=>{const g=window.__sever;g.renderer.setAnimationLoop(null);return {weight:g.bossBatCameraWeight,fov:g.camera.fov,base:g.cameraSettings.fov,fog:g.scene.fog.density,health:g.bossEncounter.health,crashed:g.crashed};});
  console.log('RETURN',result);assert.equal(result.weight,0);assert.ok(Math.abs(result.fov-result.base)<1);assert.equal(result.fog,.048);assert.equal(result.crashed,false);
  const reaction=await page.evaluate(()=>window.batReaction);console.log('HIT_REACTION',reaction);
  assert.equal(result.health,1095);assert.ok(reaction.frames>5&&reaction.maxChestTurn>.25&&reaction.maxHeadTurn>.20,'real hit did not drive the rendered recoil');
  await page.evaluate(()=>{const g=window.__sever;g.bossBatCameraWeight=1;g.startBoss();if(g.bossBatCameraWeight!==0)throw Error('new run retained the old bat camera');});
  const video=await page.evaluate(()=>new Promise(resolve=>{window.batRecorder.onstop=async()=>resolve(Array.from(new Uint8Array(await new Blob(window.batChunks,{type:'video/webm'}).arrayBuffer())));window.batRecorder.stop();}));
  writeFileSync(resolve(dir,'giant-bat-normal-speed.webm'),Buffer.from(video));assert.deepEqual(errors,[]);console.log('ERRORS',errors);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
