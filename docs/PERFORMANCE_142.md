# 142d / 143d laptop comparison — target, not benchmark result

Target machine: Lenovo Legion Pro 5 16AFR10, Ryzen 9 9955HX, RTX 5060 Laptop 8GB, 32GB RAM. Start with the owner's 2560×1600 display. No RTX 5060/3060 or browser visual benchmark was available during implementation. **60fps remains unverified.**

## What changed

- Focus globe retains its 32 taps, radius, depth and boss logic. The expensive foreground world-radius calculation now runs only when that tap can occlude the center. This is equivalent math for the existing finite depth inputs; GPU improvement is unmeasured.
- Fixed point-light bank is 24 rather than 64 in the optimized mode. The existing stable priority order still chooses claims; visible emissive/glow meshes remain. More than 24 eligible claims can lose their environmental illumination. Crossing the priority cutoff can change lighting, so inspect busy combat for objectionable popping. This is a deliberate visual-budget trade-off, **not identical lighting**. The 16 edge lamps are unchanged.
- 142d initially used an 18.5ms pressure threshold and 18ms recovery threshold. Review found this missed 55fps (three refreshes at 165Hz) and could promote 57fps; that implementation remains historical in 142d.
- **143d correction:** optimized mode measures nonoverlapping active windows of at least 0.5 seconds. Two consecutive windows averaging above `(1/60) ×1.03` (17.1667ms, roughly58.25fps) lower scale one step. Ten consecutive windows averaging at most `(1/60) ×0.9` (15ms, 66.67fps) raise one step. Mean uses actual elapsed time divided by frame count, not average instantaneous FPS. Window duration includes the final whole frame, so decisions take approximately 1 second down / 5 seconds up, not an exact wall-clock guarantee.
- The 3% target tolerance prevents ordinary balanced 60Hz scheduling jitter from forcing reductions; it deliberately does not promise correction of every tiny shortfall below 60fps. Active stalls count, but one isolated slow window cannot lower scale. Inactive/invalid intervals reset partial windows and consecutive streaks. A healthy window breaks pressure; a window without headroom breaks recovery. Existing 1.0/0.9/0.8 scale bounds remain.
- At a display-locked 60Hz, RAF alone cannot establish spare GPU capacity, so143d conservatively holds a reduced scale instead of treating60fps as recovery headroom. Reference mode retains the old 21.5ms pressure / 18ms recovery thresholds, 18/300 frame counts and 80ms exclusion. These are comparison behaviors, not a recommended60fps governor.
- Resolution may fall earlier in optimized mode; this is not a same-resolution speedup claim. Cadence evidence cannot distinguish GPU pressure from CPU, browser or display pacing, and lower scale may not fix those bottlenecks.
- Pose membership arrays are reused only while bone identity and traversal order match, including graft/reparent changes. Traversal still runs. Identical crash-snapshot localStorage writes are skipped only after a successful save; current crash state remains updated.
- Combat, simulation rates, enemy counts, controls and audio are not tuned in this pass.

## Simple A/B

Open the Effects panel and use **Renderer: OPTIMIZED / REFERENCE · switch and restart**. Switching reloads the game and loses the current run. Alternatively add `?performance=reference` to the same build URL (preserving other query parameters).

Reference restores the **64-light budget and former governor only**. It still includes the new blur, pose, storage and telemetry code; it is not an untouched 141d baseline. Compare against separately built 141d to assess the whole pass.

Use the same browser/window size, display resolution, game mode, effects, scene and power conditions, preferably AC power. Do not compare an idle menu with busy combat. Warm up both builds, then replay a similar boss/crowd encounter several times. Note visible glow, environmental illumination, sharpness and input feel. Random encounter variation limits exact comparisons.

## Optional measurements

The visible FPS counter now uses unclamped active intervals. Browser console:

```js
window.__severPerformance().reset() // after warm-up / governor settling
// Play a comparable encounter, then pause and inspect:
window.__severPerformance()
```

The bounded local-only capture holds the most recent 1800 playing/visible samples. It excludes the first interval after visibility and start/resume/continue transitions. No upload or persistence is performed. Frame median/p95/p99/worst include genuine active stalls; CPU submission timing is **not GPU timing**. Zero samples produce null percentiles, not zero time. Reset clears samples, not the governor.

`renderScale`, `buffer`, `drawCalls`, `triangles`, `lightBudget` and `droppedLightClaims` are **latest-frame state**, not capture-wide aggregates. Percentiles may span scale changes: reset after settling and record both starting and ending scale/buffer. A smaller buffer must be disclosed when attributing a gain. Draw calls cover the whole composer, including depth/blur passes, rather than only its last pass.

60fps requires a 16.67ms cadence; do not call a high average with recurring long frames a stable 60fps result. Actual laptop frame pacing, visual acceptance, temperatures/power behavior and browser integration remain owner-comparison gates.
