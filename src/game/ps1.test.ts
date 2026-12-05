import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BLOOM_RENDER_SCALE, bloomBufferSize, crunchSize, SKATE_LIGHTS, BUSTER_LIGHTS } from "./ps1.ts";

describe("v0.43.1 native pit", () => {
  it("fills the window instead of crunching to 480p", () => {
    const s = crunchSize(1920, 1080);
    assert.equal(s.h, 1080);
    assert.equal(s.w, 1920);
    const tall = crunchSize(800, 600);
    assert.equal(tall.w, 800);
    assert.equal(tall.h, 600);
    assert.ok(s.w > 600);
  });
  it("keeps the native scene while scaling bloom's internal buffers", () => {
    assert.equal(BLOOM_RENDER_SCALE, 0.5);
    assert.deepEqual(bloomBufferSize(1920, 1080), { width: 960, height: 540 });
    assert.deepEqual(bloomBufferSize(1, 1), { width: 1, height: 1 });
  });
  it("keeps skate lamps on and buster lamps off", () => {
    assert.equal(SKATE_LIGHTS, true);
    assert.equal(BUSTER_LIGHTS, false);
  });
  it("does not patch a shared snap shader", async () => {
    const src = await import("node:fs/promises").then((fs) => fs.readFile(new URL("./ps1.ts", import.meta.url), "utf8"));
    assert.equal(src.includes("onBeforeCompile"), false);
    assert.equal(src.includes("customProgramCacheKey"), false);
    assert.equal(src.includes("UnrealBloomPass"), true);
    assert.equal(src.includes("grateAlpha"), true);
    assert.equal(src.includes("ClampToEdgeWrapping"), true);
    assert.equal(src.includes("54, 54"), false);
    assert.equal(src.includes("fillRect(16, 16, 40, 40)"), false);
    assert.equal(src.includes("makeHatchPass"), false);
    assert.equal(src.includes("export function cel"), true);
    assert.equal(src.includes("posterPhong"), false);
    assert.equal(src.includes("inkPhong"), false);
    assert.equal(src.includes("export const lambert = phong"), true);
  });
  it("punches the grate opaque so beams depth-test in front", async () => {
    const src = await import("node:fs/promises").then((fs) => fs.readFile(new URL("./arena.ts", import.meta.url), "utf8"));
    assert.equal(src.includes("alphaTest: 0.45"), true);
    assert.equal(src.includes("transparent: false"), true);
    assert.equal(src.includes("transparent: true,\n    alphaTest"), false);
  });
});
