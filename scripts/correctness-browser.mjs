// Fresh headless browser; owner settings are not touched. Real engine paths, controlled input/time.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const url=new URL(process.argv[2]??'http://127.0.0.1:8104/');
assert.ok(['localhost','127.0.0.1'].includes(url.hostname),'local preview only');
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(url.href,{waitUntil:'networkidle',timeout:90000});
 await page.getByText('Sandbox mode',{exact:true}).waitFor({state:'visible',timeout:90000});
 const results=await page.evaluate(async()=>{
  const g=window.__sever;g.renderer.setAnimationLoop(null);
  const {input}=await import('/src/game/input.ts');
  const out={};
  const origResolve=g.resolveHits,origPiston=g.resolvePistonHit;
  out.hammer=[];
  for(const repress of [false,true]){
   g.startTest();g.clearEnemies();g.giveTitleHammers(g.player);
   const p=g.player,a=p.left;g.camYaw=0;p.yaw=0;
   const events=[];g.resolveHits=function(...args){events.push('hammer');return origResolve.apply(this,args)};
   g.resolvePistonHit=function(...args){events.push('piston');return origPiston.apply(this,args)};
   // Start and wind through the real input-state/attack methods.
   input.heavyDown=true;g.driveArm(p,a,true,true);
   for(let i=0;i<65;i++){g.driveArm(p,a,true,true);g.tickArm(p,a,1/60,true);}
   input.heavyDown=false;g.driveArm(p,a,true,false);
   const launch={kind:a.kind,windup:a.windup};
   input.heavyDown=repress;
   for(let i=0;i<20;i++){g.driveArm(p,a,true,repress);g.tickArm(p,a,1/60,true);}
   out.hammer.push({repress,launch,events,kind:a.kind,piston:a.piston,t:a.t});
  }
  g.resolveHits=origResolve;g.resolvePistonHit=origPiston;input.attackDown=false;input.heavyDown=false;
  out.shield=[];
  const origDamage=g.damageLimb;
  for(const kind of ['delta','epsilon','beta'])for(const distance of [1.5,2.5,3.5]){
   g.startTest();g.clearEnemies();const p=g.player;g.kitBeta(p);p.x=p.z=p.yaw=0;g.camYaw=0;g.syncRoot(p);
   const t=g.spawn(kind,0,distance);t.yaw=Math.PI;g.enemies.push(t);
   if(kind==='delta')g.startDeltaWind(t);
   g.animateUnit(p,1/60,false);g.animateUnit(t,1/60,false);g.stashPose(p);g.stashPose(t);
   const hits=[];let frame=0;
   g.damageLimb=function(target,id,dmg,...rest){if(target===t)hits.push({frame,id,dmg,shove:p.shoveT,knock:t.knockT,armor:g.windArmor(t)});return origDamage.call(this,target,id,dmg,...rest)};
   g.startShieldSweep(p);
   for(frame=0;frame<150 && p.shoveT>0;frame++)g.fixed(1/60,0,0);
   out.shield.push({kind,distance,hits,targetAlive:t.alive,combo:g.combo,frames:frame});
  }
  g.damageLimb=origDamage;
  // A fresh run with a queued shot: releasing the trigger must not start a later one.
  g.startTest();g.clearEnemies();g.kitGamma(g.player);
  const p=g.player,id=p.limbs.leftArm.arm==='laser'?'leftArm':'rightArm',a=id==='leftArm'?p.left:p.right;
  a.cool=.08;g.driveLaserArm(p,a,true);g.driveLaserArm(p,a,false);
  const q0=a.boltQueued;for(let i=0;i<6;i++){g.tickArm(p,a,1/60,true);g.tryArmBolt(p,a,id)}
  out.releasedLaser={queuedAtRelease:q0,liveBolts:g.bolts.filter(b=>b.live).length,kind:a.kind};
  g.startTest();g.clearEnemies();const hot=g.player;
  hot.left.heat=.8;hot.limbs.leftArm.heat=.8;
  const lit=()=>g.lightBank.filter(l=>l.intensity>0).length;
  g.fixed(1/60,0,0);const beforeStop=lit();
  const pose=()=>JSON.stringify(hot.poseBones.map(b=>[...b.position.toArray(),...b.quaternion.toArray(),...b.scale.toArray()]));
  const heldPose=pose();g.pairStop(hot,null,.2);g.fixed(1/60,0,0);const duringStop=lit();out.frozenPoseUnchanged=pose()===heldPose;
  hot.hitStop=0;g.fixed(1/60,0,0);const afterStop=lit();
  out.hitstopLights={beforeStop,duringStop,afterStop};
  g.setAllLights(false);g.fixed(1/60,0,0);out.allLightsOff={bankLights:lit()};
  const gamepadGetter=Object.getOwnPropertyDescriptor(Navigator.prototype,'getGamepads');
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{axes:[0,0,1,0],buttons:[]}]});
  out.gamepad=[];
  for(const fps of [30,60,144]){let total=0;for(let i=0;i<fps;i++)total+=input.sample(1/fps).lookX;out.gamepad.push({fps,oneSecondYawRadians:total*.001066});}
  delete navigator.getGamepads;
  
  // Real full bolt flight against the actual limb transform at the former blind spot.
  const {LASER}=await import('/src/game/tuning.ts');
  const {limbWorldPos}=await import('/src/game/robot.ts');
  const {LIMB_ORDER}=await import('/src/game/types.ts');
  out.boltBoundaries=[];
  const originalResolve=g.resolveLaserHits;
  for(const hz of [30,60,120,144])for(const offset of [.001,.01,.03]) {
    g.startTest();g.clearEnemies();const p=g.player,V=p.rig.root.position.constructor;
    const enemy=g.spawn('epsilon',0,4);g.enemies.push(enemy);
    for(const id of LIMB_ORDER)enemy.limbs[id].attached=id==='torso';
    const torso=new V();limbWorldPos(enemy.rig,'torso',torso);
    const distance=LASER.boltSpeed/hz+offset;
    g.bolts.forEach(b=>b.live=false);
    Object.assign(g.bolts[0],{live:true,x:torso.x,y:torso.y,z:torso.z-distance,dx:0,dy:0,dz:1,left:LASER.range,from:p,col:0x00ff00});
    let hits=0;g.resolveLaserHits=function(trace,from){if(trace.target===enemy)hits++;return originalResolve.call(this,trace,from)};
    for(let n=0;n<40&&g.bolts[0].live;n++)g.tickBolts(1/hz);
    out.boltBoundaries.push({hz,offset,hits});
  }
  g.resolveLaserHits=originalResolve;
  // Actual stepFrame integration: analog turn rates must not be clipped by the mouse-event safety cap.
  const saved={timer:g.timer,fixed:g.fixed,present:g.present,tryLock:g.tryLock};
  out.look=[];
  try {
    g.fixed=()=>{};g.present=()=>{};g.tryLock=()=>{};g.screen='playing';g.camWhipT=0;g.slowMo=0;g.lookScale=1;
    for(const mode of ['pad','touch','mouse'])for(const hz of [15,30,60,144]) {
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>mode==='pad'?[{axes:[0,0,1,.2],buttons:[]}]:[]});
      input.touchLookX=mode==='touch'?1:0;input.touchLookY=mode==='touch'?.2:0;
      g.camYaw=0;g.camPitch=-.1;g.acc=0;
      g.timer={update(){},getDelta:()=>1/hz};
      for(let n=0;n<hz;n++){if(mode==='mouse'){input.mouseDx=40/hz;input.mouseDy=-10/hz}g.stepFrame()}
      out.look.push({mode,hz,yaw:g.camYaw,pitch:g.camPitch});
    }
  } finally {Object.assign(g,saved);delete navigator.getGamepads;input.touchLookX=input.touchLookY=0}
  // Paused off/on, including boss eye projection, keeps fixed pools and emissive art.
  g.startBoss();g.clearEnemies();g.setAllLights(true);g.mastermind.elapsed=19;
  g.mastermind.update(0,g.player.rig.root.position);g.player.left.heat=.8;g.player.limbs.leftArm.heat=.8;g.fixed(1/60,0,0);g.pause();
  const lamps=()=>{const list=[];g.scene.traverseVisible(o=>{if(o.isLight && o.intensity>0)list.push({name:o.name,type:o.type,intensity:o.intensity})});return list};
  const before=lamps(),count=g.lightBank.length,clock=g.mastermind.elapsed;
  const emissiveBefore=g.mastermind.red.emissiveIntensity;
  g.setAllLights(false);const off=lamps();g.draw();
  g.setAllLights(true);const restored=lamps();
  out.pausedLights={before:before.length,off,restored:restored.length,poolCount:g.lightBank.length,poolUnchanged:g.lightBank.length===count && g.lightBank.every(l=>l.visible),clockUnchanged:clock===g.mastermind.elapsed,emissiveUnchanged:emissiveBefore===g.mastermind.red.emissiveIntensity,bossFloor:g.mastermind.pool.uniforms.glow.value};
  g.draw();return out;
 });
 results.errors=errors;writeFileSync('qa.local/correctness-browser.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
 assert.deepEqual(errors,[]);
 for(const h of results.hammer){assert.deepEqual(h.events,['hammer']);assert.equal(h.piston,false)}
 for(const s of results.shield)assert.equal(s.hits.length,1,s.kind+' '+s.distance);
 assert.ok(results.hitstopLights.beforeStop>0);assert.equal(results.hitstopLights.beforeStop,results.hitstopLights.duringStop);assert.equal(results.frozenPoseUnchanged,true);
 assert.equal(results.allLightsOff.bankLights,0);
 for(const b of results.boltBoundaries)assert.equal(b.hits,1,JSON.stringify(b));
 for(const mode of ['pad','touch','mouse']){const rows=results.look.filter(r=>r.mode===mode);for(const r of rows){assert.ok(Math.abs(r.yaw-rows[0].yaw)<1e-8);assert.ok(Math.abs(r.pitch-rows[0].pitch)<1e-8)}}
 const l=results.pausedLights;assert.ok(l.before>0);assert.deepEqual(l.off,[]);assert.equal(l.restored,l.before);assert.equal(l.poolUnchanged,true);assert.equal(l.clockUnchanged,true);assert.equal(l.emissiveUnchanged,true);assert.equal(l.bossFloor,1);

 await page.getByRole('button',{name:/Effects.*DoF/}).click();
 await page.getByText('Heat & impacts',{exact:true}).waitFor({state:'visible'});
 await page.getByText('Mastermind',{exact:true}).waitFor({state:'visible'});
 await page.getByRole('button',{name:/All lamps off/}).click();
 const uiOff=await page.evaluate(()=>{const g=window.__sever;g.draw();const on=[];g.scene.traverseVisible(o=>{if(o.isLight&&o.intensity>0)on.push(o.type)});return on});
 assert.deepEqual(uiOff,[]);
 await page.getByRole('button',{name:/All lamps on/}).click();
 const uiOn=await page.evaluate(()=>{const g=window.__sever;g.camFollowReady=false;g.followCamera(1);g.draw();return g.mastermind.spotlights.every(l=>l.intensity===100)&&g.lightBank.some(l=>l.intensity>0)});
 assert.equal(uiOn,true);
 results.lampMenu={off:uiOff,restored:uiOn};
 await page.getByText('Heat & impacts',{exact:true}).scrollIntoViewIfNeeded();
 await page.screenshot({path:'qa.local/correctness-lamp-menu.png'});
 writeFileSync('qa.local/correctness-browser.json',JSON.stringify(results,null,2));
 console.log('Lamp menu DOM off/on: PASS');
}finally{await browser.close()}
