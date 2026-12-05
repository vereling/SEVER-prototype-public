// Local-only, same-frame renderer A/B. This is not a target-hardware certification.
// node scripts/profile-render.mjs http://127.0.0.1:PORT screenshots/performance-144c
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
const target = new URL(process.argv[2] || "http://127.0.0.1:8134/");
if (target.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(target.hostname))
  throw Error("Use a local preview URL");
target.searchParams.set("renderProbe", "1");
const out = path.resolve(process.argv[3] || "screenshots/performance-144c");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 2560, height: 1600 },
      deviceScaleFactor: 1,
    });
    let errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(() => {
      let seed = 144;
      Math.random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
    });
    await page.goto(target.href);
    await page.waitForFunction(() => window.__sever?.bootReady, {}, { timeout: 90000 });
    const results = [];
    for (const mode of ["title", "crowd", "boss"]) {
      const result = await page.evaluate(async (mode) => {
        const e = __sever;
        e.renderer.setAnimationLoop(null);
        e.renderGovernor.sample = () => false;
        e.timer.getElapsed = () => 20;
        e.titleCurtain = 0;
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
        const gl = e.renderer.getContext(),
          ext = gl.getExtension("EXT_disjoint_timer_query_webgl2"),
          n = e.canvas.width * e.canvas.height * 4;
        const a = new Uint8Array(n),
          b = new Uint8Array(n),
          render = (on) => {
            e.opaqueBatches.enabled = on;
            e.renderScene();
          };
        // Freeze presentation, simulation and all effect uniforms. Compare the same
        // composer input twice; only the renderer batching switch changes.
        for (let i = 0; i < 5; i++) {
          render(false);
          render(true);
        }
        render(false);
        gl.readPixels(0, 0, e.canvas.width, e.canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, a);
        render(true);
        gl.readPixels(0, 0, e.canvas.width, e.canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, b);
        let changed = 0,
          large = 0,
          total = 0,
          max = 0;
        for (let i = 0; i < n; i += 4) {
          let d = 0;
          for (let j = 0; j < 3; j++) {
            const v = Math.abs(a[i + j] - b[i + j]);
            total += v;
            d = Math.max(d, v);
          }
          if (d) changed++;
          if (d > 4) large++;
          max = Math.max(max, d);
        }
        const times = { off: [], on: [] },
          gpu = { off: [], on: [] },
          calls = {},
          tris = {};
        let pending = [];
        for (let block = 0; block < 8; block++) {
          const on = block % 2 === 1,
            k = on ? "on" : "off";
          for (let i = 0; i < 25; i++) {
            await new Promise(requestAnimationFrame);
            e.renderer.info.autoReset = false;
            e.renderer.info.reset();
            const q = ext ? gl.createQuery() : null;
            if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
            const t = performance.now();
            render(on);
            times[k].push(performance.now() - t);
            if (q) {
              gl.endQuery(ext.TIME_ELAPSED_EXT);
              pending.push({ q, k });
            }
            calls[k] = e.renderer.info.render.calls;
            tris[k] = e.renderer.info.render.triangles;
            while (
              pending.length &&
              gl.getQueryParameter(pending[0].q, gl.QUERY_RESULT_AVAILABLE)
            ) {
              const { q, k } = pending.shift();
              if (!gl.getParameter(ext.GPU_DISJOINT_EXT))
                gpu[k].push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
              gl.deleteQuery(q);
            }
          }
        }
        for (let i = 0; i < 30 && pending.length; i++) {
          await new Promise(requestAnimationFrame);
          while (pending.length && gl.getQueryParameter(pending[0].q, gl.QUERY_RESULT_AVAILABLE)) {
            const { q, k } = pending.shift();
            if (!gl.getParameter(ext.GPU_DISJOINT_EXT))
              gpu[k].push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
            gl.deleteQuery(q);
          }
        }
        for (const { q } of pending) gl.deleteQuery(q);
        e.renderer.info.autoReset = true;
        e.opaqueBatches.enabled = true;
        const stats = (x) => {
          const a = x.slice(5).sort((a, b) => a - b);
          return { median: a[Math.floor(a.length / 2)], p95: a[Math.floor(a.length * 0.95)] };
        };
        return {
          mode,
          calls,
          tris,
          sourceCount: e.opaqueBatches.sourceCount,
          batchCount: e.opaqueBatches.batchCount,
          cpu: { off: stats(times.off), on: stats(times.on) },
          gpu: { off: stats(gpu.off), on: stats(gpu.on) },
          pixels: { changed, large, max, mean: total / ((n / 4) * 3), total: n / 4 },
        };
      }, mode);
      results.push(result);
      console.log(JSON.stringify(result));
      await page.screenshot({ path: path.join(out, mode + ".png") });
    }
    fs.writeFileSync(path.join(out, "results.json"), JSON.stringify({ results, errors }, null, 2));
    console.log({ errors });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
