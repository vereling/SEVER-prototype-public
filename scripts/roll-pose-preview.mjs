// Offline actual-geometry pose preview. Not a browser or gameplay acceptance test.
import {createRequire} from 'node:module';import {writeFileSync,mkdirSync} from 'node:fs';
const cwd=process.cwd();const require=createRequire(cwd+'/package.json'),T=require('three');
const {gameModule,engineMethods}=await import(cwd+'/scripts/game-test-support.mjs');const {buildRobot,KIND_STATS}=gameModule('robot.ts'),{MOVE}=gameModule('tuning.ts'),{RollPresentation}=gameModule('rollPresentation.ts'),{applyHangingPose}=gameModule('rig.ts');
const P=engineMethods(['poseDodge'],{MOVE,KIND_STATS,applyHangingPose}),sim=new P();const phases=[0,.12,.25,.38,.5,.65,.78,.94];
const cam=new T.OrthographicCamera(-1.2,1.2,1.4,-1.4,.1,20);cam.position.set(4,2.5,5);cam.lookAt(0,.9,0);cam.updateMatrixWorld();
const project=v=>v.clone().project(cam);let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="930"><rect width="1600" height="930" fill="#16191c"/><text x="20" y="30" fill="#eef3ef" font-family="sans-serif" font-size="20">SEVER 117d — actual rig geometry / CPU pose preview (not gameplay capture)</text>';
for(const [row,dir] of [[0,[0,1]],[1,[0,-1]],[2,[1,0]]]){
const rig=buildRobot('zeta'),u={kind:'zeta',rig,yaw:0,y:0,alive:true,dodgeT:0,rollDx:dir[0],rollDz:dir[1],limbs:Object.fromEntries(['head','torso','leftArm','rightArm','leftLeg','rightLeg'].map(n=>[n,{attached:true}])),slamT:0,downT:0,getupT:0,flipGetup:false,left:{kind:'idle'},right:{kind:'idle'},leftKick:{kind:'idle'},rightKick:{kind:'idle'}};const view=new RollPresentation();view.begin(u,...dir,.58);const axis=new T.Vector3(dir[1],0,-dir[0]);
for(const [col,phase]of phases.entries()){
 u.dodgeT=.58*(1-phase);sim.poseDodge(u);rig.root.position.set(0,Math.sin(phase*Math.PI)*.28+MOVE.footLift,0);rig.root.quaternion.setFromAxisAngle(axis,phase*Math.PI*2);rig.pelvis.position.y=.68;view.observe(u);view.apply(u,1,KIND_STATS.zeta.hunch);rig.root.updateWorldMatrix(true,true);
 const triangles=[];rig.root.traverse(o=>{if(!o.isMesh||!o.visible||o.userData.role==='glyph'||o.material.transparent)return;const g=o.geometry,a=g.attributes.position,ix=g.index;let n=ix?ix.count:a.count;for(let i=0;i<n;i+=3){const p=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(a,ix?ix.getX(i+j):i+j).applyMatrix4(o.matrixWorld));const normal=p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();const bright=.42+.58*Math.max(0,normal.dot(new T.Vector3(-.4,.85,.5).normalize()));const mat=Array.isArray(o.material)?o.material[0]:o.material;const color=(mat.color?.clone()??new T.Color('#888888')).multiplyScalar(bright).getStyle();const v=p.map(project);triangles.push({depth:v.reduce((s,x)=>s+x.z,0)/3,v,color});}});triangles.sort((a,b)=>b.depth-a.depth);
 const x=col*200,y=45+row*290;svg+=`<g transform="translate(${x},${y})"><rect width="199" height="289" fill="#20262a"/><text x="8" y="20" fill="#c7d8d4" font-family="sans-serif" font-size="13">${['forward','backward','side'][row]} ${Math.round(phase*580)}ms</text>`;
 const ground=[[-1.1,0,-1.1],[-1.1,0,1.1],[1.1,0,1.1],[1.1,0,-1.1]].map(p=>project(new T.Vector3(...p)));svg+=`<polygon points="${ground.map(v=>`${100+v.x*95},${150-v.y*125}`).join(' ')}" fill="#343c3e"/>`;
 for(const t of triangles)svg+=`<polygon points="${t.v.map(v=>`${(100+v.x*95).toFixed(2)},${(150-v.y*125).toFixed(2)}`).join(' ')}" fill="${t.color}"/>`;
 svg+='</g>';view.restore();}
}
svg+='</svg>';mkdirSync(cwd+'/screenshots',{recursive:true});writeFileSync(cwd+'/screenshots/roll-pose-preview.svg',svg);console.log('wrote pose preview');
