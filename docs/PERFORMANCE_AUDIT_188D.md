# SEVER performance audit: 186d through 188d

## Fixed in 188d: the menu-to-arena hitch

In Chromium, fresh Run, repeat Run, Test and Boss each linked two new shader programs on the first frame that drew a nonempty skate trail. Clicking the menu button and drawing the static arena did not trigger those links. The previous warmup never rendered an actual trail strip, and entering play discards the menu actors and their materials.

188d warms a real trail strip under both arena lighting configurations and keeps its shader programs alive across the handoff. Retesting the same button paths found **zero new shader links across 33 first-motion samples**, including the Boss reveal. Visual effects and resolution settings are unchanged.

## What else the audit found

| Area | Finding |
| --- | --- |
| Cold page load | Hidden arena and Mastermind warming is the largest measured block. 188d yields between four existing draws to let the loading screen update; lower total startup time was not established. |
| Combat music and startup audio | Audio preparation was smaller than render warmup in the tested runs. No music or mix changes. |
| Wave transitions | Prebuilt waves transferred quickly (roughly 0.1–0.2 ms in the fixture). First visible use still uploaded geometry, but did not link new shaders. |
| Dense combat | The 10-enemy plus 10-loose-part stress fixture raised both simulation and render cost. Measure on hardware acceleration before changing effects, collision, or part limits. |
| Mastermind | The tested reveal did not initiate new links or initial geometry uploads. This is distinct from some very heavy rendered frames on the software renderer. |
| Garage | Its separate canvas still links five shaders on first entry. This is an independent follow-up, not the arena handoff bug. |
| HUD | Direct HUD updates were small in the measured routes. No evidence they caused the first-motion stall. |

## Test conditions

Tests used production exports in clean Chromium with ANGLE SwiftShader, with actual menu clicks and scripted first movement. GPU program links were attributed to the drawing object; fixed simulation was timed separately from presentation for the combat stress test. Test render sizes were 480×300 or 640×400. Software-renderer timings are not Windows/RTX benchmarks and do not establish a frame-rate guarantee. For hardware follow-up, record the first accepted input and worst individual frames separately from averages, using the same resolution and identical cold/repeat runs.
