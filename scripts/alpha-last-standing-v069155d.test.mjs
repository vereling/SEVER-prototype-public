import assert from "node:assert/strict";
import test from "node:test";
import { engineMethods } from "./game-test-support.mjs";

const Probe = engineMethods(["onlyAlphasLeft", "alphaWantsFight", "controlAlphaScav"]);
const unit = (kind, alive = true) => ({ kind, alive, left:{kind:"idle"}, right:{kind:"idle"}, leftKick:{kind:"idle"}, rightKick:{kind:"idle"}, stun: 0, knockT: 0, downT: 0, getupT: 0 });
const alpha = unit("alpha");
const otherAlphas = [unit("alpha"), unit("alpha"), unit("alpha")];
function fixture(enemies, screen = "playing", bossMode = false) {
  const game = Object.assign(new Probe(), { enemies, screen, bossMode, player: {left: {}, right: {}} });
  game.otherEnemies = (e) => enemies.filter((u) => u !== e && u.alive).length;
  return game;
}

test("an Alpha-only enemy roster attacks and skips the loot decision at any group size", () => {
  for (const enemies of [[alpha], [alpha, ...otherAlphas], [alpha, ...otherAlphas, unit("beta", false)]]) {
    const g = fixture(enemies);
    assert.equal(g.onlyAlphasLeft(alpha), true);
    assert.equal(g.alphaWantsFight(alpha), true);
    g.scavTarget = () => assert.fail("last Alphas should prioritize attacking, not loot");
    assert.equal(g.controlAlphaScav(alpha, 1/60, 0, 1, 3), false);
  }
});

test("a surviving non-Alpha preserves the stock mixed-roster decision until it falls", () => {
  const beta = unit("beta");
  const g = fixture([alpha, ...otherAlphas, beta]);
  assert.equal(g.onlyAlphasLeft(alpha), false);
  assert.equal(g.alphaWantsFight(alpha), false);
  let looked = false;
  g.scavTarget = () => { looked = true; return null; };
  g.controlAlphaScav(alpha, 1/60, 0, 1, 3);
  assert.equal(looked, true);
  beta.alive = false;
  assert.equal(g.onlyAlphasLeft(alpha), true);
  assert.equal(g.alphaWantsFight(alpha), true);
});

test("title, boss scripting, and a lone non-Alpha do not take the new branch", () => {
  assert.equal(fixture([alpha], "title").onlyAlphasLeft(alpha), false);
  assert.equal(fixture([alpha], "playing", true).onlyAlphasLeft(alpha), false);
  const beta = unit("beta");
  assert.equal(fixture([beta]).onlyAlphasLeft(beta), false);
});
