// Browser regression checks for unchanged moving imagery and Firefox spatial audio.
// Uses an isolated browser profile; never reads or changes the owner's settings.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";
const url = new URL(process.argv[2] || "http://127.0.0.1:8143/");
if (url.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(url.hostname))
  throw Error("Local preview only");
const kind = process.argv[3] || "chromium",
  out = process.argv[4] || "screenshots/gpu145-live";
fs.mkdirSync(out, { recursive: true });
const browser = await (kind === "firefox" ? firefox : chromium).launch(
  kind === "firefox" ? { headless: true } : { channel: "msedge", headless: true },
);
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }),
    errors = [],
    externalWarnings = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") {
      const text = m.text();
      if (
        text.includes("Cookie “grok_device_id” has been rejected") &&
        text.includes("https://grok.com/grok-app-builder/extensions.js")
      )
        externalWarnings.push(text);
      else errors.push(text);
    }
  });
  await p.addInitScript(() => {
    window.__qaStarts = [];
    window.__qaPanners = [];
    window.__qaContexts = [];
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(...args) {
        super(...args);
        __qaContexts.push(this);
      }
      createPanner() {
        const p = super.createPanner();
        __qaPanners.push(p);
        return p;
      }
      createBufferSource() {
        const n = super.createBufferSource(),
          start = n.start.bind(n),
          stop = n.stop.bind(n);
        let record;
        n.start = (...args) => {
          record = {
            duration: n.buffer?.duration,
            channels: n.buffer?.numberOfChannels,
            offset: args[1] || 0,
            stopped: false,
          };
          __qaStarts.push(record);
          start(...args);
        };
        n.stop = (...args) => {
          if (record) record.stopped = true;
          return stop(...args);
        };
        return n;
      }
    };
  });
  await p.goto(url.href);
  await p.waitForFunction(() => window.__sever?.bootReady, {}, { timeout: 120000 });
  await p.waitForTimeout(1200); // Let the existing boot-curtain fade finish.
  await p.screenshot({ path: path.join(out, "desktop-title.png") });
  await p.getByRole("button", { name: /Boss/i }).first().click();
  const steps = [];
  for (const phase of ["rest", "singleWindup", "doubleWindup", "consumeOpen"]) {
    const s = await p.evaluate((phase) => {
      const e = __sever;
      e.renderer.setAnimationLoop(null);
      e.testInvincible = true;
      e.mastermind.elapsed = 24;
      // Use the real encounter's available phases; a rest phase naturally starts the next move.
      const name =
        phase === "singleWindup" ? "single" : phase === "doubleWindup" ? "double" : phase;
      if (name === "single" || name === "double") {
        e.bossEncounter.sides = name === "double" ? [0, 1] : [0];
        e.bossEncounter.enter("wind");
      } else e.bossEncounter.enter(name);
      const before = e.mastermind.head.position.clone();
      e.mastermind.head.getWorldPosition(before);
      const poses = [];
      const frames =
        name === "single" || name === "double" ? 330 : name === "consumeOpen" ? 240 : 60;
      for (let i = 0; i < frames; i++) {
        // Consume uses the active wall-time clock outside fixed physics.
        if (e.bossEncounter.consumeElapsed !== null) e.bossEncounter.advanceConsume(1 / 60);
        e.fixed(1 / 60, 0, 0);
        e.present(1 / 60);
        e.draw();
        if (i % 30 === 0) poses.push(e.mastermind.upperArms.map((a) => a.matrixWorld.toArray()));
      }
      const after = before.clone();
      e.mastermind.head.getWorldPosition(after);
      return {
        requested: phase,
        phase: e.bossEncounter.phase,
        crashed: e.crashed,
        headMoved: before.distanceTo(after),
        armPoses: new Set(poses.map((p) => JSON.stringify(p))).size,
        calls: e.frameDrawCalls,
        programs: e.renderer.info.programs.length,
        lights: e.lightBank.length,
      };
    }, phase);
    steps.push(s);
    assert.equal(s.crashed, false);
    if (phase.includes("Windup")) {
      assert.ok(s.armPoses > 1);
      assert.equal(s.phase, "exposed");
    }
    if (phase === "consumeOpen") assert.equal(s.phase, "consume");
    await p.screenshot({ path: path.join(out, phase + ".png") });
  }
  const audio = await p.evaluate(() => {
    const e = __sever;
    const voice = __qaStarts.filter((s) => s.channels === 1 && s.duration > 5);
    const pan = __qaPanners.find((p) => p.refDistance === 30);
    const head = e.mastermind.head.position.clone();
    e.mastermind.head.getWorldPosition(head);
    const position = pan?.positionX
      ? [pan.positionX.value, pan.positionY.value, pan.positionZ.value]
      : null;
    const before = voice.length;
    e.pause();
    const stopped = voice.at(-1)?.stopped;
    e.resume();
    e.present(0);
    return {
      contexts: __qaContexts.map((c) => ({
        state: c.state,
        legacyListener: !c.listener.positionX,
      })),
      voiceCount: before,
      duration: voice.at(-1)?.duration,
      stopped,
      head: head.toArray(),
      position,
    };
  });
  assert.ok(audio.voiceCount >= 1, "consume voice started");
  assert.ok(audio.stopped, "pause stops consume voice");
  const live = [];
  for (const mode of ["crowd", "consume"]) {
    await p.evaluate((mode) => {
      const e = __sever;
      // Performance-only capture: headless pointer-lock loss must not turn a
      // six-second combat sample into a paused menu. Pause/audio was checked above.
      window.__qaPause = e.pause;
      window.__qaTryLock = e.tryLock;
      e.pause = () => {};
      e.tryLock = () => {};
      if (mode === "crowd") {
        e.startTest();
        for (let i = 0; i < 7; i++)
          e.spawnEnemy(
            ["epsilon", "beta", "delta", "gamma"][i % 4],
            Math.sin(i) * 9,
            Math.cos(i) * 9,
          );
      } else {
        e.startBoss();
        e.mastermind.elapsed = 24;
        e.bossEncounter.enter("consumeOpen");
      }
      e.testInvincible = true;
      // Manual pose probes above intentionally block wall time. Start a fresh
      // measurement clock so that setup is not reported as a two-second game hitch.
      e.timer.reset();
      e.performanceGap = true;
      e.acc = 0;
      e.performanceCapture.reset();
      e.renderer.setAnimationLoop(() => e.frame());
    }, mode);
    await p.waitForTimeout(6000);
    const sample = await p.evaluate(() => {
      const e = __sever;
      e.renderer.setAnimationLoop(null);
      e.pause = window.__qaPause;
      e.tryLock = window.__qaTryLock;
      return {
        ...e.performanceCapture.snapshot(),
        screen: e.screen,
        scale: e.renderGovernor.scale,
        crashed: e.crashed,
      };
    });
    assert.ok(sample.samples > 60);
    assert.equal(sample.crashed, false);
    live.push({ mode, ...sample });
  }
  const focus = await p.evaluate(() => {
    const e = __sever;
    e.startTest();
    e.kitGamma(e.player);
    e.spawnEnemy("beta", 2, 7);
    e.spawnEnemy("delta", -2, 8);
    const tests = [];
    for (const smaa of [false, true])
      for (const dof of [false, true])
        for (const settings of [
          { size: 2.5, softness: 5, blur: 28 },
          { size: 14, softness: 40, blur: 4 },
        ]) {
          e.smaaOn = smaa;
          e.dofOn = dof;
          e.focusGlobe = settings;
          for (let i = 0; i < 20; i++) {
            e.fixed(1 / 60, 0, 0);
            e.present(1 / 60);
            e.draw();
          }
          tests.push({ smaa, dof, settings, crashed: e.crashed });
        }
    e.focusGlobe = { size: 3.5, softness: 18, blur: 18 };
    e.smaaOn = false;
    e.dofOn = true;
    e.draw();
    const warmed = e.renderer.info.memory;
    const resources = { ...warmed };
    for (let i = 0; i < 100; i++) {
      e.fixed(1 / 60, 0, 0);
      e.present(1 / 60);
      e.draw();
    }
    return { tests, resources, after: { ...e.renderer.info.memory } };
  });
  assert.ok(focus.tests.every((t) => !t.crashed));
  await p.screenshot({ path: path.join(out, "desktop-crowd.png") });
  await p.evaluate(() => __sever.toTitle());
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    __sever.resize();
    __sever.present(0);
    __sever.draw();
  });
  await p.screenshot({ path: path.join(out, "mobile-title.png") });
  const mobile = await p.evaluate(() => ({
    width: innerWidth,
    scroll: document.documentElement.scrollWidth,
    canvas: [__sever.canvas.width, __sever.canvas.height],
    crashed: __sever.crashed,
  }));
  assert.equal(mobile.crashed, false);
  assert.ok(mobile.scroll <= mobile.width);
  fs.writeFileSync(
    path.join(out, "results.json"),
    JSON.stringify({ kind, steps, audio, focus, live, mobile, errors, externalWarnings }, null, 2),
  );
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ kind, steps, audio, live, mobile, errors, externalWarnings }));
} finally {
  await browser.close();
}
