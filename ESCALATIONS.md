# Escalations

Known technical traps. Every agent follows these triggers regardless of model. Stop the current implementation when a trigger is reached, preserve the branch, record evidence, and ask for the missing decision or assign an appropriate reviewer. Do not loop or pile compensating fixes onto the problem.

Status: `open` | `parked` | `closed`  
When closed, add one line describing the evidence-backed outcome. Do not delete history.

---

### E-001 — Coordinate / control reversal class
**Status:** closed
**Risk:** The project has repeatedly mirrored LMB/RMB, kick side, roll direction, limp lean, and punch arc. The root was an early face flip followed by attempts to fix bindings through meshes.

**Trigger:** A left/right or forward/back fix appears to need a second spatial sign change, or the visual limb differs from the named damage/detach slot.

**Required handling:** Change at most one of `MOUSE_HAND`, one pose sign, or copy in a scoped experiment. Audit input → slot → damage → detach → rendered limb. Playtest. If still wrong, record what was observed and stop. Do not rotate armature, camera, and input in one commit.

**Check:** `types.ts` `MOUSE_HAND`; title copy in `overlay.tsx`; chase-camera A/D; limb health labels; detach target.

**Outcome:** On 2026-09-04, the owner playtested Stage 3C (`22f20dda`) and confirmed that visible melee contact, HUD side, damage, and physical detachment agree. The bounded fix preserved camera, meshes, `MOUSE_HAND`, animation, AI, and tuning signs.

### E-002 — `engine.ts` god object
**Status:** parked  
**Risk:** Simulation, combat, AI, camera, poses, loot, and slow motion are tightly coupled in a file of roughly four thousand lines. An unscoped cleanup can reintroduce spatial and state bugs.

**Allowed within a bounded go:** An obvious compiler fix, an already-specified `tuning.ts` value, or a small bug with a clear reproduction and regression check.

**Requires architecture proposal and separate go:** Splitting the file, rewriting pose/state flow, adding brains, or adding abilities.

### E-003 — Title copy vs `MOUSE_HAND`
**Status:** closed
**Symptom:** Title says LMB = left arm and RMB = right arm. Code currently maps `MOUSE_HAND = { lmb: "right", rmb: "left" }` with a screen-space/anatomical explanation.

**Required handling:** Owner playtest determines whether product language is screen-space or anatomical. Then change either the table or the copy under a scoped go. Never flip meshes to make labels true.

**Outcome:** On 2026-09-04 the owner confirmed screen-perspective wording. On 2026-09-10 they reopened: language is the back view (facing away from the camera). v0.9.1 bound LMB to the `leftArm` socket and inverted punches. v0.9.2 restores `MOUSE_HAND = { lmb: "right", rmb: "left" }` so LMB is picture-left and RMB is picture-right. Socket names stay inverted. Do not “fix” them.

### E-004 — Sandbox loss and recovery
**Status:** parked  
**Fact:** Grok App Builder can reset `/workspace` while a live deployment remains available.

**Required handling:** Recover the repository from a named Git commit, tag, or checkpoint branch into an isolated branch/worktree. Confirm the destination before writing. Never scaffold a replacement game, copy a legacy backup over the live tree, or use `backups/working`. `scripts/restore-game.sh` is intentionally disabled.

### E-005 — Enemy combat / brains
**Status:** parked  
**Now:** Epsilon uses `cut`; Delta uses `dump`. The approved Gamma uses `cut` with one Buster and one Jabber, slow laser aim and heat cutoff. Beta/Alpha remain future behavior.

**Required handling:** Do not invent further AI states or caste behavior. New enemy behavior requires an explicit design proposal, Codex effort recommendation when Codex is acting, scoped go, objective checks, and owner playtest. Grok omits fictional effort labels.

---

### E-006 — Closer Mastermind reveal intersects the protected deck
**Status:** open, inherited; separate geometry scope needed
**Seen by:** Codex, 2026-10-24, `codex/performance-v069116c`, based on Grok115g `97366fc8a55ac998f877f03424b9750265328e22`.
**Evidence:** [116c verification](docs/verification/v0.69.116c.md), finding R116-01. At reveal15s, body geometry crosses y=0.55 inside the protected radius13.1; radial triangle diagnostic reaches12.93165. `mastermind.test.ts` retains a failing assertion.
**Risk:** Obsolete beyond-rim assertions predate101g's approved six-metre overhang. Reverting that placement changes the look; weakening the updated assertion hides actual contact. Runtime boss geometry remains unchanged in116c.
**Needed:** Owner-authorized bounded geometry/reveal-pose correction, followed by clearance and visual comparison. The116c performance go explicitly preserves visuals, so it does not authorize moving the boss. This failure blocks green full verification and merge readiness.

## Template

```md
### E-00N — short name
**Status:** open
**Seen by:** agent / date / branch / commit
**Trigger:** observable stop condition
**Evidence:** reproduction, files, logs, screenshots
**Risk:** what a wrong fix could damage
**Needed:** owner decision, reviewer, experiment, or recovery step
```

### E-129 — Inherited jabber-lock control lifecycle (outside 129d scope)
**Status:** open
**Evidence:** Updated 127g `d635e40f00e6230bb9d8fe1dc086fa1427d0d95a`: real piston damage gives player stun 0.22; `tryBeginRoll` rejects stun > 0.1 while frozen control does not decay that stun. Reduced-motion `jabLock` keeps `stunLock` but omits `hitStop`, while `froze` tests only `hitStop`. Extracted production-method probes confirm these distinct lifecycle inconsistencies. They are not the HOLD pose ownership bug repaired in 129d.

**Boundary:** Owner/parent explicitly excluded these separate lifecycle changes from 129d. Do not silently alter roll escape, reduced-motion movement, lock timing or balance. A separate scoped proposal/go and ground/air/motion-preference regression coverage are required.
