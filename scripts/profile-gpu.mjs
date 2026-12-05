// Isolated local per-pass benchmark. Chromium and Firefox; no remote upload.
import fs from "node:fs";
import { chromium, firefox } from "playwright";
const target = new URL(process.argv[2] || "http://127.0.0.1:8136/");
if (target.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(target.hostname))
  throw Error("Local preview required");
target.searchParams.set("renderProbe", "1");
const browserName = process.argv[3] || "chromium",
  out = process.argv[4] || "gpu-profile.json";
const browser = await (browserName === "firefox" ? firefox : chromium).launch(
  browserName === "firefox" ? { headless: true } : { channel: "msedge", headless: true },
);
try {
  const p = await browser.newPage({
      viewport: { width: 2560, height: 1600 },
      deviceScaleFactor: 1,
    }),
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
    let s = 145;
    Math.random = () => {
      s = (1664525 * s + 1013904223) >>> 0;
      return s / 4294967296;
    };
  });
  await p.goto(target.href);
  await p.waitForFunction(() => window.__sever?.bootReady, {}, { timeout: 120000 });
  const data = await p.evaluate(async () => {
    const e = window.__sever,
      gl = e.renderer.getContext(),
      ext = gl.getExtension("EXT_disjoint_timer_query_webgl2"),
      debug = gl.getExtension("WEBGL_debug_renderer_info");
    const info = {
      renderer: debug
        ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER),
      userAgent: navigator.userAgent,
      buffer: [e.canvas.width, e.canvas.height],
      gpuTimer: !!ext,
    };
    e.renderer.setAnimationLoop(null);
    e.renderGovernor.sample = () => false;
    e.timer.getElapsed = () => 20;
    e.titleCurtain = 0;
    // Frozen renderer measurement: the manually advanced consume phase must not
    // start a real-time audio clock. Live audio is checked separately.
    e.syncBossConsumeAudio = () => {};
    const results = [];
    const pct = (a, p) => {
      a.sort((a, b) => a - b);
      return a.length ? a[Math.ceil(a.length * p) - 1] : null;
    };
    for (const mode of ["title", "crowd", "boss"]) {
      if (mode === "crowd") {
        e.startTest();
        for (let i = 0; i < 7; i++)
          e.spawnEnemy(
            ["delta", "gamma", "beta", "epsilon"][i % 4],
            Math.sin(i) * 9,
            Math.cos(i) * 9,
          );
      }
      if (mode === "boss") {
        e.startBoss();
        e.mastermind.elapsed = 24;
        e.bossEncounter.enter("consume");
        e.bossEncounter.time = 5;
      }
      for (let i = 0; i < 120; i++) {
        e.fixed(1 / 60, 0, 0);
        e.present(1 / 60);
      }
      e.draw();
      const passes = e.composer.passes,
        stats = passes.map((x, i) => ({
          name: ["arena", "boss and mist", "SMAA", "focus", "bloom"][i] || x.constructor.name,
          cpu: [],
          gpu: [],
        })),
        pending = [];
      let collect = false;
      const originals = passes.map((x) => x.render);
      for (let k = 0; k < passes.length; k++) {
        passes[k].render = function (...args) {
          if (!collect) return originals[k].apply(this, args);
          const q = ext ? gl.createQuery() : null;
          if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
          const t = performance.now();
          try {
            return originals[k].apply(this, args);
          } finally {
            stats[k].cpu.push(performance.now() - t);
            if (q) {
              gl.endQuery(ext.TIME_ELAPSED_EXT);
              pending.push({ q, k });
            }
          }
        };
      }
      const times = [],
        intervals = [];
      let last = 0;
      for (let i = 0; i < 80; i++) {
        const now = await new Promise(requestAnimationFrame);
        if (last && collect) intervals.push(now - last);
        last = now;
        collect = i >= 10;
        const t = performance.now();
        e.renderScene();
        if (collect) times.push(performance.now() - t);
        while (pending.length && gl.getQueryParameter(pending[0].q, gl.QUERY_RESULT_AVAILABLE)) {
          const { q, k } = pending.shift();
          if (!gl.getParameter(ext.GPU_DISJOINT_EXT))
            stats[k].gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
          gl.deleteQuery(q);
        }
      }
      for (let i = 0; i < 40 && pending.length; i++) {
        await new Promise(requestAnimationFrame);
        while (pending.length && gl.getQueryParameter(pending[0].q, gl.QUERY_RESULT_AVAILABLE)) {
          const { q, k } = pending.shift();
          if (!gl.getParameter(ext.GPU_DISJOINT_EXT))
            stats[k].gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
          gl.deleteQuery(q);
        }
      }
      for (const { q } of pending) gl.deleteQuery(q);
      passes.forEach((x, k) => (x.render = originals[k]));
      results.push({
        mode,
        cpuMedian: pct(times, 0.5),
        cpuP95: pct(times, 0.95),
        frameMedian: pct(intervals, 0.5),
        frameP95: pct(intervals, 0.95),
        stages: stats.map((s) => ({
          name: s.name,
          cpuMedian: pct(s.cpu, 0.5),
          gpuMedian: pct(s.gpu, 0.5),
          gpuP95: pct(s.gpu, 0.95),
          samples: s.gpu.length,
        })),
        programs: e.renderer.info.programs.length,
        crashed: e.crashed,
      });
    }
    return { info, results };
  });
  fs.writeFileSync(out, JSON.stringify({ ...data, errors, externalWarnings }, null, 2));
  console.log(JSON.stringify({ ...data, errors, externalWarnings }));
  if (errors.length || data.results.some((r) => r.crashed))
    throw Error("Renderer failed; see profile output");
} finally {
  await browser.close();
}
