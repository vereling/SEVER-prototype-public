import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import test from 'node:test';
import vm from 'node:vm';

const engine = readFileSync('src/game/engine.ts', 'utf8');
const tuning = readFileSync('src/game/tuning.ts', 'utf8');
const boss = readFileSync('src/game/mastermind.ts', 'utf8');
function method(name) {
  const start = engine.indexOf(`  private ${name}(`);
  assert.ok(start >= 0);
  return engine.slice(start, engine.indexOf('\n  private ', start + 10));
}
const MOVE = Object.fromEntries(
  [...tuning.matchAll(/(dive\w+Fraction|tackleDmg): (\d+(?:\.\d+)?)/g)]
    .map(([, k, v]) => [k, Number(v)]),
);
function executableMethod(name, params, values) {
  const src = method(name);
  const body = src.slice(src.indexOf(' {') + 2, src.lastIndexOf('}'));
  return vm.runInNewContext(`(function(${params}) {${body}})`, { MOVE, ...values });
}
const vector = { set() { return this; }, lengthSq() { return 1; }, normalize() {} };
const shared = { _fwd: vector, _hit: vector, _limb: vector, _right: vector };
test('recoil spends two fifths of any torso per completed dive; third full-health dive severs it', () => {
  const hurt = executableMethod('applyDiveRecoil', 'p', { ...shared, limbWorldPos() {} });
  const p = { limbs: { torso: { hp: 110, max: 110, attached: true } } };
  const seen = [];
  const ctx = {
    severTorso(target, attacker, credit) {
      assert.equal(target, p); assert.equal(attacker, p); assert.equal(credit, false);
      target.limbs.torso.attached = false;
      seen.push('sever');
    },
    burst() {}, addFloater() {}, sndU() { return { hit() {} }; }, pushHud() {}, trauma: 0,
    testInvincible: true,
  };
  hurt.call(ctx, p); assert.equal(p.limbs.torso.hp, 110);
  ctx.testInvincible = false;
  hurt.call(ctx, p); assert.equal(p.limbs.torso.hp, 66);
  hurt.call(ctx, p); assert.equal(p.limbs.torso.hp, 22);
  hurt.call(ctx, p); assert.equal(p.limbs.torso.hp, 0);
  hurt.call(ctx, p); assert.deepEqual(seen, ['sever']);
  assert.match(engine, /this\.applyDiveRecoil\(p\);\s*if \(p\.alive && p\.limbs\.torso\.attached\) this\.beginRollFrom/);
  assert.equal(method('beginRollFrom').includes('applyDiveRecoil'), false);
});
test('swept dive targets high-health enemy torso once and leaves detached heads out of the dump', () => {
  const hits = executableMethod('checkSlamHits', 'p, dx, dz', {
    ...shared, THREE: { MathUtils: { clamp: (x, lo, hi) => Math.max(lo, Math.min(hi, x)) } },
    pickTackleLimb: s => s.torso ? 'torso' : null,
  });
  const enemy = { alive: true, id: 7, x: 2.5, z: 0, rig: { radius: .5 },
    limbs: { torso: { attached: true, max: 200 }, head: {}, leftLeg: {}, rightLeg: {} } };
  const p = { x: 0, z: 0, slamDx: 1, slamDz: 0, rig: { radius: .5 } };
  const calls = [], stops = [], sounds = [];
  const ctx = { enemies: [enemy], diveHitIds: new Set(), chestY: () => 1,
    pairStop(...args) { stops.push(args); },
    meleeHitCue(weapon, heavy) { return () => sounds.push([weapon, heavy]); },
    damageLimb(target, limb, damage, from, credit, heavy, charge, chip, side, cue, direct) {
      assert.equal(target, enemy); assert.equal(from, p); calls.push([limb, damage, credit, direct]);
      enemy.limbs.torso.attached = false;
      cue(); cue();
    },
  };
  hits.call(ctx, p, .3, 0); assert.deepEqual(calls, []);
  hits.call(ctx, p, 1, 0); hits.call(ctx, p, 1, 0);
  assert.deepEqual(calls, [['torso', 124, true, true]]);
  assert.deepEqual(stops, [[p, enemy, .06]], "each damaging hit-stops once even on torso loss");
  p.y = .5; p.slamT = .12;
  const second = { ...enemy, y: 0, id: 8, limbs: { ...enemy.limbs, torso: { attached:true, max:200 } } };
  ctx.enemies = [second];
  const damage = ctx.damageLimb;
  ctx.damageLimb = (...args) => { args[0] = enemy; damage(...args); second.limbs.torso.attached=false; };
  hits.call(ctx, p, 1, 0);
  assert.deepEqual(stops, [[p, enemy, .06],[p, second, .06],[p, null, .16]], "the airborne hit gives Roger the extra freeze without freezing the target longer");
  assert.deepEqual(sounds, [["hammer",true],["hammer",true]], "each hit, including a torso break, gets a single hammer-dump sound");
  assert.equal(ctx.trauma,.76);
  assert.equal(p.slamAirStop,.16);
  p.y=0;p.slamAirStop=0;second.y=.75;second.id=9;second.limbs.torso.attached=true;
  hits.call(ctx,p,1,0);
  assert.deepEqual(stops.at(-1),[p,second,.06],"airborne victim does not suspend grounded Roger");
  assert.equal(p.slamAirStop,0);

});
test('distant glow retains opaque occlusion without writing depth and sorts behind transparent attack effects', () => {
  assert.match(boss, /gl_Position\.z=gl_Position\.w\*\.99999/);
  assert.match(boss, /vertexShader:backdropVertex,fragmentShader:backdropFragment,transparent:true,depthTest:true,depthWrite:false/);
  assert.match(boss, /this\.backdrop\.renderOrder=-100/);
});
