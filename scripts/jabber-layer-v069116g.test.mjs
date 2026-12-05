import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("neon room supersedes valley rumble while bolts and jabber holds stay unchanged", () => {
  const audio = readFileSync(new URL("../src/game/audio.ts", import.meta.url), "utf8");
  const engine = readFileSync(new URL("../src/game/engine.ts", import.meta.url), "utf8");
  assert.match(audio, /REVERB_RETURN_GAIN = 0\.65/); // 134d replaces the old dark valley wash.
  assert.match(audio, /laserZap\(\) \{\n\s*if \(!this\.open\(\)\) return;\n\s*this\.burst\("bandpass", 2200, 0\.7, 0\.76/);
  assert.match(audio, /this\.tone\("square", 880, 0\.16, 0\.1, 0\.3\)/);
  assert.match(audio, /this\.tone\("sine", 110, 0\.44, 0\.16, 0\.45\)/);
  assert.equal(engine.includes('gameAudio.at(pos.x, pos.y, pos.z).weaponHit("jabber")'), true);
  assert.equal(engine.includes("arm.hold = 1.44"), true);
  assert.equal(engine.includes('dump ? ["hammer", "jabber"]'), true);
});
