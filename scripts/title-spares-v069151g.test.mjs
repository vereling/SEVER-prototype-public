import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync("src/game/engine.ts", "utf8");

function method(name) {
  const start = engine.indexOf(`private ${name}(`);
  assert.ok(start >= 0, name);
  const next = engine.indexOf("\n  private ", start + 10);
  return engine.slice(start, next);
}

test("title spares are built before the first frame and a death does not build", () => {
  assert.match(engine, /private titleSpares: Unit\[\] = \[\]/);
  assert.match(method("stockTitleSpares"), /"alpha"/);
  assert.match(method("stockTitleSpares"), /"zeta"/);
  assert.match(method("tickTitleBrawl"), /if \(!this\.titleDeath\) this\.titleFill\(\)/);
  for (const kill of ["finishEnemyAsChest", "scrapHusk", "killUnit"]) {
    assert.equal(method(kill).includes("titleFill"), false);
    assert.match(method(kill), /this\.titleDeath = true/);
  }
  assert.match(method("titleFill"), /this\.takeTitleSpare\(kind\)/);
});
