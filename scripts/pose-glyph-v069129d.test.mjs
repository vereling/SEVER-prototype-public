import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { engineMethods, gameModule } from "./game-test-support.mjs";

// gameModule executes CommonJS production modules, so stub that same loader.
const THREE = createRequire(import.meta.url)("three");
const look = gameModule("lookbook.ts");
const { GlyphTextureCache } = gameModule("glyphs.ts");
const robot = gameModule("robot.ts");

function storageFixture() {
  const previous = globalThis.localStorage, values = new Map();
  let reads = 0;
  const storage = { getItem(key) { reads++; return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); } };
  globalThis.localStorage = storage;
  look.invalidateLocalLookbooks();
  return { values, storage, get reads() { return reads; }, close() {
    globalThis.localStorage = previous; look.invalidateLocalLookbooks();
  } };
}

test("gameplay caches persisted snapshots, not Garage's mutable editing objects", () => {
  const f = storageFixture();
  try {
    const original = look.emptyLookbook("zeta");
    original.shots = [{ id: "old", clip: "jabR", t: 1, joints: {} }];
    look.saveLocal(original);
    const cached = look.loadLocalCached("zeta");
    for (let i = 0; i < 100; i++) assert.equal(look.loadLocalCached("zeta"), cached);
    assert.equal(f.reads, 1, "no storage/JSON work in repeated animation reads");
    const garage = look.loadLocal("zeta");
    garage.shots[0].id = "unsaved";
    assert.equal(cached.shots[0].id, "old");
    assert.notEqual(look.loadLocal("zeta"), garage, "fresh Garage ownership stays intact");
    const revision = look.localLookbookRevision();
    look.saveLocal(garage);
    assert.ok(look.localLookbookRevision() > revision);
    const saved = look.loadLocalCached("zeta");
    assert.equal(saved.shots[0].id, "unsaved");
    garage.shots[0].id = "next-unsaved-edit";
    assert.equal(saved.shots[0].id, "unsaved", "saving does not publish a mutable alias");
    garage.shots = [];
    look.saveLocal(garage);
    assert.deepEqual(look.loadLocalCached("zeta").shots, [], "saved shot deletion invalidates derived revisions");
  } finally { f.close(); }
});

test("missing, invalid and blocked lookbooks are negative-cached but recover after invalidation", () => {
  const f = storageFixture();
  try {
    for (const raw of [undefined, "broken JSON", "{}"] ) {
      f.values.clear();
      if (raw !== undefined) f.values.set(look.lookbookKey("delta"), raw);
      look.invalidateLocalLookbooks("delta");
      const before = f.reads;
      for (let i = 0; i < 100; i++) assert.equal(look.loadLocalCached("delta"), null);
      assert.equal(f.reads - before, 1);
      look.saveLocal(look.emptyLookbook("delta"));
      assert.equal(look.loadLocalCached("delta").kind, "delta");
    }
    const get = f.storage.getItem;
    let blockedReads = 0;
    f.storage.getItem = () => { blockedReads++; throw Error("storage blocked"); };
    look.invalidateLocalLookbooks();
    for (let i = 0; i < 100; i++) assert.equal(look.loadLocalCached("delta"), null);
    assert.equal(blockedReads, 1);
    f.storage.getItem = get;
    look.invalidateLocalLookbooks();
    assert.equal(look.loadLocalCached("delta").kind, "delta");
  } finally { f.close(); }
});

test("a failed save never leaks the unsaved Garage book into gameplay", () => {
  const f = storageFixture();
  try {
    const book = look.emptyLookbook("beta");
    look.saveLocal(book);
    const original = look.loadLocalCached("beta");
    f.storage.setItem = () => { throw Error("quota"); };
    book.hold.shield.arm.rx = 123;
    look.saveLocal(book);
    assert.equal(look.loadLocalCached("beta").hold.shield.arm.rx, original.hold.shield.arm.rx);
  } finally { f.close(); }
});

