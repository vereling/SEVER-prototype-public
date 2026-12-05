import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const file = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");

test("the same exact two-line credit appears in first paint, fallback loader and the live title", () => {
  const credit = file("src/game/PrototypeCredit.tsx");
  const root = file("src/routes/__root.tsx");
  const overlay = file("src/game/overlay.tsx");
  assert.match(credit, /<span>A combat prototype for<\/span>\s*<strong>Reckless Roger the Bullet Dodger<\/strong>/);
  assert.match(credit, /className="sever-boot-logo"[^>]*\/>\s*<PrototypeCredit \/>/);
  assert.match(root, /id="sever-boot">\s*<BootBrand \/>/);
  assert.match(overlay, /s\.bootBlack && \(\s*<div[^>]*>\s*<BootBrand \/>/);
  assert.match(overlay, /className="title-logo"[^>]*>[^\n]*<\/h1>\s*<PrototypeCredit \/>/);
  assert.doesNotMatch(overlay.slice(overlay.indexOf("function PauseMenu")), /<PrototypeCredit/);
});
