import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("current instructions agree on Buster arms, side swaps and eject, without a stale laser tripwire", () => {
  const agents = read("AGENTS.project.md");
  const handoff = read("AI_HANDOFF.md");
  const decisions = read("DECISIONS.md").split("## Current gameplay contract")[1]?.split("## Decision history")[0];
  assert.ok(decisions, "current gameplay contract must be separate from historical decisions");
  for (const [name, text] of Object.entries({ agents, handoff, decisions })) {
    assert.match(text, /Buster arm/i, name);
    assert.match(text, /LMB\/RMB/, name);
    assert.match(text, /Q swaps left and E swaps right/i, name);
    assert.match(text, /Left Ctrl\/Z\/X\/C\/F\/R are hold-to-eject/i, name);
    assert.doesNotMatch(text, /Q chest laser|Q laser capability comes from a compatible stolen chest\/torso/, name);
  }
  const engine = read("src/game/engine.ts");
  assert.doesNotMatch(engine, /Hold E {2}graft head/);
  assert.match(engine, /restoreHead\(/);
  const lookbook = read("src/game/lookbook.ts");
  assert.match(lookbook, /Save applies parts\/hold to new pit spawns/);
  const garage = read("src/game/garage.ts");
  assert.doesNotMatch(garage, /from "\.\/lookbook\/beta\.json"/);
  assert.doesNotMatch(engine, /from "\.\/lookbook\/beta\.json"/);
});
