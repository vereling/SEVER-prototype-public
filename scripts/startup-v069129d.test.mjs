import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { gameModule, engineMethods, gameSource } from './game-test-support.mjs';
const { runPreparation, preparationPaint } = gameModule('startup.ts');
const deferred = () => { let resolve, reject; const promise = new Promise((a,b) => {resolve=a;reject=b;}); return {promise,resolve,reject}; };

test('129d progress counts completed preparation, not time; ready waits for restored first frame', async () => {
  const audio = deferred(), firstFrame = deferred(), events = [], reports = [];
  const steps = [
    {label:'Audio',run:()=>{events.push('audio');return audio.promise;}},
    {label:'Shaders',run:()=>events.push('compile')},
    {label:'Hidden surfaces',run:()=>events.push('warm')},
    {label:'First frame',run:()=>{events.push('restore');return firstFrame.promise;}},
  ];
  const run = runPreparation(steps,p=>reports.push({...p}),new AbortController().signal,async()=>events.push('paint'));
  await Promise.resolve();
  assert.deepEqual(reports.map(p=>p.completed),[0]);
  assert.deepEqual(events,['paint','audio']);
  await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(reports.length,1,'elapsed time cannot invent progress');
  audio.resolve();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(events,['paint','audio','paint','compile','paint','warm','paint','restore']);
  assert.equal(reports.at(-1).completed,3);
  assert.equal(reports.some(p=>p.ready),false);
  firstFrame.resolve(); await run;
  assert.deepEqual(reports.map(p=>p.completed),[0,1,2,3,4]);
  assert.equal(reports.at(-1).ready,true);
});

test('129d preparation errors and interruption never announce readiness or run later stages',async()=>{
  for(const mode of ['error','abort']) {
    const controller=new AbortController(), pending=deferred(), reports=[];let later=0;
    const run=runPreparation([{label:'Waiting',run:()=>pending.promise},{label:'Later',run:()=>later++}],p=>reports.push(p),controller.signal,async()=>{});
    await Promise.resolve();
    if(mode==='abort'){controller.abort();pending.resolve();}else pending.reject(new Error('GPU failed'));
    await assert.rejects(run,mode==='abort'?{name:'AbortError'}:/GPU failed/);
    assert.equal(later,0);assert.equal(reports.some(p=>p.ready),false);
  }
});

test('129d paint barrier uses two frames and removes callbacks on interruption',async()=>{
  const previous={raf:globalThis.requestAnimationFrame,caf:globalThis.cancelAnimationFrame};
  let id=0;const callbacks=new Map();
  globalThis.requestAnimationFrame=fn=>{callbacks.set(++id,fn);return id;};
  globalThis.cancelAnimationFrame=i=>callbacks.delete(i);
  try {
    const c=new AbortController();let done=false;
    const p=preparationPaint(c.signal).then(()=>{done=true;});
    callbacks.get(1)();callbacks.delete(1);await Promise.resolve();assert.equal(done,false);
    callbacks.get(2)();callbacks.delete(2);await p;assert.equal(done,true);
    const cancel=new AbortController(), q=preparationPaint(cancel.signal);cancel.abort();
    await assert.rejects(q,{name:'AbortError'});assert.equal(callbacks.size,0);
  } finally {globalThis.requestAnimationFrame=previous.raf;globalThis.cancelAnimationFrame=previous.caf;}
});

test('129d start stays inert before readiness or after disposal',()=>{
  const C=engineMethods(['bootPlay'],{gameAudio:{stopBossConsume(){assert.fail('audio before ready');}}});
  for(const fields of [{bootReady:false,disposed:false},{bootReady:true,disposed:true}]) {
    const g=Object.assign(new C(),fields);assert.equal(g.bootPlay(false),false);assert.equal(g.bootPlay(true),false);
  }
});

test('129d preserves complete hidden-surface warmup and no time-based curtain',()=>{
  const source=gameSource('engine.ts');
  assert.doesNotMatch(source,/titleCurtain/);
  const boot=source.slice(source.indexOf('private async initialize'),source.indexOf('private onVis'));
  const ordered = ['renderer.compile','warmArenaFrame(false)','warmArenaFrame(true)','warmMastermindFrame(false)','warmMastermindFrame(true)','this.renderScene()','setAnimationLoop'];
  let index=-1;
  for(const token of ordered) {
    const next=boot.indexOf(token,index+1);
    assert.ok(next>index,token);
    index=next;
  }
  const warm=source.slice(source.indexOf('private warmArenaFrame'),source.indexOf('private renderScene'));
  for(const token of ['warmArenaVariants','warmRenderVariants','ejectEffects.warm','jointGas.warm','this.renderScene(pack)']) assert.ok(warm.includes(token),token);
});

test('warmup draws a real nonempty skate strip and retains it off-scene between permutations',()=>{
  const {FootTrail,SKATE_Y}=gameModule('skate.ts');
  const C=engineMethods(['withWarmSkateTrail'],{THREE,FootTrail,SKATE_Y});
  const g=Object.assign(new C(),{scene:new THREE.Scene()});
  let first;
  g.withWarmSkateTrail(()=>{
    first=g.warmSkateTrail;
    assert.equal(first.group.parent,g.scene);
    assert.ok(first.group.visible);
    for(const mesh of first.group.children) {
      assert.equal(mesh.geometry.drawRange.count,6);
      assert.ok(mesh.material.transparent&&mesh.material.side===THREE.DoubleSide);
    }
  });
  assert.equal(first.group.parent,null);
  assert.throws(()=>g.withWarmSkateTrail(()=>{
    assert.equal(g.warmSkateTrail,first);
    throw Error('driver draw failed');
  }),/driver draw failed/);
  assert.equal(first.group.parent,null);
  first.dispose();
});