test("derived gameplay clip caches retain empty results and refresh all cross-caste fallbacks after saves", () => {
  const f = storageFixture();
  const bakedZeta = { ...look.emptyLookbook("zeta"), updatedAt: "2000-01-01T00:00:00Z" };
  const Probe = engineMethods(["syncPoseCache", "dumpShots", "idleShots", "jabShots"], { ...look, bakedZeta });
  const e = Object.assign(new Probe(), { poseRevision: -1, dumpShotCache: new Map(), idleShotCache: null, jabShotCache: new Map() });
  try {
    const dump = e.dumpShots("delta"), idle = e.idleShots(), jab = e.jabShots("jabR");
    assert.deepEqual([dump, idle, jab], [[], [], []]);
    const reads = f.reads;
    assert.equal(reads, look.CASTE_LIST.length);
    for (let i = 0; i < 100; i++) {
      assert.equal(e.dumpShots("delta"), dump);
      assert.equal(e.idleShots(), idle);
      assert.equal(e.jabShots("jabR"), jab);
    }
    assert.equal(f.reads, reads, "missing clips no longer scan/parse every animation frame");
    const book = look.emptyLookbook("zeta");
    book.shots = ["dump", "idle", "jabR"].map(clip => ({ id: `saved-${clip}`, clip, t: 1, joints: {} }));
    look.saveLocal(book);
    assert.equal(e.dumpShots("delta")[0].id, "saved-dump", "another caste's save invalidates a cached empty fallback");
    assert.equal(e.idleShots()[0].id, "saved-idle");
    assert.equal(e.jabShots("jabR")[0].id, "saved-jabR");
    book.shots = []; look.saveLocal(book);
    assert.deepEqual([e.dumpShots("delta"), e.idleShots(), e.jabShots("jabR")], [[], [], []]);
    const imported = look.emptyLookbook("gamma");
    imported.shots = [{ id: "imported-dump", clip: "dump", t: .5, joints: {} }];
    f.values.set(look.lookbookKey("gamma"), JSON.stringify(imported));
    look.invalidateLocalLookbooks(); // resume/storage restoration integration
    assert.equal(e.dumpShots("delta")[0].id, "imported-dump");
  } finally { f.close(); }
});

test("non-hammer poses do no dump lookup, while active heavy hammer keeps authored sampling", () => {
  const calls = [], Probe = engineMethods(["applyDumpLook"], {
    applyDumpShotRipple: (...args) => calls.push(args),
  });
  const shots = [{ id: "dump", clip: "dump", t: .5, joints: {} }];
  const e = new Probe(); e.attackDur = () => 4;
  e.dumpShots = () => assert.fail("ordinary animation must not inspect dump storage");
  for (const kind of ["none", "punch", "wind", "press", "heavy"]) {
    e.applyDumpLook({ kind: "zeta", left: { kind, hammer: false }, right: { kind: "none" }, rig: {} });
  }
  const unit = { kind: "zeta", left: { kind: "heavy", hammer: true, t: 2 }, right: { kind: "none" }, rig: {} };
  e.dumpShots = kind => { assert.equal(kind, "zeta"); return shots; };
  e.applyDumpLook(unit);
  assert.deepEqual(calls, [[unit.rig, shots, .5]]);
});

class Target extends EventTarget {
  listeners = 0;
  addEventListener(...args) { this.listeners++; super.addEventListener(...args); }
  removeEventListener(...args) { this.listeners--; super.removeEventListener(...args); }
}

test("storage/import, clear, visibility and page restoration invalidate snapshots with balanced listeners", () => {
  const f = storageFixture(), oldWindow = globalThis.window, oldDocument = globalThis.document;
  const win = new Target(), doc = new Target();
  win.localStorage = f.storage; doc.visibilityState = "visible";
  globalThis.window = win; globalThis.document = doc;
  const a = look.watchLocalLookbooks(), b = look.watchLocalLookbooks();
  const storage = key => win.dispatchEvent(Object.assign(new Event("storage"), { key, storageArea: f.storage }));
  try {
    assert.equal(win.listeners, 2); assert.equal(doc.listeners, 1);
    assert.equal(look.loadLocalCached("gamma"), null);
    const imported = look.emptyLookbook("gamma");
    f.values.set(look.lookbookKey("gamma"), JSON.stringify(imported));
    storage("unrelated-setting");
    assert.equal(look.loadLocalCached("gamma"), null);
    storage(look.lookbookKey("gamma"));
    assert.equal(look.loadLocalCached("gamma").kind, "gamma");
    f.values.clear(); storage(null);
    assert.equal(look.loadLocalCached("gamma"), null);
    f.values.set(look.lookbookKey("gamma"), JSON.stringify(imported));
    doc.visibilityState = "hidden"; doc.dispatchEvent(new Event("visibilitychange"));
    assert.equal(look.loadLocalCached("gamma"), null);
    doc.visibilityState = "visible"; doc.dispatchEvent(new Event("visibilitychange"));
    assert.equal(look.loadLocalCached("gamma").kind, "gamma");
    f.values.clear(); win.dispatchEvent(new Event("pageshow"));
    assert.equal(look.loadLocalCached("gamma"), null);
    a(); a(); assert.equal(win.listeners, 2, "one engine still owns the listeners");
    b(); assert.equal(win.listeners, 0); assert.equal(doc.listeners, 0);
  } finally { a(); b(); globalThis.window = oldWindow; globalThis.document = oldDocument; f.close(); }
});

async function glyphFixture(run) {
  const previousDocument = globalThis.document, previousLoad = THREE.ImageLoader.prototype.load;
  const requests = [], caches = [];
  globalThis.document = { createElement: tag => ({ tag, width: 0, height: 0 }) };
  THREE.ImageLoader.prototype.load = function (url, loaded, _progress, failed) {
    const image = { src: url, width: 32, height: 32 };
    requests.push({ url, loaded: () => loaded(image), failed, image });
    return image;
  };
  try {
    await run({ requests, cache(timeout) { const cache = new GlyphTextureCache(timeout); caches.push(cache); return cache; } });
  } finally {
    for (const cache of caches) cache.dispose();
    THREE.ImageLoader.prototype.load = previousLoad; globalThis.document = previousDocument;
  }
}

