// Integration fixture: skips the reveal and places the player at committed fists; uses real combat inputs.
// Run against a disposable preview/profile. SEVER_URL and SEVER_QA_DIR are optional.
const {createRequire}=require('node:module'),{resolve}=require('node:path'),assert=require('node:assert/strict');
const qaDir=process.env.SEVER_QA_DIR||require('node:os').tmpdir();
let activeBrowser;
const {chromium}=createRequire(resolve(process.cwd(),'package.json'))('playwright');
(async()=>{
 const browser=activeBrowser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.SEVER_URL||'http://127.0.0.1:8112/',{waitUntil:'networkidle',timeout:60000});await page.waitForFunction(()=>window.__sever?.player);
 await page.evaluate(()=>{const g=window.__sever;g.renderer.setAnimationLoop(null);for(let i=0;i<130;i++)g.fixed(1/60,0,0);g.pushHud(true);g.present(0);});
 await page.getByRole('button',{name:/Boss/i}).first().click();
 await page.evaluate(async()=>{const g=window.__sever;g.input=(await import('/src/game/input.ts')).input;window.step=n=>{for(let i=0;i<n;i++){g.fixed(1/60,0,0);if(i%6===0)g.present(1/60);}g.pushHud(true);g.present(0);};
 // Fixture teleports must reset both pose snapshots. Otherwise presentation
 // moves the displayed root back out of pickup range before the HUD click.
 window.place=(x,z,yaw=.4)=>{const p=g.player;p.x=x;p.z=z;p.vx=p.vz=0;p.yaw=yaw;g.camYaw=yaw;p.poseReady=false;g.stashPose(p);};g.mastermind.elapsed=19;g.bossEncounter.enter('rest');g.testInvincible=true;g.player.limbs.torso.hp=10000;});
 const combat=await page.evaluate(()=>{
  const g=window.__sever,e=g.bossEncounter,cycles=[];
  for(let round=0;round<3;round++){
   // Real hand input and damage routing, with fixture placement at a committed fist.
   e.sides=[round%2];e.enter('wind');window.step(1);e.enter('exposed');window.step(1);
   const at=g.mastermind.fistWorlds[round%2];window.place(at.x-Math.sin(.4)*3.4,at.z-Math.cos(.4)*3.4);
   g.input.attackDown=g.input.heavyDown=true;
   for(let i=0;i<270&&e.detached<0;i++)window.step(1);
   g.input.attackDown=g.input.heavyDown=false;
   if(e.detached<0)return{failed:'ordinary attacks did not sever',arms:e.arms,phase:e.phase,player:{x:g.player.x,z:g.player.z},at:at.toArray(),arm:g.player.left};
   window.step(120);window.place(e.drop.x,e.drop.z);g.input.useEdge=true;window.step(1);
   if(!e.carried)return{failed:'pickup',phase:e.phase,position:g.player.rig.root.position,drop:e.drop};
   const health=e.health;let swings=0;
   for(let i=0;i<620&&e.phase!=='defeat';i++){
    if(e.swingTime<0&&e.phase==='armed'&&swings<4){g.input.attackEdge=true;swings++;}
    window.step(1);
   }
   cycles.push({arm:round%2,healthBefore:health,healthAfter:e.health,swings,phase:e.phase});
   if(e.phase!=='defeat'){for(let i=0;i<300&&e.detached>=0;i++)window.step(1);}
  }
  window.step(370);return{cycles,screen:g.screen,health:e.health,eyes:g.mastermind.spotlights.map(l=>l.intensity),crashed:g.crashed};
 });console.log('COMBAT',JSON.stringify(combat));assert.equal(combat.failed,undefined);assert.equal(combat.screen,'victory');assert.equal(combat.health,0);
 await page.screenshot({path:resolve(qaDir,'v06983c-victory.png')});
 const feeding=await page.evaluate(()=>{
  const g=window.__sever;g.startBoss();g.mastermind.elapsed=19;g.player.limbs.torso.hp=10000;const e=g.bossEncounter;e.health=700;e.enter('consumeOpen');e.events.push('reinforce');window.step(1);
  const first=g.enemies[0];g.damageLimb(first,'leftArm',999,g.player,true);window.step(200);
  let maxLive=0,carried=false,deposit=false;const initial=e.health;
  for(let i=0;i<1700&&e.phase!=='rest';i++){window.step(1);maxLive=Math.max(maxLive,g.enemies.filter(x=>x.alive).length);carried ||= g.pickups.some(f=>f.carrier!==undefined);deposit ||= e.health>initial;}
  const claims=g.bossFeeding.claims.size;const end=e.phase;
  g.startBoss();const reset=g.bossEncounter.health===1200&&g.bossEncounter.detached===-1&&g.bossFeeding.claims.size===0&&g.mastermind.upperArms.every(a=>a.parent===g.mastermind.spine);
  g.mastermind.elapsed=19;g.bossEncounter.enter('wind');window.step(10);g.pause();const time=g.bossEncounter.time,pose=g.mastermind.upperArms[0].quaternion.toArray();window.step(60);const paused=g.bossEncounter.time===time&&g.mastermind.upperArms[0].quaternion.toArray().every((v,i)=>v===pose[i]);g.resume();window.step(1);
  g.toTitle();const title=!g.bossMode&&g.mastermind.encounter===null;g.startTest();const test=!g.bossMode;g.startRun();const wave=!g.bossMode;
  return{maxLive,carried,deposit,health:e.health,initial,claims,end,reset,paused,title,test,wave,crashed:g.crashed};
 });console.log('FEEDING',feeding);for(const k of ['carried','deposit','reset','paused','title','test','wave'])assert.equal(feeding[k],true,k);assert.ok(feeding.maxLive<=5);assert.equal(feeding.claims,0);assert.equal(feeding.crashed,false);assert.deepEqual(errors,[]);
 // Exercise the real keyboard sampler and clickable pickup prompt, including
 // an early tap while the actual sever pose is still settling.
 const pickupResults=[];
 for(const gesture of ['hold','tap','button']){
  await page.evaluate(()=>{
   const g=window.__sever;g.input.keys.clear();g.input.sample(1/60);g.startBoss();g.mastermind.elapsed=19;
   const e=g.bossEncounter;e.sides=[0];e.enter('wind');window.step(1);e.enter('exposed');window.step(1);
   const hand=g.mastermind.fistWorlds[0];window.place(hand.x,hand.z);e.hitFist(0,999);g.mastermind.update(0,g.player.rig.root.position);
   window.inputStep=n=>{for(let i=0;i<n;i++){g.input.sample(1/60);g.fixed(1/60,0,0);}g.pushHud(true);g.present(0);};
   g.pushHud(true);g.present(0);
  });
  if(gesture==='button'){
   // HUD pointer interaction is the fallback for touch/embedded browsers.
   // A captured desktop mouse routes all clicks to the canvas; that mode uses E.
   await page.evaluate(()=>document.exitPointerLock());await page.waitForFunction(()=>!document.pointerLockElement);
   await page.getByRole('button',{name:/ARM SETTLING/}).click();
  }
  else{await page.keyboard.down('e');await page.evaluate(()=>window.inputStep(1));if(gesture==='tap')await page.keyboard.up('e');}
  await page.evaluate(()=>window.inputStep(130));
  const carried=await page.evaluate(()=>window.__sever.bossEncounter.carried);assert.ok(carried,gesture);
  if(gesture==='hold'){
   await page.evaluate(()=>window.inputStep(30));assert.ok(await page.evaluate(()=>window.__sever.bossEncounter.carried));
   await page.keyboard.up('e');await page.evaluate(()=>window.inputStep(1));
   await page.keyboard.down('e');await page.evaluate(()=>window.inputStep(1));await page.keyboard.up('e');
   assert.equal(await page.evaluate(()=>window.__sever.bossEncounter.carried),false,'fresh E drops after hold');
  }
  pickupResults.push({gesture,carried});
 }
 console.log('PICKUP',JSON.stringify(pickupResults));assert.deepEqual(errors,[]);
 await browser.close();
})().catch(async e=>{console.error(e);await activeBrowser?.close();process.exitCode=1;});