test('129d real disposal before the first preparation stage is safe and idempotent',()=>{
  let detached=0, disposed=0, aborted=0, unwatched=0;
  const C=engineMethods(['dispose','cancelLock','clearUnits','clearBooms','applyBankLights','clearEnemies','dropTitleSpares','dropPendingWave','clearHusks','clearPickups'],{
    gameAudio:{},input:{detach(){detached++;}},document:{exitPointerLock(){},removeEventListener(){}},window:{removeEventListener(){}},
  });
  const g=Object.assign(new C(),{
    disposed:false,bootAbort:{abort(){aborted++;}},stopLookbookWatch(){unwatched++;},canvas:{removeEventListener(){}},
    motionTrails:{dispose(){disposed++;},clear(){}},glyphs:{dispose(){disposed++;}},lockGen:0,
    bankClaims:[],lastBankClaims:[],lightBank:[],enemies:[],titleSpares:[],husks:[],debris:[],pickups:[],
    warmRobotPrograms:new (gameModule("warmRender.ts").WarmRobotPrograms)(),
  });
  assert.doesNotThrow(()=>g.dispose());assert.doesNotThrow(()=>g.dispose());
  assert.equal(g.disposed,true);assert.equal(aborted,1);assert.equal(unwatched,1);assert.equal(detached,1);assert.equal(disposed,2);
});

test('129d GameView publishes only a ready live engine and handles failed/repeated mounts', async()=>{
  const ts=(await import('typescript')).default;
  const source=ts.createSourceFile('GameView.tsx',gameSource('GameView.tsx'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  let callback;const visit=n=>{if(ts.isCallExpression(n)&&n.expression.getText(source)==='useEffect'&&n.arguments[0]?.getText(source).includes('new GameEngine'))callback=n.arguments[0];ts.forEachChild(n,visit);};visit(source);
  const instances=[], published=[],errors=[], hud=[], windowProbe={};
  class Probe { constructor(){this.pending=deferred();this.ready=this.pending.promise;this.disposed=0;instances.push(this);} dispose(){this.disposed++;} }
  const js=ts.transpileModule('const boot='+callback.getText(source),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
  const boot=new Function('canvasRef','GameEngine','window','setEngine','setBootError','reportCrash','useGameStore','console',js+';return boot;')(
    {current:{}},Probe,windowProbe,e=>published.push(e),e=>errors.push(e),()=>{}, {getState:()=>({setHud:s=>hud.push(s)})},{error(){}});
  const oldCleanup=boot();oldCleanup();instances[0].pending.resolve();await new Promise(r=>setImmediate(r));
  assert.equal(windowProbe.__sever,undefined);assert.equal(published.some(Boolean),false);
  const cleanup=boot();instances[1].pending.resolve();await new Promise(r=>setImmediate(r));
  assert.equal(windowProbe.__sever,instances[1]);assert.equal(published.at(-1),instances[1]);cleanup();assert.equal(windowProbe.__sever,undefined);
  const failedCleanup=boot();instances[2].pending.reject(new Error('WebGL unavailable'));await new Promise(r=>setImmediate(r));
  assert.equal(errors.at(-1),true);assert.equal(hud.at(-1).bootBlack,true);assert.equal(windowProbe.__sever,undefined);failedCleanup();
  assert.ok(instances.every(i=>i.disposed===1));
});

test('129d boot observer cancels a stale ready fade and resets progress on remount/retry',async()=>{
  const ts=(await import('typescript')).default;
  const source=ts.createSourceFile('GameView.tsx',gameSource('GameView.tsx'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  let callback;const visit=n=>{if(ts.isCallExpression(n)&&n.expression.getText(source)==='useLayoutEffect')callback=n.arguments[0];ts.forEachChild(n,visit);};visit(source);
  const classes=new Set(), timers=new Map();let id=0, subscriber, removed=false;
  const state={bootBlack:false,bootLoad:1,bootStage:'Ready',setHud(p){Object.assign(this,p);subscriber?.(this);}};
  const fill={style:{}},stage={textContent:''},progress={setAttribute(){}},boot={classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},remove(){removed=true;}};
  const elements={'sever-boot':boot,'sever-boot-fill':fill,'sever-boot-progress':progress,'sever-boot-stage':stage};
  const store={getState:()=>state,subscribe:fn=>{subscriber=fn;return()=>{subscriber=undefined;};}};
  const win={setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:id=>timers.delete(id)};
  const js=ts.transpileModule('const mount='+callback.getText(source),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
  const mount=new Function('document','window','useGameStore',js+';return mount;')({getElementById:id=>elements[id]},win,store);
  const cleanup=mount();assert.equal(state.bootBlack,true);assert.equal(fill.style.width,'0%');assert.equal(timers.size,0);
  state.setHud({bootBlack:false,bootLoad:1,bootStage:'Ready'});assert.equal(timers.size,1);
  state.setHud({bootBlack:true,bootLoad:.25,bootStage:'Building arena'});assert.equal(timers.size,0);assert.equal(classes.has('sever-boot-out'),false);assert.equal(removed,false);assert.equal(fill.style.width,'25%');cleanup();
  delete elements['sever-boot'];state.setHud({bootBlack:false,bootLoad:1});mount();assert.equal(state.bootBlack,true);assert.equal(state.bootLoad,0);
  const overlay=gameSource('overlay.tsx');assert.match(overlay,/aria-label="Game preparation"/);assert.match(overlay,/role="status">\{s\.bootStage\}/);
});
