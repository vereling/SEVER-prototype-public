const {createRequire}=require('node:module'),{resolve}=require('node:path'),fs=require('node:fs');
const {chromium}=createRequire(resolve(process.cwd(),'package.json'))('playwright');
(async()=>{const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});try{
 const page=await browser.newPage({viewport:{width:1100,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.SEVER_URL||'http://127.0.0.1:8113/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__sever?.player);
 const dir=resolve(process.env.SEVER_QA_DIR||'../outputs/v06996c');fs.mkdirSync(dir,{recursive:true});
 await page.evaluate(async()=>{const g=window.__sever;g.renderer.setAnimationLoop(null);for(let i=0;i<130;i++)g.fixed(1/60,0,0);g.startBoss();g.mastermind.elapsed=19;g.testInvincible=true;g.bossEncounter.sides=[1];g.bossEncounter.enter('wind');g.fixed(1/60,0,0);g.present(0);
 const url=performance.getEntriesByType('resource').map(e=>e.name).find(s=>/\/three\.js\?/.test(s));window.T=await import(url);const T=window.T;
 const overlay=document.createElement('div');overlay.style='position:fixed;inset:0;background:#20262c;z-index:999999';document.body.appendChild(overlay);
 window.qaRenderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});qaRenderer.setSize(1100,900);overlay.appendChild(qaRenderer.domElement);window.qaOverlay=overlay;
 window.qaScene=new T.Scene();qaScene.background=new T.Color('#20262c');qaScene.add(new T.HemisphereLight(0xffffff,0x586777,2.5));const key=new T.DirectionalLight(0xffffff,4);key.position.set(6,8,12);qaScene.add(key);const rim=new T.DirectionalLight(0x9ccaff,2);rim.position.set(-5,3,-5);qaScene.add(rim);
 window.qaCamera=new T.PerspectiveCamera(40,1100/900,.1,500);qaCamera.layers.enable(1);
 const {buildBossArm}=await import('/src/game/bossArmModel.ts');const arm=buildBossArm(1,new T.MeshStandardMaterial({color:0x8c969f,roughness:.75}),new T.MeshStandardMaterial({color:0x18222b,roughness:.8}),g=>g);qaScene.add(arm.upper);window.qaArm=arm;
 arm.upper.rotation.z=-.08;arm.fore.rotation.x=-.25;arm.fingers.forEach(f=>f.rotation.x=-1.25);arm.tips.forEach(f=>f.rotation.x=-1.45);
 });
 for(const [name,eye]of [['arm-front',[6,-3,16]],['arm-side',[16,-2,1]],['arm-rear',[-7,-3,-16]]]){
  await page.evaluate(eye=>{qaCamera.position.fromArray(eye);qaCamera.lookAt(0,-3.5,0);qaRenderer.render(qaScene,qaCamera);},eye);await page.screenshot({path:resolve(dir,name+'.png')});
 }
 await page.evaluate(()=>{qaArm.upper.removeFromParent();const g=window.__sever;window.qaParent=g.mastermind.group.parent;qaScene.add(g.mastermind.group);g.mastermind.group.traverse(o=>{if(o.isMesh&&!o.userData.bossBeam){if(o.material?.isMeshStandardMaterial){o.material=o.material.clone();o.material.color.setHex(0x707982);o.material.roughness=.9;o.material.metalness=0;}}});g.mastermind.backdrop.visible=false;g.mastermind.floor.visible=false;});
 for(const t of [0,.75,1.65,3.2,5.3,7.75,8.125,8.4,8.708333334,9.2,15.041666667,16.5,17.841666667]){
  for(const angle of ['front','side']){
   await page.evaluate(({t,angle})=>{const g=window.__sever,b=g.mastermind,e=g.bossEncounter;const phases=[['wind',7.75],['lock',.375],['slam',7/12],['exposed',19/3],['withdraw',2.8]];let time=t;for(const [p,d]of phases){if(time<=d+1e-8){e.enter(p);e.time=Math.min(time,d);break;}time-=d;}b.update(0,g.player.rig.root.position);b.backdrop.visible=false;b.floor.visible=false;for(const w of b.warnings)w.visible=false;
    const world=(x,y,z)=>b.stage.localToWorld(new T.Vector3(x,y,z));qaCamera.position.copy(world(angle==='side'?52:0,18,angle==='side'?26:60));qaCamera.lookAt(world(0,12,5));qaCamera.fov=58;qaCamera.updateProjectionMatrix();qaRenderer.render(qaScene,qaCamera);
   },{t,angle});await page.screenshot({path:resolve(dir,`pose-${t.toFixed(3)}-${angle}.png`)});
  }
 }
 console.log('ERRORS',errors);if(errors.length)throw new Error(errors.join('\n'));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
