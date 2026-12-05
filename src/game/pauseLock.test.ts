import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyPauseInput,
  isPointerLockNoise,
  requestPointerLockWithFallback,
  settleLockAttempt,
  shouldRequestLock,
  stillWantsLock,
} from "./pauseLock.ts";

describe("applyPauseInput", () => {
  it("Esc while playing pauses", () => {
    assert.equal(applyPauseInput("playing", { pauseEdge: true, leftPreview: false, lockLost: false }), "paused");
  });

  it("Esc while paused resumes", () => {
    assert.equal(applyPauseInput("paused", { pauseEdge: true, leftPreview: false, lockLost: false }), "playing");
  });

  it("leaving the preview while playing pauses, including right after a resume grace", () => {
    assert.equal(applyPauseInput("playing", { pauseEdge: false, leftPreview: true, lockLost: false }), "paused");
  });

  it("losing an actual pointer lock while playing pauses", () => {
    assert.equal(applyPauseInput("playing", { pauseEdge: false, leftPreview: false, lockLost: true }), "paused");
  });

  it("title ignores Esc", () => {
    assert.equal(applyPauseInput("title", { pauseEdge: true, leftPreview: true, lockLost: true }), "title");
  });

  it("garage ignores Esc", () => {
    assert.equal(applyPauseInput("garage", { pauseEdge: true, leftPreview: true, lockLost: true }), "garage");
  });

  it("paused + Esc resumes even if leave-preview is also latched this sample", () => {
    assert.equal(applyPauseInput("paused", { pauseEdge: true, leftPreview: true, lockLost: false }), "playing");
  });
});

describe("shouldRequestLock", () => {
  it("skips while Esc is held so we do not request lock on the unlock key", () => {
    assert.equal(shouldRequestLock({ playing: true, locked: false, pauseHeld: true }), false);
  });

  it("requests after Esc is released and we are playing unlocked", () => {
    assert.equal(shouldRequestLock({ playing: true, locked: false, pauseHeld: false }), true);
  });

  it("does not request when already locked or not playing", () => {
    assert.equal(shouldRequestLock({ playing: true, locked: true, pauseHeld: false }), false);
    assert.equal(shouldRequestLock({ playing: false, locked: false, pauseHeld: false }), false);
  });

  it("still wants a granted lock while playing even if already locked", () => {
    assert.equal(stillWantsLock({ playing: true, pauseHeld: false }), true);
    assert.equal(stillWantsLock({ playing: false, pauseHeld: false }), false);
    assert.equal(stillWantsLock({ playing: true, pauseHeld: true }), false);
  });
});

describe("requestPointerLockWithFallback", () => {
  it("swallows a rejected first request and a rejected fallback", async () => {
    const kinds: string[] = [];
    await requestPointerLockWithFallback((kind) => {
      kinds.push(kind);
      return Promise.reject(new DOMException("denied", "NotAllowedError"));
    }, () => false);
    assert.deepEqual(kinds, ["adjusted", "plain"]);
  });

  it("swallows a sync throw then a rejected fallback promise", async () => {
    const kinds: string[] = [];
    await requestPointerLockWithFallback((kind) => {
      kinds.push(kind);
      if (kind === "adjusted") throw new Error("PointerLock request failed");
      return Promise.reject(new Error("fallback PointerLock"));
    }, () => false);
    assert.deepEqual(kinds, ["adjusted", "plain"]);
  });

  it("does not call fallback if the first attempt reports locked", async () => {
    const kinds: string[] = [];
    let locked = false;
    await requestPointerLockWithFallback((kind) => {
      kinds.push(kind);
      locked = true;
    }, () => locked);
    assert.deepEqual(kinds, ["adjusted"]);
  });

  it("settleLockAttempt never rejects", async () => {
    await settleLockAttempt(Promise.reject(new Error("PointerLock")));
    await settleLockAttempt(undefined);
  });

  it("does not fallback and releases a late lock if pause happens while the first request is pending", async () => {
    const kinds: string[] = [];
    let locked = false;
    let wanted = true;
    let released = false;
    let finishFirst!: () => void;
    const first = new Promise<void>((resolve) => {
      finishFirst = () => {
        locked = true;
        resolve();
      };
    });
    const done = requestPointerLockWithFallback(
      (kind) => {
        kinds.push(kind);
        if (kind === "adjusted") return first;
        return Promise.resolve();
      },
      () => locked,
      () => wanted,
      () => {
        locked = false;
        released = true;
      },
    );
    wanted = false;
    finishFirst();
    await done;
    assert.deepEqual(kinds, ["adjusted"]);
    assert.equal(released, true);
    assert.equal(locked, false);
  });
});
