import test from "node:test";
import assert from "node:assert/strict";
import { gameModule } from "./game-test-support.mjs";

const { GameAudio } = gameModule("audio.ts");

test("hammer spin tick is 4× gain with the original swing's timbre and spatial voice scope", () => {
  const gameAudio = new GameAudio();
  const calls = [];
  gameAudio.open = () => { calls.push("open"); return true; };
  gameAudio.burst = (...args) => calls.push(args);
  gameAudio.close = () => calls.push("close");
  gameAudio.swing();
  gameAudio.hammerSpinTick();
  assert.deepEqual(calls, [
    "open", ["bandpass", 520, 0.7, 0.2, 0.1, 0.95], "close",
    "open", ["bandpass", 520, 0.7, 0.8, 0.1, 0.95], "close",
  ]);
  gameAudio.open = () => false;
  gameAudio.hammerSpinTick();
  assert.equal(calls.length, 6, "unavailable or muted audio opens no voice");
});
