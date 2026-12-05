// Frozen, same-scene factorial A/B. Counterbalanced blocks reduce order/clock bias.
// GPU time excludes simulation/UI. No remote uploads.
import fs from "node:fs";
import path from "node:path";
import { chromium, firefox } from "playwright";
const url = new URL(process.argv[2] || "http://127.0.0.1:8142/");
if (url.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(url.hostname))
  throw Error("Local preview only");
url.searchParams.set("renderProbe", "1");
url.searchParams.delete("gpu");
const out = process.argv[3] || "screenshots/gpu145";
fs.mkdirSync(out, { recursive: true });
const browserName = process.argv[4] || "chromium";
const b = await (browserName === "firefox" ? firefox : chromium).launch(
  browserName === "firefox" ? { headless: true } : { channel: "msedge", headless: true },
);
try {
  const p = await b.newPage({ viewport: { width: 2560, height: 1600 }, deviceScaleFactor: 1 }),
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
  await p.goto(url.href);
  await p.waitForFunction(() => window.__sever?.bootReady, {}, { timeout: 120000 });
  const results = [];
  for (const mode of ["title", "crowd", "boss"]) {
    await p.evaluate((mode) => {
      const e = __sever;
      e.renderer.setAnimationLoop(null);
      e.renderGovernor.sample = () => false;
      e.timer.getElapsed = () => 20;
      e.titleCurtain = 0;
      e.syncBossConsumeAudio = () => {};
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
    }, mode);
    const result = await p.evaluate(async (mode) => {
      const e = __sever,
        gl = e.renderer.getContext(),
        ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      const variants = ["reference", "lighting", "focus", "optimized"];
      const stats = Object.fromEntries(
        variants.map((v) => [v, { cpu: [], gpu: [], completed: [], calls: 0 }]),
      );
      const materials = new Set();
      e.scene.traverse((o) => {
        for (const m of Array.isArray(o.material) ? o.material : [o.material])
          if (m) materials.add(m);
      });
      window.__applyGpuVariant = (v) => {
        e.dofPass.reference = v === "reference" || v === "lighting";
        const ref = v === "reference" || v === "focus";
        for (const m of materials) {
          const old = !!m.defines?.SEVER_REFERENCE_LIGHTING;
          if (old === ref) continue;
          m.defines ??= {};
          if (ref) m.defines.SEVER_REFERENCE_LIGHTING = 1;
          else delete m.defines.SEVER_REFERENCE_LIGHTING;
          m.needsUpdate = true;
        }
      };
      for (const v of variants) {
        __applyGpuVariant(v);
        for (let i = 0; i < 8; i++) {
          e.renderScene();
          await new Promise(requestAnimationFrame);
        }
        gl.finish();
      }
      for (let block = 0; block < 4; block++)
        for (let n = 0; n < 4; n++) {
          const v = variants[(block % 2 ? 3 - n + block : n + block) % 4];
          __applyGpuVariant(v);
          for (let i = 0; i < 4; i++) {
            e.renderScene();
            await new Promise(requestAnimationFrame);
          }
          gl.finish();
          const pending = [];
          for (let i = 0; i < 40; i++) {
            await new Promise(requestAnimationFrame);
            const q = ext ? gl.createQuery() : null;
            if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
            const t = performance.now();
            e.renderer.info.autoReset = false;
            e.renderer.info.reset();
            e.renderScene();
            stats[v].cpu.push(performance.now() - t);
            stats[v].calls = e.renderer.info.render.calls;
            if (q) {
              gl.endQuery(ext.TIME_ELAPSED_EXT);
              pending.push(q);
            }
            gl.finish();
            stats[v].completed.push(performance.now() - t);
          }
          gl.finish();
          for (const q of pending) {
            if (!gl.getParameter(ext.GPU_DISJOINT_EXT))
              stats[v].gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
            gl.deleteQuery(q);
          }
        }
      const pixels = [];
      for (const v of ["reference", "optimized"]) {
        __applyGpuVariant(v);
        e.renderScene();
        const a = new Uint8Array(e.canvas.width * e.canvas.height * 4);
        gl.readPixels(0, 0, e.canvas.width, e.canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, a);
        pixels.push(a);
      }
      let sum = 0,
        max = 0,
        above8 = 0;
      for (let i = 0; i < pixels[0].length; i += 4) {
        let d = 0;
        for (let j = 0; j < 3; j++) {
          const a = Math.abs(pixels[0][i + j] - pixels[1][i + j]);
          sum += a;
          d = Math.max(d, a);
        }
        max = Math.max(max, d);
        if (d > 8) above8++;
      }
      const pct = (a, p) => a.sort((a, b) => a - b)[Math.ceil(a.length * p) - 1] ?? null;
      return {
        mode,
        userAgent: navigator.userAgent,
        variants: Object.fromEntries(
          variants.map((v) => [
            v,
            {
              cpuMedian: pct(stats[v].cpu, 0.5),
              cpuP95: pct(stats[v].cpu, 0.95),
              completedMedian: pct(stats[v].completed, 0.5),
              completedP95: pct(stats[v].completed, 0.95),
              gpuMedian: pct(stats[v].gpu, 0.5),
              gpuP95: pct(stats[v].gpu, 0.95),
              samples: stats[v].gpu.length,
              calls: stats[v].calls,
            },
          ]),
        ),
        difference: {
          meanRGB8: sum / ((pixels[0].length / 4) * 3),
          percentAbove8: (above8 / (pixels[0].length / 4)) * 100,
          max,
        },
        buffer: [e.canvas.width, e.canvas.height],
      };
    }, mode);
    for (const v of ["reference", "optimized"]) {
      await p.evaluate((v) => {
        __applyGpuVariant(v);
        __sever.renderScene();
      }, v);
      await p.screenshot({ path: path.join(out, mode + "-" + v + ".png") });
    }
    results.push(result);
    console.log(JSON.stringify(result));
  }
  fs.writeFileSync(
    path.join(out, "results.json"),
    JSON.stringify({ results, errors, externalWarnings }, null, 2),
  );
  if (errors.length) throw Error("Rendering errors: " + errors.length + "; see results.json");
} finally {
  await b.close();
}
