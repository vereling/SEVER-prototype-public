// Disposable browser evidence for .93c: real WebGL compositing and posed/moving boss.
const {createRequire}=require('node:module'),{resolve}=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=createRequire(resolve(process.cwd(),'package.json'))('playwright');
(async()=>{
 const dir=resolve(process.env.SEVER_QA_DIR||'../outputs/v06993c');fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.SEVER_URL||'http://127.0.0.1:8113/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__sever?.player);
 await page.evaluate(()=>{const g=window.__sever;g.renderer.setAnimationLoop(null);for(let i=0;i<130;i++)g.fixed(1/60,0,0);g.startBoss();g.testInvincible=true;g.mastermind.elapsed=19;});
 const pixels=await page.evaluate(async()=>{
  const T=await import('/node_modules/.vite/deps/three.js'),{ArenaLayerPass,BossLayerPass}=await import('/src/game/bossLayerPass.ts');
  const r=new T.WebGLRenderer(),s=new T.Scene(),c=new T.OrthographicCamera(-1,1,1,-1,.1,20),root=new T.Group();c.position.z=5;s.background=new T.Color(0);s.add(root);
  const geometry=new T.PlaneGeometry(2,2),materials=[];
  const plane=(color,z,alpha=1)=>{const m=new T.MeshBasicMaterial({color,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,blending:alpha<1?T.AdditiveBlending:T.NormalBlending});materials.push(m);const p=new T.Mesh(geometry,m);p.position.z=z;return p;};
  const bossMesh=plane(0x000000,0);bossMesh.layers.set(1);root.add(bossMesh);
  const front=plane(0x0000ff,1,.5),back=plane(0x00ff00,-1,.5),actor=plane(0xff0000,2);actor.scale.set(.20,.20,1);actor.position.x=-.6;
  front.userData.arenaMist=back.userData.arenaMist=true;s.add(front,back,actor);
  const target=new T.WebGLRenderTarget(32,32),boss=new BossLayerPass(s,c),arena=new ArenaLayerPass(s,c,boss);boss.configure(root);
  const read=x=>{const a=new Uint8Array(4);r.readRenderTargetPixels(target,x,16,1,1,a);return Array.from(a);};
  const draw=()=>{arena.render(r,target,target);boss.render(r,target,target);return{center:read(16),foreground:read(6)};};
  const first=draw();for(let i=0;i<40;i++)draw();const repeated=draw();root.visible=false;const absent=draw();
  boss.dispose();target.dispose();geometry.dispose();materials.forEach(m=>m.dispose());r.dispose();return{first,repeated,absent};
 });console.log('PIXELS',JSON.stringify(pixels));
 assert.ok(pixels.first.center[2]>100&&pixels.first.center[1]<3,'foreground mist erased or background mist leaks through boss');
 assert.deepEqual(pixels.first,pixels.repeated,'mist accumulates over frames');assert.ok(pixels.first.foreground[0]>240&&pixels.first.foreground[2]<3,'mist draws through foreground actor');
 assert.ok(pixels.absent.center[1]>100&&pixels.absent.center[2]>100,'normal arena lost atmosphere');
 const camera=await page.evaluate(()=>{
  const g=window.__sever;g.setCameraSettings({pitch:-65});g.camFollowReady=false;g.present(0);
  const m=g.camera.matrixWorld.elements;return{elevation:Math.asin(-m[9])*180/Math.PI,eye:g.camera.position.toArray(),settings:g.getCameraSettings()};
 });console.log('CAMERA',JSON.stringify(camera));assert.ok(camera.eye[1]>=.4);assert.ok(camera.elevation>45);assert.equal(camera.settings.pitch,-65);
 await page.screenshot({path:resolve(dir,'upward-camera.png')});
 for(const [phase,u,name]of [['wind',.25,'gather'],['wind',.5,'elbow-leads'],['lock',0,'loaded'],['slam',.5,'unfold'],['exposed',0,'plant']]){
  for(const angle of ['front','side']){
   await page.evaluate(({phase,u,angle})=>{const g=window.__sever,e=g.bossEncounter;e.sides=[1];e.enter('wind');e.tick(.01,g.player.rig.root.position,g.player.rig.root.position.clone().set(Math.sin(g.camYaw),0,Math.cos(g.camYaw)),19.1);e.enter(phase);e.time=e.duration*u;g.mastermind.update(0,g.player.rig.root.position);g.present(0);
    const stage=g.mastermind.stage,world=(x,y,z)=>stage.localToWorld(g.camera.position.clone().set(x,y,z));
    g.camera.position.copy(world(angle==='side'?46:0,15,angle==='side'?14:55));g.camera.lookAt(world(0,13,4));g.camera.fov=60;g.camera.updateProjectionMatrix();g.draw();
   },{phase,u,angle});await page.screenshot({path:resolve(dir,`${name}-${angle}.png`)});
  }
 }
 // Normal simulation clocks, raised look only: the complete moving silhouette.
 await page.evaluate(()=>{const g=window.__sever;g.setCameraSettings({pitch:-32});g.camFollowReady=false;g.bossEncounter.sides=[1];g.bossEncounter.enter('wind');window.motionChunks=[];window.recorder=new MediaRecorder(g.renderer.domElement.captureStream(60),{mimeType:'video/webm'});window.recorder.ondataavailable=e=>window.motionChunks.push(e.data);window.recorder.start();g.renderer.setAnimationLoop(()=>g.frame());});
 for(let i=0;i<12;i++){await page.waitForTimeout(900);await page.screenshot({path:resolve(dir,`crane-motion-${i}.png`)});}
 const video=await page.evaluate(()=>new Promise(resolve=>{window.recorder.onstop=async()=>resolve(Array.from(new Uint8Array(await new Blob(window.motionChunks).arrayBuffer())));window.recorder.stop();}));fs.writeFileSync(resolve(dir,'slap-crane-normal-speed.webm'),Buffer.from(video));
 console.log('ERRORS',errors);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
