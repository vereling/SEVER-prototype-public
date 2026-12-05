import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ACTION_ROWS, FACTORY, applyBind, labelAction, loadBinds, parseBinds, saveBinds, defaultBinds } from "./binds.ts";

describe("binds", { concurrency: false }, () => {
  it("loads factory when empty", () => {
    const b = parseBinds(null);
    assert.equal(labelAction(b, "leftArm").includes("LMB"), true);
    assert.equal(labelAction(b, "leftArm").includes("LT / L2"), true);
    assert.equal(labelAction(b, "rightArm").includes("RT / R2"), true);
    assert.equal(labelAction(b, "roll").includes("A / Cross"), true);
    assert.equal(labelAction(b, "sprint").includes("LS / L3"), true);
    assert.equal(labelAction(b, "swap").includes("E"), true);
    assert.equal(labelAction(b, "swap").includes("RB / R1"), true);
    assert.equal(labelAction(b, "swapLeft").includes("Q"), true);
    assert.equal(labelAction(b, "swapLeft").includes("LB / L1"), true);
    assert.equal(labelAction(b, "eject").startsWith("R / F / C / X / Z / Ctrl"), true);
    assert.equal(labelAction(b, "eject").includes("Q"), false);
    assert.equal(labelAction(b, "eject").includes("RS / R3"), true);
    assert.equal(ACTION_ROWS.length, 12);
  });
  it("keeps a saved bind as the next default", () => {
    const saved = parseBinds(JSON.stringify({ roll: [{ kind: "key", code: "KeyC" }] }));
    assert.equal(labelAction(saved, "roll"), "C");
    assert.equal(labelAction(saved, "eject").includes("Ctrl"), true);
  });
  it("steals a bind from the previous action", () => {
    const next = applyBind(FACTORY, "swap", { kind: "key", code: "KeyQ" });
    assert.equal(labelAction(next, "swap").includes("Q"), true);
    assert.equal(labelAction(next, "swapLeft").includes("Q"), false);
  });
  it("will not leave pause empty", () => {
    let b = FACTORY;
    for (const bind of FACTORY.pause) {
      b = applyBind(b, "roll", bind);
    }
    assert.ok(b.pause.length > 0);
  });
  it("promotes a save to the live default", () => {
    const next = applyBind(FACTORY, "roll", { kind: "key", code: "KeyC" });
    saveBinds(next);
    assert.equal(labelAction(parseBinds(null), "roll").includes("C"), true);
    assert.equal(labelAction(defaultBinds(), "roll").includes("C"), true);
    saveBinds(FACTORY);
  });
  it("upgrades an untouched old factory and keeps a custom bind", () => {
    const memory = new Map<string, string>();
    const store = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
      removeItem: (key: string) => { memory.delete(key); },
      clear: () => memory.clear(),
      key: () => null,
      length: 0,
    };
    Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: store, configurable: true });
    memory.set("sever-binds", JSON.stringify({
      leftArm: [{ kind: "mouse", button: 0 }, { kind: "pad", button: 0 }],
      rightArm: [{ kind: "mouse", button: 2 }, { kind: "pad", button: 2 }, { kind: "pad", button: 7 }],
      roll: [{ kind: "key", code: "Space" }, { kind: "pad", button: 1 }],
      sprint: [{ kind: "key", code: "ShiftLeft" }, { kind: "key", code: "ShiftRight" }],
      swap: [{ kind: "key", code: "KeyE" }, { kind: "pad", button: 4 }],
      eject: [{ kind: "key", code: "KeyQ" }, { kind: "pad", button: 5 }],
    }));
    const upgraded = loadBinds();
    assert.equal(labelAction(upgraded, "eject").includes("RS / R3"), true);
    assert.equal(labelAction(upgraded, "leftArm").includes("LT / L2"), true);
    memory.set("sever-binds", JSON.stringify({ roll: [{ kind: "key", code: "KeyV" }] }));
    const custom = loadBinds();
    assert.equal(labelAction(custom, "roll"), "V");
    assert.equal(labelAction(custom, "eject").includes("RS / R3"), true);
    saveBinds(FACTORY);
  });
  it("moves an untouched Q and E save onto E, F, and Q", () => {
    const memory = new Map<string, string>();
    const store = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
      removeItem: (key: string) => { memory.delete(key); },
      clear: () => memory.clear(),
      key: () => null,
      length: 0,
    };
    Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: store, configurable: true });
    const old = {
      swap: [{ kind: "key", code: "KeyE" }, { kind: "pad", button: 5 }],
      swapLeft: [{ kind: "key", code: "KeyQ" }, { kind: "pad", button: 4 }],
      eject: [...["ControlLeft", "KeyZ", "KeyX", "KeyC", "KeyF", "KeyR"].map((code) => ({ kind: "key" as const, code })), { kind: "pad" as const, button: 11 }],
    };
    memory.set("sever-binds", JSON.stringify(old));
    const next = loadBinds();
    assert.equal(labelAction(next, "swapLeft").includes("Q"), true);
    assert.equal(labelAction(next, "swap").includes("E"), true);
    assert.equal(labelAction(next, "eject").startsWith("R / F / C / X / Z / Ctrl"), true);
    assert.equal(labelAction(next, "eject").includes("Q"), false);
    assert.equal(next.swap.some((b) => b.kind === "pad" && b.button === 5), true);
    assert.equal(next.swapLeft.some((b) => b.kind === "pad" && b.button === 4), true);
    saveBinds(FACTORY);
  });
});
