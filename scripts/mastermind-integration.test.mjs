import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { gameModule } from "./game-test-support.mjs";

const cameraSource = readFileSync(new URL('../src/game/cameraLook.ts', import.meta.url), 'utf8');
const cameraJs = ts.transpileModule(cameraSource, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {DEFAULT_VIEW_PITCH} = await import(`data:text/javascript;base64,${Buffer.from(cameraJs).toString('base64')}`);

const {BossEncounter}=gameModule("bossEncounter.ts");
const {BossFeeding}=gameModule("bossFeeding.ts");
const {invalidateLocalLookbooks}=gameModule("lookbook.ts");
const {CAMERA_DEFAULTS} = gameModule("cameraSettings.ts");
const wavePlan = gameModule("wavePlan.ts");
const text=readFileSync(new URL('../src/game/engine.ts',import.meta.url),'utf8');
const source=ts.createSourceFile('engine.ts',text,ts.ScriptTarget.Latest,true);
const cls=source.statements.find(n=>ts.isClassDeclaration(n)&&n.name?.text==='GameEngine');
let waves=0;
class BossChunksProbe {clear(){}}
const hud={setHud(){},setFloaters(){}};
class BossProbe { starts=[];stops=0;active=false;start(...v){this.active=true;this.starts.push(v);}stop(){this.active=false;this.stops++;} }
function engine(names){
  names = [...new Set([...names, "tickHeadDump"])];
  const body=names.map(name=>cls.members.find(n=>n.name?.getText(source)===name).getText(source)).join('\n');
  const js=ts.transpileModule('class Probe{'+body+'}',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const bind={isHero:gameModule("kinds.ts").isHero,invalidateLocalLookbooks,BossEncounter,CAMERA_DEFAULTS,DEFAULT_VIEW_PITCH,MASTERMIND:gameModule("mastermind.ts").MASTERMIND,Mastermind:BossProbe,BossChunks:BossChunksProbe,gameAudio:{unlock(){},stopDeathDream(){},ui(){}},armCrash(){},reportCrash(){},useGameStore:{getState:()=>hud},defaultLightFlags:()=>({}),setLightFlags(){},persistBest:x=>x,...wavePlan,bossStandTime:()=>19,spawnFx(){},document:{exitPointerLock(){}}};
  const C=new Function(...Object.keys(bind),js+';return Probe;')(...Object.values(bind)),g=new C();
  Object.assign(g,{bootReady:true,bossEncounter:new BossEncounter(),bossFeeding:new BossFeeding(),tickBossEncounter(){},poseBossCarry(){},separateBossFists(){},bossAttack:{reset(){}},bossRoutes:new Map(),holdsAirDive(){return false;},spawnBossDoors(){},tickBossBeams(){},floaters:[],bankClaims:[],enemies:[],arena:{radius:19.1},player:{alive:true},screen:'title',wave:0,scene:{},comboT:0,bannerT:0,huntSlow:0,spawnT:0,impactFlashes:[]});
  for(const method of ['applyLightFlags','clearUnits','resetPlayer','clearEnemies','tryLock','pushHud','cancelLock','seedAttract','stockTitleSpares','clearBooms'])g[method]=()=>{};
  g.nextWave=()=>{waves++;};g.showCrash=()=>{throw Error('boot crashed');};return g;
}
test('Boss starts an empty isolated mode; Start/Test hide him; Title respawns him',()=>{
  waves=0;const g=engine(['startBoss','beginBossFight','bootPlay','startRun','startTest','toTitle']);
  g.startBoss();assert.equal(g.bossMode,true);assert.equal(g.testArena,false);assert.equal(waves,0);assert.equal(g.screen,'playing');
  assert.deepEqual(g.mastermind.starts,[[.4,19.1]]);assert.ok(Math.abs(g.camPitch-CAMERA_DEFAULTS.pitch*Math.PI/180)<1e-10);
  const instance=g.mastermind;g.startBoss();assert.equal(g.mastermind,instance);assert.equal(instance.starts.length,2);
  g.startRun();assert.equal(g.bossMode,false);assert.equal(waves,1);assert.equal(g.testArena,false);assert.equal(instance.active,false);assert.equal(instance.starts.length,2);
  g.startBoss();g.startTest();assert.equal(g.bossMode,false);assert.equal(g.testArena,true);assert.equal(waves,1);assert.equal(instance.active,false);
  g.startBoss();g.toTitle();assert.equal(g.bossMode,false);assert.equal(g.screen,'title');assert.equal(instance.active,true);assert.ok(instance.starts.length>=4);
});
test('the real fixed game loop never spawns a wave while Boss mode is active',()=>{
  waves=0;const g=engine(['fixed']);g.screen='playing';g.bossMode=true;g.testArena=false;
  g.hasBody=()=>true;g.froze=()=>false;
  for(const method of ['restoreSimPoses','tickPairStops','controlPlayer','tickHusks','resolveWorld','separateUnits','tickAttacks','tickGammaAim','animateUnit','stashPose','flushLightBank','flushEdgeLights','tickLaser','tickPickups','tickFx','tickImpactFlashes'])g[method]=()=>{};
  for(let frame=0;frame<3600;frame++)g.fixed(1/60,0,0);
  assert.equal(waves,0);assert.equal(g.spawnT,0);assert.equal(g.screen,'playing');assert.equal(g.enemies.length,0);
});

test('wave mode hides the boss until the first endless wave',()=>{
  waves=0;const g=engine(['startRun','bootPlay','fixed']);
  g.camYaw=.4;g.startRun();assert.equal(waves,1);assert.equal(g.mastermind,undefined);assert.equal(g.bossMode,false);
  g.hasBody=()=>true;g.froze=()=>false;
  for(const method of ['restoreSimPoses','tickPairStops','controlPlayer','tickHusks','resolveWorld','separateUnits','tickAttacks','tickGammaAim','animateUnit','stashPose','flushLightBank','flushEdgeLights','tickLaser','tickPickups','tickFx','tickImpactFlashes'])g[method]=()=>{};
  g.wave=1;g.spawnT=1.6;g.fixed(1/60,0,0);assert.equal(waves,2);assert.equal(g.mastermind,undefined);
  const boss=g.mastermind;g.startRun();assert.equal(g.mastermind,boss);
});

test('wave 10 starts the hidden horizon actor, clearing wave 15 resumes its rise into combat',()=>{
  const g=engine(['bootPlay','startRun','nextWave','needsRunBossBefore','waveKinds','beginBossFight']);
  // Re-enable the production nextWave method shadowed by the first probes.
  delete g.nextWave;
  g.spawnWaveUnit=(kind)=>({kind, x:0, z:0, rig:{root:{}}});
  g.scene={add(){}};
  g.clearEnemies=()=>{g.enemies.length=0;};
  // Low-level FX dependency belongs at the boundary.
  g.startRun();
  assert.equal(g.wave,1);
  assert.equal(g.mastermind,undefined);
  for(let w=2;w<=9;w++) g.nextWave();
  assert.equal(g.wave,9);
  assert.equal(g.mastermind,undefined);
  g.nextWave();
  assert.equal(g.wave,10);
  assert.equal(g.mastermind.elapsed,3,"glow starts fading in immediately");
  assert.equal(g.mastermind.active,true);
  assert.equal(g.bossMode,false);
  for(let w=11;w<=15;w++) {
    g.nextWave();
    assert.equal(g.bossMode,false);
    assert.equal(g.mastermind.encounter,undefined);
  }
  g.mastermind.elapsed=11;
  g.nextWave();
  assert.equal(g.wave,15);
  assert.equal(g.runBossBefore,16);
  assert.equal(g.bossMode,true);
  assert.equal(g.bossEncounter.phase,"reveal");
  assert.equal(g.bossEncounter.time,11);
  assert.equal(g.mastermind.starts.length,1,"the horizon does not restart when the fight begins");
});

test("both boss entry paths leave normal pickups untouched and do not create starter shields",()=>{
 const g = engine(["beginBossFight"]);
 const pickups=[{arm:"punch"}];
 g.pickups=pickups;
 g.spawnBossDoors=()=>assert.fail("starter shield pair was spawned");
 const boss={active:false,start(){},encounter:null};
 g.mastermind=boss; g.bossStandTime=19; g.camYaw=0; g.pushHud=()=>{};
 g.beginBossFight(null); assert.equal(g.bossMode,true); assert.deepEqual(g.pickups,[{arm:"punch"}]);
 const sandbox = g.bossEncounter;
 g.beginBossFight(16); assert.equal(g.runBossBefore,16); assert.deepEqual(g.pickups,[{arm:"punch"}]);
 assert.notEqual(g.bossEncounter,sandbox);
 assert.deepEqual(g.bossEncounter,sandbox,"both modes use the same fresh combat configuration");
 assert.equal(g.bossEncounter.chunkCombat,true);
});
test("Boss launch and the shared fight HUD use the same revision",()=>{
 const { MASTERMIND_REVISION } = gameModule("version.ts");
 const overlay = readFileSync(new URL("../src/game/overlay.tsx",import.meta.url),"utf8");
 assert.match(MASTERMIND_REVISION,/^MM-\d+$/);
 assert.match(overlay,/label:"Boss",hint:`Mastermind \/\/ \$\{MASTERMIND_REVISION\}/);
 assert.match(overlay,/s\.bossFight &&[\s\S]*FIGHT REVISION \{MASTERMIND_REVISION\}/);
});
