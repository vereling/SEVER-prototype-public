// Optional browser regression. Run against a local dev preview with Chrome installed:
// node scripts/shield-aim-browser.mjs http://127.0.0.1:8103/
// Fresh browser context; does not read or change the owner's saved settings.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const url = new URL(process.argv[2] ?? "http://127.0.0.1:8103/");
assert.ok(["127.0.0.1", "localhost"].includes(url.hostname), "local preview only");
mkdirSync("qa.local", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("pageerror", e => errors.push(e.message));
try {
  await page.goto(url.href, { waitUntil: "networkidle", timeout: 90000 });
  await page.getByText("Sandbox mode", { exact: true }).waitFor({ state: "visible", timeout: 90000 });
  const shields = await page.evaluate(async () => {
    const { dressArmVerb } = await import("/src/game/robot.ts");
    const g = window.__sever;
    g.renderer.setAnimationLoop(null);
    const reports = [];
    for (const side of ["right", "left"]) {
      g.startTest(); g.clearEnemies();
      const p = g.player, V = p.rig.root.position.constructor;
      g.kitBeta(p);
      if (side === "right") {
        p.limbs.leftArm.arm = "punch"; p.limbs.rightArm.arm = "shield";
        dressArmVerb(p.rig.leftFore, p.rig.palette, -1, "punch");
        dressArmVerb(p.rig.rightFore, p.rig.palette, 1, "shield");
      }
      p.x = p.z = p.yaw = 0; g.syncRoot(p);
      g.animateUnit(p, 1 / 60, false);
      const samples = [];
      for (let i = 0; i <= 60; i++) {
        p.shoveT = 1.12 * (1 - i / 60);
        g.animateUnit(p, 1 / 60, false); g.scene.updateMatrixWorld(true);
        const tip = p.rig[side + "Fore"].localToWorld(new V(0, -.5, 0));
        const shoulder = p.rig.groups[side + "Arm"].getWorldPosition(new V());
        samples.push({ t: i / 60, tip: tip.toArray(), relativeY: tip.y - shoulder.y });
      }
      reports.push({ side, samples, relativeYRange: Math.max(...samples.map(s => s.relativeY)) - Math.min(...samples.map(s => s.relativeY)) });
    }
    g.dofOn = false; g.camera.position.set(5, 3, 6); g.camera.lookAt(0, 1.2, 0);
    return reports;
  });
  for (const [name, t] of [["neutral", 0], ["sweep", .47], ["across", .64], ["recover", .9]]) {
    await page.evaluate(t => {
      const g = window.__sever; g.player.shoveT = 1.12 * (1 - t);
      g.animateUnit(g.player, 1 / 60, false); g.draw();
    }, t);
    await page.screenshot({ path: `qa.local/shield-${name}.png` });
  }
  const busters = [];
  for (const side of ["left", "right"]) {
    busters.push(await page.evaluate(side => {
      const g = window.__sever;
      g.startTest(); g.clearEnemies();
      const p = g.player, V = p.rig.root.position.constructor;
      const random = Math.random;
      Math.random = () => side === "left" ? 0 : .9;
      try { g.kitGamma(p); } finally { Math.random = random; }
      const id = side + "Arm", arm = p[side]; arm.kind = "beam";
      g.camFollowReady = false; g.followCamera(1);
      g.animateUnit(p, 1 / 60, false); g.scene.updateMatrixWorld(true);
      const from = new V(), ray = new V(); g.cameraAim(from, ray);
      const target = from.clone().addScaledVector(ray, 10);
      const enemy = g.spawn("epsilon", target.x, target.z); g.enemies.push(enemy);
      g.animateUnit(enemy, 1 / 60, false);
      // Place a real enemy torso on the ray, including vertical aim.
      const torso = enemy.rig.groups.torso.getWorldPosition(new V());
      enemy.rig.root.position.add(target.clone().sub(torso)); g.scene.updateMatrixWorld(true);
      const muzzle = new V(), point = new V(), barrel = new V();
      g.armMuzzle(p, id, muzzle); g.busterAimPoint(p, muzzle, point); g.barrelDir(p, id, barrel);
      const projected = point.clone().project(g.camera);
      g.bolts.forEach(b => b.live = false);
      // Isolate the center of the existing spread cone; production spread stays on.
      Math.random = () => 0;
      try { g.spawnBolt(p, arm, id); } finally { Math.random = random; }
      const b = g.bolts.find(b => b.live);
      const direction = new V(b.dx, b.dy, b.dz), expected = point.clone().sub(muzzle).normalize();
      const originError = new V(b.x, b.y, b.z).distanceTo(muzzle);
      const before = Object.values(enemy.limbs).reduce((n, l) => n + l.hp, 0);
      let steps = 0; while (b.live && steps++ < 240) g.tickBolts(1 / 120);
      const after = Object.values(enemy.limbs).reduce((n, l) => n + l.hp, 0);
      g.draw();
      return { side, projected: projected.toArray(), originError, directionError: direction.distanceTo(expected), parallelError: barrel.distanceTo(ray), damage: before - after, steps };
    }, side));
    await page.screenshot({ path: `qa.local/buster-${side}.png` });
  }
  const report = { shields, busters, errors };
  writeFileSync("qa.local/shield-aim-browser.json", JSON.stringify(report, null, 2));
  assert.deepEqual(errors, []);
  for (const s of shields) assert.ok(s.relativeYRange < .03, `${s.side}: unexpected shield lift`);
  for (const b of busters) {
    assert.ok(Math.abs(b.projected[0]) < 1e-7 && Math.abs(b.projected[1] - .17) < 1e-7);
    assert.ok(b.originError < 1e-7 && b.directionError < 1e-7 && b.parallelError < 1e-7);
    assert.ok(b.damage > 0, `${b.side}: shot failed to hit the crosshair target`);
  }
  console.log(JSON.stringify({ shields: shields.map(({ side, relativeYRange }) => ({ side, relativeYRange })), busters, errors }, null, 2));
} finally {
  await browser.close();
}