test("glyph preparation waits for actual six assets, reuses textures only within one renderer", async () => {
  await glyphFixture(async ({ requests, cache }) => {
    const pit = cache(), garage = cache();
    let done = false;
    const ready = pit.prepare().then(result => { done = true; return result; });
    assert.equal(requests.length, 6);
    let decoded;
    requests[5].image.decode = () => new Promise(resolve => { decoded = resolve; });
    requests.slice(0, 5).forEach(request => request.loaded());
    await Promise.resolve(); assert.equal(done, false);
    requests[5].loaded();
    await Promise.resolve(); assert.equal(done, false, "download completion is not decode readiness");
    decoded();
    assert.deepEqual(await ready, { failed: 0, cancelled: false });
    assert.deepEqual(await pit.prepare(), { failed: 0, cancelled: false });
    assert.equal(requests.length, 6, "repeat prepare does not reload assets");
    assert.equal(pit.texture("zeta"), pit.texture("zeta"));
    assert.notEqual(garage.texture("zeta"), pit.texture("zeta"), "renderer identity stays isolated");
    assert.equal(pit.texture("zeta").colorSpace, THREE.NoColorSpace);
  });
});

test("glyph decode failure settles fallback and interruption during decoding cannot resurrect it", async () => {
  await glyphFixture(async ({ requests, cache }) => {
    const failed = cache(), ready = failed.prepare(), texture = failed.texture("zeta"), blank = texture.image;
    requests[0].image.decode = () => Promise.reject(Error("decode failed"));
    requests.forEach(request => request.loaded());
    assert.deepEqual(await ready, { failed: 1, cancelled: false });
    assert.equal(texture.image, blank);
    const start = requests.length, interrupted = cache(), pending = interrupted.prepare();
    let decoded;
    requests[start].image.decode = () => new Promise(resolve => { decoded = resolve; });
    requests.slice(start).forEach(request => request.loaded());
    await Promise.resolve();
    const held = interrupted.texture("zeta"), original = held.image;
    interrupted.dispose(); decoded();
    const result = await pending;
    assert.equal(result.cancelled, true); assert.equal(result.failed, 1);
    assert.equal(held.image, original);
  });
});

test("glyph load failures, timeout and interruption settle without late texture resurrection", async () => {
  await glyphFixture(async ({ requests, cache }) => {
    const timed = cache(5), texture = timed.texture("zeta"), blank = texture.image;
    const ready = timed.prepare();
    requests[0].failed();
    assert.deepEqual(await ready, { failed: 6, cancelled: false });
    requests.forEach(request => request.loaded());
    assert.equal(texture.image, blank, "completed fallback is stable after a late response");
    const interrupted = cache(), start = requests.length;
    const pending = interrupted.prepare(), held = interrupted.texture("zeta");
    let disposals = 0; held.addEventListener("dispose", () => disposals++);
    const before = held.image;
    interrupted.dispose(); interrupted.dispose();
    assert.deepEqual(await pending, { failed: 6, cancelled: true });
    requests.slice(start).forEach(request => request.loaded());
    assert.equal(held.image, before); assert.equal(disposals, 1);
    assert.equal(interrupted.texture("zeta"), null);
  });
});

test("shared glyph texture survives robot replacement and releases only after final owner", async () => {
  // Populate the unrelated armor cache without a browser canvas implementation.
  const warm = robot.buildRobot("zeta"); robot.disposeRobot(warm);
  await glyphFixture(async ({ requests, cache }) => {
    const pit = cache(), ready = pit.prepare(); requests.forEach(request => request.loaded()); await ready;
    const first = robot.buildRobot("zeta", pit), second = robot.buildRobot("zeta", pit);
    const glyph = rig => { let result; rig.root.traverse(o => { if (o.userData.part === "chestGlyph") result = o; }); return result; };
    const firstGlyph = glyph(first), secondGlyph = glyph(second), tex = firstGlyph.material.alphaMap;
    assert.equal(tex, secondGlyph.material.alphaMap);
    assert.equal(firstGlyph.material.emissiveMap, tex);
    assert.equal(firstGlyph.material.emissiveIntensity, 2.6);
    assert.notEqual(firstGlyph.material, secondGlyph.material, "robot heat/material ownership remains distinct");
    let disposed = 0; tex.addEventListener("dispose", () => disposed++);
    robot.disposeRobot(first); assert.equal(disposed, 0);
    pit.dispose(); assert.equal(disposed, 0, "live robot holds its own resource lease");
    robot.disposeRobot(second); assert.equal(disposed, 1);
    robot.disposeRobot(second); pit.dispose(); assert.equal(disposed, 1);
  });
});
