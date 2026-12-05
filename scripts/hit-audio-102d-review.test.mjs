// Independent review tests. Kept separate from implementation tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gameModule,engineMethods} from './game-test-support.mjs';

const {HIT_AUDIO_FILES}=gameModule('hitAudio.ts');
test('all 11 shipped pools are unique intact 48k stereo PCM16 WAVs',()=>{
 const hashes=new Set();
 assert.equal(HIT_AUDIO_FILES.jabber.length,8);assert.equal(HIT_AUDIO_FILES.hammer.length,3);
 for(const url of Object.values(HIT_AUDIO_FILES).flat()){
  const data=readFileSync(new URL('../public'+url,import.meta.url));
  assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WAVE');
  assert.equal(data.readUInt16LE(20),1);assert.equal(data.readUInt16LE(22),2);
  assert.equal(data.readUInt32LE(24),48000);assert.equal(data.readUInt16LE(34),16);
  hashes.add(createHash('sha256').update(data).digest('hex'));
 }
 assert.equal(hashes.size,11);
});
test('weapon closure selects real verb, is silent until contact and deduplicates each strike',()=>{
 const calls=[];const Probe=engineMethods(['meleeHitCue'],{gameAudio:{weaponHit:k=>calls.push(k)}}),p=new Probe();
 for(const verb of ['sword','laser','shield',undefined])assert.equal(p.meleeHitCue(verb),undefined);
 for(const [verb,dump,kinds] of [['punch',false,['jabber']],['kick',false,['jabber']],['hammer',false,['jabber']],['hammer',true,['hammer','jabber']]]){
  const before=calls.length,cue=p.meleeHitCue(verb,dump);assert.equal(calls.length,before);
  for(let i=0;i<15;i++)cue();assert.deepEqual(calls.slice(before),kinds);
  p.meleeHitCue(verb,dump)();assert.deepEqual(calls.slice(before),[...kinds,...kinds]);
 }
});
test('boss contact cue only after actual damaging fist hit and retains half damage',()=>{
 let cues=0,synth=0;const received=[];
 const Probe=engineMethods(['hitBossFist'],{BOSS_FIGHT:{fistRadius:1},gameAudio:{hit:()=>synth++}}),p=new Probe();
 const attacker={x:0,z:0,yaw:0};p.player=attacker;p.bossMode=true;
 p.bossEncounter={vulnerable:true,sides:['left'],hitFist:(side,dmg)=>{received.push(dmg);return true;}};
 p.mastermind={fistWorlds:{left:{x:0,z:1}}};p.popStrike=()=>{};p.addFloater=()=>{};
 assert.equal(p.hitBossFist(attacker,3,24,()=>cues++),true);assert.deepEqual(received,[12]);assert.equal(cues,1);assert.equal(synth,0);
 p.bossEncounter.hitFist=()=>false;assert.equal(p.hitBossFist(attacker,3,24,()=>cues++),false);assert.equal(cues,1);
 p.bossEncounter.vulnerable=false;assert.equal(p.hitBossFist(attacker,3,24,()=>cues++),false);assert.equal(cues,1);
});
test('damage callback rejects invincible/detached targets and fires only after HP change including shields',()=>{
 const stop=new Error('stop after contact');const Probe=engineMethods(['damageLimb'],{...gameModule('combat.ts'),isHero:k=>k==='hero',THREE:{MathUtils:{clamp:(x,a,b)=>Math.min(b,Math.max(a,x))}},GUARD:{meleeScale:.2},_hit:{},_fwd:{x:1,z:0}}),p=new Probe();
 p.screen='playing';p.testInvincible=false;p.absorbShield=(_,id)=>id;p.shieldUp=()=>false;p.facesThreat=()=>true;p.paintHeat=()=>{};p.paintShieldDoor=()=>{};
 const from={alive:true},t={kind:'epsilon',limbs:{leftArm:{attached:true,hp:100,heat:0}},rig:{groups:{leftArm:{}}}};
 // Heat painting now precedes the audio callback. Stop at the callback itself,
 // after verifying actual HP mutation, rather than throwing before it can run.
 let cues=0;const cue=()=>{cues++;assert.ok(t.limbs.leftArm.hp<100);throw stop;};
 t.limbs.leftArm.attached=false;p.damageLimb(t,'leftArm',10,from,false,false,0,false,undefined,cue);assert.equal(cues,0);
 t.kind='hero';p.testInvincible=true;t.limbs.leftArm.attached=true;p.damageLimb(t,'leftArm',10,from,false,false,0,false,undefined,cue);assert.equal(cues,0);
 t.kind='epsilon';p.testInvincible=false;
 assert.throws(()=>p.damageLimb(t,'leftArm',10,from,false,false,0,false,undefined,cue),e=>e===stop);assert.equal(cues,1);assert.equal(t.limbs.leftArm.hp,90);
 t.limbs.leftArm.hp=100;t.limbs.leftArm.heat=0;p.shieldUp=()=>true;
 assert.throws(()=>p.damageLimb(t,'leftArm',10,from,false,false,0,false,undefined,cue),e=>e===stop);assert.equal(cues,2);assert.equal(t.limbs.leftArm.hp,98);
});
test('loose cargo must be present, not carried and in range before contact cue',()=>{
 const Probe=engineMethods(['hurtLoose'],{}),p=new Probe();p.paintHeat=()=>{};
 const make=(x,carrier,parent=true)=>({root:{parent,position:{x,y:0,z:0}},carrier,hp:20,max:20,vx:0,vz:0,heat:0,limb:{}});
 p.pickups=[make(0,undefined,false),make(0,3),make(10),make(1),make(2)];let cues=0;
 assert.equal(p.hurtLoose(0,0,3,2,1,0,undefined,()=>cues++),2);assert.equal(cues,2);
 assert.deepEqual(p.pickups.map(l=>l.hp),[20,20,20,18,18]);
});
test('weapon wrapper never queues fallback while locked, suspended, closed or muted',()=>{
 const {GameAudio}=gameModule('audio.ts'),a=new GameAudio();let synth=0,samples=0;
 a.hit=()=>synth++;a.heavy=()=>synth++;a.hitAudio={stopAll(){},play:()=>{samples++;return false;}};
 a.weaponHit('hammer');assert.equal(synth,0);assert.equal(samples,0);
 for(const state of ['suspended','closed']){a.ctx={state};a.weaponHit('jabber');assert.equal(synth,0);assert.equal(samples,0);}
 a.ctx={state:'running'};a.setMuted(true);a.weaponHit('hammer');assert.equal(synth,0);assert.equal(samples,0);
 a.setMuted(false);a.weaponHit('hammer');assert.equal(samples,1);assert.equal(synth,1);
 a.hitAudio.play=()=>true;a.weaponHit('hammer');assert.equal(synth,1);
});
test('actual broad resolver forwards one shared cue across boss, crowd and loose contacts',async()=>{
 const THREE=await import('three'),calls=[];
 const Probe=engineMethods(['meleeHitCue','resolveHits'],{gameAudio:{weaponHit:k=>calls.push(k)},_fwd:new THREE.Vector3(),_hit:new THREE.Vector3(),_limb:new THREE.Vector3(),HAMMER:{dmgMul:1},SWORD:{rangeAdd:0},CHIP:{jabberHp:1},hammerDumpMul:()=>1,setForward:(yaw,out)=>out.set(Math.sin(yaw),0,Math.cos(yaw))});
 const p=new Probe(),arm={kind:'heavy',charge:0,hammer:true},u={x:0,z:0,yaw:0,left:arm};
 p.screen='playing';p.combo=0;p.limbVerb=()=> 'hammer';p.armIsSword=()=>false;p.chestY=()=>1;p.handContactWorld=()=>{};p.enemyHammerMul=()=>1;
 p.pickLimb=()=> 'leftArm';p.connectRecoil=()=>{};p.chipOnHit=()=>{};
 let victims=[];p.hitTargets=()=>victims;p.hitBossFist=()=>false;p.hurtLoose=()=>0;p.damageLimb=(...args)=>args.at(-1)?.();
 p.resolveHits(u,arm,true);assert.equal(calls.length,0,'whiff does not emit a contact');
 victims=[1,2,3].map(()=>({alive:true,iframes:0,x:0,z:1,rig:{radius:.5}}));
 p.hitBossFist=(_a,_r,_d,cue)=>{cue?.();return true;};p.hurtLoose=(...args)=>{args.at(-1)?.();return 1;};
 p.resolveHits(u,arm,true);assert.deepEqual(calls,['hammer','jabber'],'boss, three enemies and loose part share one layered hit');
 p.resolveHits(u,arm,true);assert.deepEqual(calls,['hammer','jabber','hammer','jabber'],'new strike gets its own layered hit');
 p.limbVerb=()=> 'sword';p.resolveHits(u,arm,true);assert.equal(calls.length,4,'sword does not borrow hammer pool');
});
test('103d actual spin and DUMP paths distinguish contacts, whiffs and shared boss/loose hits',async()=>{
 const THREE=await import('three'),sounds=[],damage=[];
 const Probe=engineMethods(['meleeHitCue','resolveSpinHit','resolveHits','hitBossFist','hurtLoose'],{
  gameAudio:{weaponHit:k=>sounds.push(k),hit:()=>sounds.push('synth')},_fwd:new THREE.Vector3(),_hit:new THREE.Vector3(),_limb:new THREE.Vector3(),
  HAMMER:{dmgMul:2,playerDmgMul:1},BOSS_FIGHT:{fistRadius:1},SWORD:{rangeAdd:0},CHIP:{jabberHp:1},hammerDumpMul:()=>1,
  setForward:(yaw,out)=>out.set(Math.sin(yaw),0,Math.cos(yaw))});
 const p=new Probe(),arm={kind:'heavy',charge:0,hammer:true},player={x:0,z:0,yaw:0,left:arm},enemy={x:0,z:0,yaw:0,kind:'alpha',left:arm};
 Object.assign(p,{screen:'playing',combo:0,player,bossMode:false,pickups:[],popStrike(){},addFloater(){},paintHeat(){},connectRecoil(){},chipOnHit(){},handContactWorld(){},chestY:()=>1,enemyHammerMul:()=>1,armIsSword:()=>false,limbVerb:()=> 'hammer',pickLimb:()=> 'leftArm'});
 let victims=[];p.hitTargets=()=>victims;
 p.damageLimb=(...args)=>{damage.push({amount:args[2],heavy:args[5],chip:args[7]});args.at(-1)?.();};
 // Both player and enemy whiffs must remain silent, including a released dump.
 p.resolveSpinHit(player,true,true);p.resolveHits(player,arm,true);p.resolveSpinHit(enemy,false,true);p.resolveHits(enemy,arm,false);assert.deepEqual(sounds,[]);
 victims=[{alive:true,iframes:0,x:0,z:1,rig:{radius:.5}}];
 p.resolveSpinHit(player,true,true);p.resolveSpinHit(enemy,false,true);assert.deepEqual(sounds,['jabber','jabber']);
 assert.deepEqual(damage.map(d=>[d.amount,d.heavy,d.chip]),[[18,false,true],[10,false,true]],'spin chip damage and flags stay unchanged');
 p.combo=0;p.resolveHits(player,arm,true);p.resolveHits(enemy,arm,false);assert.deepEqual(sounds.slice(-4),['hammer','jabber','hammer','jabber']);
 assert.deepEqual(damage.slice(-2).map(d=>[d.amount,d.heavy]),[[60,true],[33,true]],'dump damage and flags stay unchanged');
 victims[0].iframes=1;const before=sounds.length;p.resolveSpinHit(player,true,true);assert.equal(sounds.length,before,'iframe-rejected spin silent');
 // Actual boss and loose-pickup callbacks must share the same once-only cue.
 victims=[];p.bossMode=true;p.mastermind={fistWorlds:{left:{x:0,z:1}}};let bossDamage=0;
 p.bossEncounter={vulnerable:true,sides:['left'],hitFist:(_side,n)=>{bossDamage=n;return true;}};
 p.pickups=[{root:{parent:true,position:{x:0,y:0,z:1}},hp:1000,max:1000,vx:0,vz:0,heat:0,limb:{}}];
 p.resolveSpinHit(player,true,true);assert.equal(sounds.length,before+1);assert.equal(sounds.at(-1),'jabber');assert.equal(bossDamage,9);
 p.combo=0;p.resolveHits(player,arm,true);assert.equal(sounds.length,before+3);assert.deepEqual(sounds.slice(-2),['hammer','jabber']);assert.equal(bossDamage,30);
 p.bossEncounter.vulnerable=false;p.pickups=[];p.resolveHits(player,arm,true);assert.equal(sounds.length,before+3,'invulnerable boss is not a connected dump');
});
