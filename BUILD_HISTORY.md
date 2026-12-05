# Build history

Every SEVER build version found in the private working repo: pull request titles, branch names and master commit messages. One line per version. The private git history itself is not published; this file is the record.

Suffix convention: **g** = Grok, **d** = Dot (a ChatGPT agent), **c** = ChatGPT (builds from before Dot existed). Builds from before the convention have no letter and are Grok. One build, one patch number. A few builds exist in more than one place (a PR and a master commit); they are listed once.

## Counts by vendor

| Vendor | Suffix | Builds |
|---|---|---|
| **Grok** | g, plus early builds with no suffix | **316** (83 g + 233 early) |
| Dot (ChatGPT agent) | d | 69 |
| ChatGPT | c | 29 |
| Other (a) | a | 1 |
| Other (b) | b | 1 |
| **Total** | | **416** |

Notes:
- The suffix convention came later. The 233 early builds (0.6.x to 0.70.x, September 2026) have no suffix because the project started in Grok before letters were used. All of them are Grok builds.
- Suffix `a` and `b` each appear once (0.69.21a on a `feat/` branch, 0.69.21b on a `codex/` branch); the vendor is not recorded, so they are left unattributed.
- Four `d` builds (0.69.141d, 0.69.143d, 0.69.142d, 0.69.200d) live on branches named `codex/`. They are counted by suffix.
- Newest build overall: **0.69.210d** (scoped only, no code change yet). Newest build with code: **0.69.209d**. Newest Grok build: **0.69.154g**.
- This snapshot of the repo is built from the 0.69.209d tree.
- Dates are the pull request open date or master commit date, in US Eastern time. `—` means the version was only seen in a branch name.

## All builds

| Version | Vendor | Date (ET) | Summary | Source |
|---|---|---|---|---|
| 0.6.4 | Grok (early, no suffix) | 2026-09-04 | Fix pause/resume and record agent coordination (v0.6.4) | PR #1 |
| 0.6.23 | Grok (early, no suffix) | 2026-09-05 | Merged: cube-roll / husk / v0.6.23 | PR #2 |
| 0.6.28 | Grok (early, no suffix) | 2026-09-05 | Fix GP-001..006 + cube face rest (v0.6.28) | PR #5 |
| 0.6.41 | Grok (early, no suffix) | 2026-09-06 | Head ram + hijack (v0.6.41) | PR #6 |
| 0.6.42 | Grok (early, no suffix) | 2026-09-06 | Brick grounded Mjolnir dumps (v0.6.42) | PR #8 |
| 0.7.0 | Grok (early, no suffix) | 2026-09-06 | Arm laser, mixed Gamma and Q eject (v0.7.0) | PR #9 |
| 0.7.1 | Grok (early, no suffix) | 2026-09-07 | Integrate v0.7.1 gameplay and coordination rules | PR #10 |
| 0.7.3 | Grok (early, no suffix) | 2026-09-09 | Head is you; new chest heals head; Zeta head 96 HP (v0.7.3) | PR #11 |
| 0.7.4 | Grok (early, no suffix) | 2026-09-09 | Ship Beta first pass: sword, shield, frontal block (v0.7.4). | master |
| 0.7.5 | Grok (early, no suffix) | 2026-09-09 | Ship tower-door shield and advancing slash (v0.7.5). | master |
| 0.7.6 | Grok (early, no suffix) | 2026-09-09 | Ship solid upright Beta shield (v0.7.6). | master |
| 0.7.7 | Grok (early, no suffix) | 2026-09-09 | Ship Beta garage and lookbook save (v0.7.7). | master |
| 0.7.8 | Grok (early, no suffix) | 2026-09-09 | Ship garage click-to-part and drop the floor (v0.7.8). | master |
| 0.7.9 | Grok (early, no suffix) | 2026-09-09 | Ship garage RGB move arrows and finer Shape steps (v0.7.9). | master |
| 0.7.10 | Grok (early, no suffix) | 2026-09-09 | Ship Beta lookbook bake into pit meshes (v0.7.10). | master |
| 0.8.0 | Grok (early, no suffix) | 2026-09-09 | Ship Beta plant, fat door, head hole, and guard walk (v0.8.0). | master |
| 0.8.1 | Grok (early, no suffix) | 2026-09-09 | Ship Test spawn-one and invincible toggle (v0.8.1). | master |
| 0.8.2 | Grok (early, no suffix) | 2026-09-09 | Revert v0.9.0 brick; restore v0.8.2 fight as v0.8.3. | master |
| 0.8.4 | Grok (early, no suffix) | 2026-09-10 | Bake Beta lookbook into pit meshes (v0.8.4). | master |
| 0.8.5 | Grok (early, no suffix) | 2026-09-10 | Ship Beta door + jabber, plant while punching (v0.8.5). | master |
| 0.8.6 | Grok (early, no suffix) | 2026-09-10 | Give Beta a real jabber fist, not a Mjolnir (v0.8.6). | master |
| 0.8.7 | Grok (early, no suffix) | 2026-09-10 | Ship Beta wall: walk, brace, shove, turn (v0.8.7). | master |
| 0.9.0 | Grok (early, no suffix) | 2026-09-10 | Ship feel pass: cock, snap, hold, recover (v0.9.0). | master |
| 0.9.1 | Grok (early, no suffix) | 2026-09-10 | Speak character-right: LMB left, RMB right, HUD matches (v0.9.1). | master |
| 0.9.2 | Grok (early, no suffix) | 2026-09-09 | v0.18.0 1080p chamber + 0.9.2 fight (do not merge) | PR #12 |
| 0.10.0 | Grok (early, no suffix) | 2026-09-10 | Motor v0.10.0 (do not merge) | PR #13 |
| 0.11.0 | Grok (early, no suffix) | 2026-09-10 | PS1 look + doubled HP v0.11.0 (do not merge) | PR #14 |
| 0.12.0 | Grok (early, no suffix) | 2026-09-10 | PS2 look v0.12.0 (do not merge) | PR #15 |
| 0.13.0 | Grok (early, no suffix) | 2026-09-10 | AC / fighter v0.13.0 (do not merge) | PR #16 |
| 0.14.0 | Grok (early, no suffix) | 2026-09-10 | Plating v0.14.0 (do not merge) | PR #17 |
| 0.15.0 | Grok (early, no suffix) | 2026-09-10 | Warehouse pit v0.15.0 (do not merge) | PR #18 |
| 0.15.1 | Grok (early, no suffix) | 2026-09-10 | Add small cage lights on warehouse poles (v0.15.1). | master |
| 0.15.2 | Grok (early, no suffix) | 2026-09-10 | Add carbon-chamber glow under the grate (v0.15.2). | master |
| 0.16.0 | Grok (early, no suffix) | 2026-09-10 | Handoff: Codex iterates v0.16.0 carbon chamber. | master |
| 0.16.1 | Grok (early, no suffix) | 2026-09-10 | Carbon chamber v0.16.1 (do not merge) | PR #19 |
| 0.16.2 | Grok (early, no suffix) | 2026-09-10 | Ship chamber pass: underside rake, hanging steam, kill the room (v0.16.2). | master |
| 0.16.3 | Grok (early, no suffix) | 2026-09-10 | Cut spawn HP and the Beta door to 75% (v0.16.3). | master |
| 0.16.4 | Grok (early, no suffix) | 2026-09-10 | Flip the forward dive to a face-down Superman pose (v0.16.4). | master |
| 0.16.5 | Grok (early, no suffix) | 2026-09-11 | Ship dive arms, straight jabs, hammer walk, Gamma gaps (v0.16.5). | master |
| 0.16.6 | Grok (early, no suffix) | 2026-09-11 | Make hammer wind vertical and both jabs straight (v0.16.6). | master |
| 0.16.7 | Grok (early, no suffix) | 2026-09-11 | Render native to the window like v0.9.2 (v0.16.7). | master |
| 0.16.8 | Grok (early, no suffix) | 2026-09-11 | Split the waist: legs follow the move, chest follows the camera (v0.16.8). | master |
| 0.16.9 | Grok (early, no suffix) | 2026-09-11 | Put legs and the waist ring on a real hips joint (v0.16.9). | master |
| 0.17.0 | Grok (early, no suffix) | 2026-09-10 | Character-performance overhaul v0.17.0 (do not merge) | PR #20 |
| 0.18.0 | Grok (early, no suffix) | 2026-09-10 | v0.18.0 1080p chamber + 0.9.2 fight (do not merge) | PR #21 |
| 0.19.0 | Grok (early, no suffix) | 2026-09-11 | Replace the motion stack with 8-way gait, spring punches, and a living camera (v0.19.0). | master |
| 0.20.0 | Grok (early, no suffix) | 2026-09-11 | Kill the waist turret, plant the feet, and connect every pose (v0.20.0). | master |
| 0.20.1 | Grok (early, no suffix) | 2026-09-11 | Stop folding the knees: drop the broken foot solver (v0.20.1). | master |
| 0.21.0 | Grok (early, no suffix) | 2026-09-11 | Smooth enemy steering and add hit/land/start reactions (v0.21.0). | master |
| 0.22.0 | Grok (early, no suffix) | 2026-09-11 | Give each caste its own idle, walk, and reaction tells (v0.22.0). | master |
| 0.23.0 | Grok (early, no suffix) | 2026-09-11 | Add one-leg scramble and seeded procedural tells (v0.23.0). | master |
| 0.24.0 | Grok (early, no suffix) | 2026-09-11 | Make one-leg a hop cycle instead of a limp (v0.24.0). | master |
| 0.25.0 | Grok (early, no suffix) | 2026-09-11 | Athletic overhaul: JKD bounce in every step (v0.25.0). | master |
| 0.26.0 | Grok (early, no suffix) | 2026-09-11 | Replace sliding locomotion with discrete steps (v0.26.0). | master |
| 0.26.1 | Grok (early, no suffix) | 2026-09-11 | Soften discrete steps: cosine push, overlap, ease-out (v0.26.1). | master |
| 0.26.2 | Grok (early, no suffix) | 2026-09-11 | Slow travel and drop the heel on plant (v0.26.2). | master |
| 0.26.3 | Grok (early, no suffix) | 2026-09-11 | Lean into movement and aim jabs at the look (v0.26.3). | master |
| 0.26.4 | Grok (early, no suffix) | 2026-09-11 | Aim jabs through the reticle instead of the shoulder camera (v0.26.4). | master |
| 0.26.5 | Grok (early, no suffix) | 2026-09-11 | Smooth chase camera follow without lagging mouse look (v0.26.5). | master |
| 0.27.0 | Grok (early, no suffix) | 2026-09-11 | Replace posed dive with a physics ragdoll (v0.27.0). | master |
| 0.27.1 | Grok (early, no suffix) | 2026-09-11 | Hybrid dive: Superman pose, ragdoll at apex or on dump (v0.27.1). | master |
| 0.28.0 | Grok (early, no suffix) | 2026-09-11 | Add a rigid-body solver and run dive ragdolls on it (v0.28.0). | master |
| 0.28.1 | Grok (early, no suffix) | 2026-09-11 | Dump is a footballer shoulder lunge that rolls out (v0.28.1). | master |
| 0.29.0 | Grok (early, no suffix) | 2026-09-11 | Lock the rig contract and unswap LMB/RMB (v0.29.0). | master |
| 0.29.1 | Grok (early, no suffix) | 2026-09-11 | Plant soles on the floor and damp walk between steps (v0.29.1). | master |
| 0.29.2 | Grok (early, no suffix) | 2026-09-11 | Handoff v0.29.2 to Codex for an unrestricted lighting pass. | master |
| 0.30.0 | Grok (early, no suffix) | 2026-09-10 | v0.30.0 cold-fill lighting pass (do not merge) | PR #22 |
| 0.30.1 | Grok (early, no suffix) | 2026-09-11 | Note project lead rollback: v0.30.1 stride reverted, playable is v0.30.0. | master |
| 0.31.0 | Grok (early, no suffix) | 2026-09-11 | Put 0.9.2 walk and fights on the 0.30 body and idle (v0.31.0). | master |
| 0.31.1 | Grok (early, no suffix) | 2026-09-11 | Swap LMB and RMB to match the back view (v0.31.1). | master |
| 0.31.2 | Grok (early, no suffix) | 2026-09-11 | Handoff v0.31.2 to Codex. | master |
| 0.32.0 | Grok (early, no suffix) | 2026-09-11 | docs: hand off v0.32.0 rig correction | master |
| 0.32.1 | Grok (early, no suffix) | 2026-09-11 | Mark arm and leg loot with LA RA LL RL instead of rings (v0.32.1). | master |
| 0.32.2 | Grok (early, no suffix) | 2026-09-11 | Lay loot letters flat on the floor like the old ring (v0.32.2). | master |
| 0.32.3 | Grok (early, no suffix) | 2026-09-11 | Tint loot letters with the ring color and drop the outline (v0.32.3). | master |
| 0.32.4 | Grok (early, no suffix) | 2026-09-11 | Lay loot letters on the grate with the same pitch as the ring (v0.32.4). | master |
| 0.32.5 | Grok (early, no suffix) | 2026-09-11 | Make character right always the right arm (v0.32.5). | master |
| 0.32.6 | Grok (early, no suffix) | 2026-09-11 | RMB punches the arm on the right of the back (v0.32.6). | master |
| 0.33.0 | Grok (early, no suffix) | 2026-09-11 | Add Alpha scavengers: black, purple visor, steal better arms (v0.33.0). | master |
| 0.33.1 | Grok (early, no suffix) | 2026-09-12 | Make a lone Alpha fight instead of posing (v0.33.1). | master |
| 0.34.0 | Grok (early, no suffix) | 2026-09-12 | Point handoff HEAD at the verified v0.34.0 SHA. | master |
| 0.35.0 | Grok (early, no suffix) | 2026-09-12 | Add visor-colored skate trails from everyone's feet (v0.35.0). | master |
| 0.36.0 | Grok (early, no suffix) | 2026-09-12 | Restyle Title and Pause as the training-protocol HUD (v0.36.0). | master |
| 0.36.1 | Grok (early, no suffix) | 2026-09-12 | Stroke 45-degree HUD chamfers on every edge (v0.36.1). | master |
| 0.37.0 | Grok (early, no suffix) | 2026-09-12 | Record rollback from v0.37.0 to v0.36.1. | master |
| 0.38.0 | Grok (early, no suffix) | 2026-09-12 | Add big fuzzy skate glow with heel lights (v0.38.0). | master |
| 0.38.1 | Grok (early, no suffix) | 2026-09-12 | Dim and smooth skate trails into a bold laser (v0.38.1). | master |
| 0.38.2 | Grok (early, no suffix) | 2026-09-12 | Tighten skate laser and fade the tail (v0.38.2). | master |
| 0.38.3 | Grok (early, no suffix) | 2026-09-12 | Dim heel glow and taper laser brightness along its length (v0.38.3). | master |
| 0.39.0 | Grok (early, no suffix) | 2026-09-12 | Add live lights for skate, buster impact, and heat (v0.39.0). | master |
| 0.40.0 | Grok (early, no suffix) | 2026-09-12 | docs: hand off v0.40.0 lighting performance | master |
| 0.41.0 | Grok (early, no suffix) | 2026-09-12 | Flash heat lights for one frame on damage (v0.41.0). | master |
| 0.42.0 | Grok (early, no suffix) | 2026-09-12 | Render the pit at 480p and keep the HUD native (v0.42.0). | master |
| 0.43.0 | Grok (early, no suffix) | 2026-09-12 | Keep skate lamps with short falloff and cut frame tax (v0.43.0). | master |
| 0.43.1 | Grok (early, no suffix) | 2026-09-12 | Restore native pit resolution and turn shadows off (v0.43.1). | master |
| 0.44.0 | Grok (early, no suffix) | 2026-09-12 | Tighten skate lamps and make boot plates glow (v0.44.0). | master |
| 0.45.0 | Grok (early, no suffix) | 2026-09-12 | Alpha legs first, visor weapon glints, molten heat (v0.45.0). | master |
| 0.46.0 | Grok (early, no suffix) | 2026-09-12 | docs: hand off v0.46.0 render performance | master |
| 0.46.1 | Grok (early, no suffix) | 2026-09-12 | Disable all real lamps for a lights-off test (v0.46.1). | master |
| 0.46.2 | Grok (early, no suffix) | 2026-09-12 | Restore arena lamps and keep skate/buster dark (v0.46.2). | master |
| 0.46.3 | Grok (early, no suffix) | 2026-09-12 | Turn skate lamps back on (v0.46.3). | master |
| 0.46.4 | Grok (early, no suffix) | 2026-09-12 | Keep one skate lamp per boot and drop the trail lamp (v0.46.4). | master |
| 0.47.0 | Grok (early, no suffix) | 2026-09-12 | Put gold caste letters in front of the chest orbs (v0.47.0). | master |
| 0.47.1 | Grok (early, no suffix) | 2026-09-12 | Beef up chest letters and slam the hammer dump forward (v0.47.1). | master |
| 0.47.2 | Grok (early, no suffix) | 2026-09-12 | Mixed-case chest letters and flat black orbs (v0.47.2). | master |
| 0.47.3 | Grok (early, no suffix) | 2026-09-12 | Make chest letters emissive like visors (v0.47.3). | master |
| 0.47.4 | Grok (early, no suffix) | 2026-09-12 | Add a faint blue rim light (v0.47.4). | master |
| 0.47.5 | Grok (early, no suffix) | 2026-09-12 | Keep the laser above the grate and the blue rim off the floor (v0.47.5). | master |
| 0.48.0 | Grok (early, no suffix) | 2026-09-12 | Make the hammer dump a Shoryuken uppercut (v0.48.0). | master |
| 0.48.1 | Grok (early, no suffix) | 2026-09-12 | Add a 360 corkscrew to the hammer uppercut (v0.48.1). | master |
| 0.48.2 | Grok (early, no suffix) | 2026-09-12 | Halve the uppercut hop and plant idle feet (v0.48.2). | master |
| 0.48.3 | Grok (early, no suffix) | 2026-09-12 | Replace the 360 with a 45-degree right twist (v0.48.3). | master |
| 0.48.4 | Grok (early, no suffix) | 2026-09-12 | Add Lights pause menu in Test and wave (v0.48.4). | master |
| 0.48.5 | Grok (early, no suffix) | 2026-09-12 | Freeze skate lamps in a boot pool so first strafe does not hitch (v0.48.5). | master |
| 0.48.6 | Grok (early, no suffix) | 2026-09-12 | Share a 48-light bank; overheat only the socket balls (v0.48.6). | master |
| 0.48.7 | Grok (early, no suffix) | 2026-09-12 | Swell heat down the limb with 1-3 bank lamps (v0.48.7). | master |
| 0.48.8 | Grok (early, no suffix) | 2026-09-12 | Hammer heat, opposite dump yaws, purple Edge, quench sockets (v0.48.8). | master |
| 0.48.9 | Grok (early, no suffix) | 2026-09-12 | Restore 4s hammer overheat; cherry glow is visual only (v0.48.9). | master |
| 0.48.10 | Grok (early, no suffix) | 2026-09-12 | 80° dump by caste; lava wind glow (v0.48.10). | master |
| 0.48.11 | Grok (early, no suffix) | 2026-09-12 | Restore title after crash; no throw loop (v0.48.11). | master |
| 0.48.12 | Grok (early, no suffix) | 2026-09-12 | Blend visible poses between 60Hz ticks (v0.48.12). | master |
| 0.48.13 | Grok (early, no suffix) | 2026-09-12 | Keep planted height and camera facing in pose blend (v0.48.13). | master |
| 0.48.14 | Grok (early, no suffix) | 2026-09-12 | Restore v0.48.14; drop the v0.48.15 L/R tree. | master |
| 0.48.15 | Grok (early, no suffix) | 2026-09-12 | Restore v0.48.14; drop the v0.48.15 L/R tree. | master |
| 0.49.0 | Grok (early, no suffix) | 2026-09-12 | v0.49.0 native PlayCanvas pit (do not merge) | PR #24 |
| 0.50.0 | Grok (early, no suffix) | 2026-09-12 | Snapshot posing, hairline gizmos, armor-box limbs (v0.50.0). | master |
| 0.50.1 | Grok (early, no suffix) | 2026-09-12 | Make hairline gizmos easy to click (v0.50.1). | master |
| 0.50.2 | Grok (early, no suffix) | 2026-09-12 | Match limb boxes to old cylinder size (v0.50.2). | master |
| 0.50.3 | Grok (early, no suffix) | 2026-09-12 | Spherical fuzzy fireball at laser impact (v0.50.3). | master |
| 0.50.4 | Grok (early, no suffix) | 2026-09-12 | Garage is just the character on black (v0.50.4). | master |
| 0.50.5 | Grok (early, no suffix) | 2026-09-12 | Garage background color picker (v0.50.5). | master |
| 0.51.0 | Grok (early, no suffix) | 2026-09-12 | Garage undo and IK foot/hand handles (v0.51.0). | master |
| 0.51.1 | Grok (early, no suffix) | 2026-09-12 | Keep garage WebGL alive when returning to Title (v0.51.1). | master |
| 0.52.0 | Grok (early, no suffix) | 2026-09-12 | Elbow/knee handles, twist rings, Save-to-pit (v0.52.0). | master |
| 0.52.1 | Grok (early, no suffix) | 2026-09-12 | Rotation rings follow the mouse around the circle (v0.52.1). | master |
| 0.52.2 | Grok (early, no suffix) | 2026-09-12 | Raise ordinary walk speed 25 percent and restore v0.52.2 enemy carriage | master |
| 0.53.0 | Grok (early, no suffix) | 2026-09-12 | Effects menu and stage depth of field (v0.53.0). | master |
| 0.53.1 | Grok (early, no suffix) | 2026-09-12 | Widen stage DoF so the player ring stays sharp (v0.53.1). | master |
| 0.53.2 | Grok (early, no suffix) | 2026-09-12 | Dial stage DoF back further (v0.53.2). | master |
| 0.53.3 | Grok (early, no suffix) | 2026-09-12 | Bloom after DoF so ambient glow survives (v0.53.3). | master |
| 0.54.0 | Grok (early, no suffix) | 2026-09-12 | SMAA after bloom with Effects toggle (v0.54.0). | master |
| 0.54.1 | Grok (early, no suffix) | 2026-09-12 | DoF Amount/Far sliders; SMAA starts off (v0.54.1). | master |
| 0.54.2 | Grok (early, no suffix) | 2026-09-12 | Run SMAA before bloom so it does not dim the pit (v0.54.2). | master |
| 0.55.0 | Grok (early, no suffix) | 2026-09-12 | Garage dump snapshots auto-save and drive the pit dump (v0.55.0). | master |
| 0.55.1 | Grok (early, no suffix) | 2026-09-12 | Hold dump snapshots in the pit and stop caching empty looks (v0.55.1). | master |
| 0.56.0 | Grok (early, no suffix) | 2026-09-13 | Dump leg editor: pit dump in garage, legs-only shots, playback speed (v0.56.0). | master |
| 0.56.1 | Grok (early, no suffix) | 2026-09-13 | Freeze dump frames while posing so the clip cannot wipe legs (v0.56.1). | master |
| 0.57.0 | Grok (early, no suffix) | 2026-09-13 | Garage APEX pose; dump animates around jump height (v0.57.0). | master |
| 0.57.1 | Grok (early, no suffix) | 2026-09-13 | Lift the forward run: higher thighs, more shin tuck (v0.57.1). | master |
| 0.57.2 | Grok (early, no suffix) | 2026-09-12 | v0.57.2 anchor (merge to master) | PR #25 |
| 0.57.3 | Grok (early, no suffix) | 2026-09-13 | APEX uses the player Zeta model (v0.57.3). | master |
| 0.57.4 | Grok (early, no suffix) | 2026-09-13 | Swap chest glyphs for the project lead α β Y δ ε Z sheet (v0.57.4). | master |
| 0.57.5 | Grok (early, no suffix) | 2026-09-13 | Handoff: v0.57.5 labeled glyphs. | master |
| 0.57.6 | Grok (early, no suffix) | 2026-09-13 | Stop sharing chest glyph textures across pit and garage (v0.57.6). | master |
| 0.58.0 | Grok (early, no suffix) | 2026-09-13 | Title boots under two seconds of black, then cuts to FFA already fighting (v0.58.0). | master |
| 0.58.1 | Grok (early, no suffix) | 2026-09-13 | Truck the title camera 10% right so Zeta sits left (v0.58.1). | master |
| 0.58.2 | Grok (early, no suffix) | 2026-09-13 | Title FFA lethal; Zeta hammer juggle; loot/knock/dump fixes (v0.58.2). | master |
| 0.58.3 | Grok (early, no suffix) | 2026-09-13 | Ship native SEVER boot mark and title-brawl 2x damage (v0.58.3). | master |
| 0.58.4 | Grok (early, no suffix) | 2026-09-13 | Ship dump-by-chest, FFA, 75% walk, ink, and title jabbers (v0.58.4). | master |
| 0.58.5 | Grok (early, no suffix) | 2026-09-13 | Restore the 0.58.5 jab and punch poses (v0.67.3). | master |
| 0.58.6 | Grok (early, no suffix) | 2026-09-13 | Ship hybrid look: cel characters, Phong pit (v0.58.6). | master |
| 0.58.7 | Grok (early, no suffix) | 2026-09-13 | Ship soft pit posterize, keep fighter cel (v0.58.7). | master |
| 0.58.8 | Grok (early, no suffix) | 2026-09-13 | Ship pixel pit reflections and divine hammer glow (v0.58.8). | master |
| 0.58.9 | Grok (early, no suffix) | 2026-09-13 | Ship leftover waist hide on chestless and rolling heads (v0.58.9). | master |
| 0.59.0 | Grok (early, no suffix) | 2026-09-13 | Ship pit Phong, Delta plant-wind-dump, and 2s cold hammer wind (v0.59.0). | master |
| 0.59.1 | Grok (early, no suffix) | 2026-09-13 | Ship dump damage x2 after 2s of hammer wind (v0.59.1). | master |
| 0.60.0 | Grok (early, no suffix) | 2026-09-13 | Ship dump x3, skull ram, Alpha kit/wind, headless brains, hijack facing (v0.60.0). | master |
| 0.61.0 | Grok (early, no suffix) | 2026-09-13 | Ship cel-off, headed heat lock, Beta plant, Alpha pats, committed jabber (v0.61.0). | master |
| 0.61.1 | Grok (early, no suffix) | 2026-09-13 | Ship shorter faster steps and forward +10% (v0.61.1). | master |
| 0.61.2 | Grok (early, no suffix) | 2026-09-13 | Ship faster rounder gait with higher swing feet (v0.61.2). | master |
| 0.61.3 | Grok (early, no suffix) | 2026-09-13 | Ship grenade-cook jabber with stretched 2x lunge (v0.61.3). | master |
| 0.62.0 | Grok (early, no suffix) | 2026-09-13 | Ship run×2, Zeta APEX idle, crawl/limp hops (v0.62.0). | master |
| 0.62.1 | Grok (early, no suffix) | 2026-09-13 | Ship Zeta lookbook bake so Apex idle writes into the pit (v0.62.1). | master |
| 0.62.2 | Grok (early, no suffix) | 2026-09-13 | Ship tiny idle breathe and bake Zeta stand (v0.62.2). | master |
| 0.63.0 | Grok (early, no suffix) | 2026-09-13 | Ship grounded walk, whiff recovery, dump feint, and hitstop (v0.63.0). | master |
| 0.63.1 | Grok (early, no suffix) | 2026-09-13 | Ship stand walk +10% and run +20% (v0.63.1). | master |
| 0.64.0 | Grok (early, no suffix) | 2026-09-13 | Ship jab hook combo and split walk/run gaits (v0.64.0). | master |
| 0.64.1 | Grok (early, no suffix) | 2026-09-13 | Ship camera-free hitstop (v0.64.1). | master |
| 0.65.0 | Grok (early, no suffix) | 2026-09-13 | Ship click jab as a single APEX lunge pose (v0.65.0). | master |
| 0.65.1 | Grok (early, no suffix) | 2026-09-13 | Ship Apex torso move and waist rotate handles (v0.65.1). | master |
| 0.65.2 | Grok (early, no suffix) | 2026-09-13 | Ship 75% walk on the current motor (v0.65.2). | master |
| 0.66.0 | Grok (early, no suffix) | 2026-09-13 | v0.66.0 authored locomotion workbench (do not merge) | PR #27 |
| 0.67.0 | Grok (early, no suffix) | 2026-09-13 | Ship Codex anims with 0.58.5 movement and mash jabs (v0.67.0). | master |
| 0.67.1 | Grok (early, no suffix) | 2026-09-13 | Ship one-at-a-time player jab queue (v0.67.1). | master |
| 0.67.2 | Grok (early, no suffix) | 2026-09-13 | Ship faster jabs and a shorter queue gap (v0.67.2). | master |
| 0.67.3 | Grok (early, no suffix) | 2026-09-13 | Restore the 0.58.5 jab and punch poses (v0.67.3). | master |
| 0.68.0 | Grok (early, no suffix) | 2026-09-13 | Ship shoulder-aim jabs and Alpha jabber hunt (v0.68.0). | master |
| 0.68.1 | Grok (early, no suffix) | 2026-09-13 | Ship headless Alpha aggression and player dump-juggle (v0.68.1). | master |
| 0.68.2 | Grok (early, no suffix) | 2026-09-13 | Ship dump-through-iframes and dimmer divine glow (v0.68.2). | master |
| 0.68.3 | Grok (early, no suffix) | 2026-09-13 | Ship title pit-orbit camera (v0.68.3). | master |
| 0.68.4 | Grok (early, no suffix) | 2026-09-13 | Ship a free title orbit with no camera grabs (v0.68.4). | master |
| 0.68.5 | Grok (early, no suffix) | 2026-09-13 | Aim title Zeta busters at enemies, not the camera (v0.68.5). | master |
| 0.68.6 | Grok (early, no suffix) | 2026-09-13 | Roll Beta's brace shield upright (v0.68.6). | master |
| 0.68.7 | Grok (early, no suffix) | 2026-09-13 | Load Beta brace into APEX (v0.68.7). | master |
| 0.68.8 | Grok (early, no suffix) | 2026-09-13 | Pan APEX with right-drag on screen axes (v0.68.8). | master |
| 0.68.9 | Grok (early, no suffix) | 2026-09-13 | Invert APEX right-drag vertical pan (v0.68.9). | master |
| 0.68.10 | Grok (early, no suffix) | 2026-09-13 | Default APEX viewer background to perfect grey (v0.68.10). | master |
| 0.68.11 | Grok (early, no suffix) | 2026-09-13 | Bake the APEX Beta brace door into the pit (v0.68.11). | master |
| 0.68.12 | Grok (early, no suffix) | 2026-09-13 | Center the rest shield on the wrist; keep APEX tilt for brace (v0.68.12). | master |
| 0.69.0 | Grok (early, no suffix) | 2026-09-13 | v0.69.0 continuous attacks, planted footwork and localized motion trails | master |
| 0.69.1 | Grok (early, no suffix) | 2026-09-13 | v0.69.1 restore fighting gait and correct continuous attack motion (do not merge) | PR #28 |
| 0.69.2 | Grok (early, no suffix) | 2026-09-13 | v0.69.2 walking foot timing (do not merge) | PR #29 |
| 0.69.3 | Grok (early, no suffix) | 2026-09-13 | Add a thin loading bar to splash and title curtain (v0.69.3). | master |
| 0.69.4 | Grok (early, no suffix) | 2026-09-13 | Put three furnace stripes on Beta's back (v0.69.4). | master |
| 0.69.5 | Grok (early, no suffix) | 2026-09-13 | v0.69.5 athletic walking and neutral stances (do not merge) | PR #30 |
| 0.69.6 | Grok (early, no suffix) | — | (version seen only in branch name: codex/walk-pace-v0696) | branch |
| 0.69.7 | Grok (early, no suffix) | 2026-09-13 | v0.69.7: faster run-derived walking and historical enemy arms | PR #31 |
| 0.69.8 | Grok (early, no suffix) | 2026-09-13 | Keep one loading bar that never blanks or resets (v0.69.8). | master |
| 0.69.9 | Grok (early, no suffix) | 2026-09-13 | Make intro Zeta a god-gamer that hijacks Betas (v0.69.9). | master |
| 0.69.10 | Grok (early, no suffix) | 2026-09-13 | Save input remaps as the new default (v0.69.10). | master |
| 0.69.11 | Grok (early, no suffix) | 2026-09-13 | Freeze only the attacker and defender on hitstop (v0.69.11). | master |
| 0.69.12 | Grok (early, no suffix) | 2026-09-13 | Give each caste its own headed brain (v0.69.12). | master |
| 0.69.13 | Grok (early, no suffix) | 2026-09-14 | v0.69.13: new UI and saved Beta on the original arena | PR #33 |
| 0.69.14 | Grok (early, no suffix) | 2026-09-14 | Use the project lead SEVER cover for OG and X banner (v0.69.14). | master |
| 0.69.15 | Grok (early, no suffix) | 2026-09-14 | Restore the 0.69.15 chase camera and fold Mastermind's start (v0.69.43g). | master |
| 0.69.16 | Grok (early, no suffix) | 2026-09-14 | Wheel the slap around the shoulder and cock the torso (v0.69.16). | master |
| 0.69.17 | Grok (early, no suffix) | 2026-09-14 | Match the slap to the 5-frame figure (v0.69.17). | master |
| 0.69.18 | Grok (early, no suffix) | 2026-09-14 | v0.69.18: drive Jabber slap through a verified character-space arc | master |
| 0.69.20 | Grok (early, no suffix) | 2026-09-14 | v0.69.20: cinematic full-body Jabber slap and sideways crowd impact | PR #34 |
| 0.69.21 | Grok (early, no suffix) | 2026-09-15 | Keep loot where it fell and lift knockdowns off the floor (v0.69.21). | master |
| 0.69.21a | Other (a) | 2026-09-15 | v0.69.21a Grok Boss sandbox | PR #36 |
| 0.69.21b | Other (b) | 2026-09-15 | v0.69.21b Codex: Mastermind boss introduction (separate interpretation) | PR #35 |
| 0.69.22 | Grok (early, no suffix) | 2026-09-15 | Fling the Jabber slap as a fast physics muppet whip (v0.69.22). | master |
| 0.69.22c | ChatGPT | 2026-09-15 | v0.69.22c: Mastermind watches during normal waves | PR #38 |
| 0.69.23 | Grok (early, no suffix) | 2026-09-15 | Restore v0.9.2 jabbers and toss the slap (v0.69.23). | master |
| 0.69.24 | Grok (early, no suffix) | 2026-09-15 | Add Codex 21b Mastermind Boss onto the 0.9.2 jabber playable (v0.69.24). | master |
| 0.69.25 | Grok (early, no suffix) | 2026-09-15 | Dim hammer glow and pop strike/gamma impact lights (v0.69.25). | master |
| 0.69.26 | Grok (early, no suffix) | 2026-09-15 | Wobble Gamma beams around center mass and assist rams in the view cone (v0.69.26). | master |
| 0.69.27 | Grok (early, no suffix) | 2026-09-15 | Switch busters from hold-beams to click-bolts at 144 BPM (v0.69.27). | master |
| 0.69.28 | Grok (early, no suffix) | 2026-09-15 | Double buster bolt speed, length, and fire rate (v0.69.28). | master |
| 0.69.29 | Grok (early, no suffix) | 2026-09-15 | Auto-fire buster bolts at 864 BPM (v0.69.29). | master |
| 0.69.30 | Grok (early, no suffix) | 2026-09-15 | Replace the pit grate with the hatch plate and bump/normal maps (v0.69.30). | master |
| 0.69.31 | Grok (early, no suffix) | 2026-09-15 | Lay down the dark hatch as a glossy flat floor (v0.69.31). | master |
| 0.69.32 | Grok (early, no suffix) | 2026-09-15 | Restore the grate, tighten ram/hijack assist, add tiny bolt spread (v0.69.32). | master |
| 0.69.33 | Grok (early, no suffix) | 2026-09-15 | Seat buster bolts on the muzzle (v0.69.33). | master |
| 0.69.34c | ChatGPT | 2026-09-15 | v0.69.34c: combine .33 gameplay with wave-mode Mastermind | PR #39 |
| 0.69.34g | Grok | 2026-09-15 | Restore the v0.69.34g chase camera and keep current DoF (v0.69.45g). | master |
| 0.69.35c | ChatGPT | 2026-09-15 | v0.69.35c: live DoF controls for the ring and Mastermind | PR #40 |
| 0.69.35g | Grok | 2026-09-15 | Closer chase cam and Mastermind depth falloff (v0.69.35g). | master |
| 0.69.36g | Grok | 2026-09-15 | Keep the player sharp and isolate Mastermind blur (v0.69.36g). | master |
| 0.69.37g | Grok | 2026-09-15 | Lower the chase camera 40% (v0.69.37g). | master |
| 0.69.38g | Grok | 2026-09-15 | Raise chase cam 20% and reset DoF to a 10-point scale (v0.69.38g). | master |
| 0.69.39c | ChatGPT | — | (version seen only in branch name: codex/focus-v06939c) | branch |
| 0.69.41c | ChatGPT | 2026-09-15 | v0.69.41c focus globe and saved Camera controls | PR #41 |
| 0.69.42g | Grok | 2026-09-16 | Bury Mastermind's sit-up and spawn him on load (v0.69.42g). | master |
| 0.69.43g | Grok | 2026-09-16 | Restore the 0.69.15 chase camera and fold Mastermind's start (v0.69.43g). | master |
| 0.69.44g | Grok | 2026-09-16 | Restore v0.9.2 player camera position and movement (v0.69.44g). | master |
| 0.69.45g | Grok | 2026-09-16 | Restore the v0.69.34g chase camera and keep current DoF (v0.69.45g). | master |
| 0.69.46g | Grok | 2026-09-16 | Leave Mastermind's head lowered through half the sit-up (v0.69.46g). | master |
| 0.69.47g | Grok | 2026-09-16 | Handoff: v0.69.47g is loaded in the live preview. | master |
| 0.69.48c | ChatGPT | — | (version seen only in branch name: codex/stability-v06948c) | branch |
| 0.69.48g | Grok | 2026-09-16 | Import Codex 2-11 with extra Buster jitter and spread (v0.69.48g). | master |
| 0.69.49g | Grok | 2026-09-16 | Hang the player's idle arms like the enemies and widen stance (v0.69.49g). | master |
| 0.69.50c | ChatGPT | 2026-09-16 | v0.69.50c: fuller intro, Buster tuning and stability fixes | PR #42 |
| 0.69.50g | Grok | 2026-09-16 | Drop stale pose-blend cache on limb and torso swaps (v0.69.50g). | master |
| 0.69.51g | Grok | 2026-09-16 | Rebuild every caste as a sleek tapered chassis (v0.69.51g). | master |
| 0.69.52g | Grok | 2026-09-16 | Dress every caste like Gundams (v0.69.52g). | master |
| 0.69.53g | Grok | 2026-09-17 | Replace box armor with high-poly sloped plates (v0.69.53g). | master |
| 0.69.54g | Grok | 2026-09-17 | Dress every caste like Armored Core (v0.69.54g). | master |
| 0.69.55g | Grok | 2026-09-17 | Roll back the ten new castes (v0.69.55g). | master |
| 0.69.56g | Grok | 2026-09-17 | Add ten new fightable castes (v0.69.56g). | master |
| 0.69.57g | Grok | 2026-09-18 | Ship a 10-wave intro then endless random fives (v0.69.57g). | master |
| 0.69.58g | Grok | 2026-09-18 | Ship player-limb loot, shared air dump, and shield sweep (v0.69.58g). | master |
| 0.69.59g | Grok | 2026-09-18 | Restore Alpha hunt brain, dual-buster aim, and half enemy bolts (v0.69.59g). | master |
| 0.69.60g | Grok | 2026-09-18 | Keep remote version at 0.69.60g until engine.ts can be pushed. | master |
| 0.69.61g | Grok | 2026-09-18 | Jabber hold is a piston punch (v0.69.61g). | master |
| 0.69.62g | Grok | 2026-09-19 | Hide Mastermind until wave 11; keep him off Test (v0.69.62g). | master |
| 0.69.63g | Grok | 2026-09-19 | Ship pending mentions pack (v0.69.63g). | master |
| 0.69.64g | Grok | 2026-09-13 | v0.69.64g heat, aim, shield, Alpha scrap, spread | PR #26 |
| 0.69.65c | ChatGPT | 2026-09-19 | v0.69.65c: horizontal shield sweep and player Buster aim | PR #43 |
| 0.69.66c | ChatGPT | 2026-09-19 | v0.69.66c: fix shield re-hits, hammer conversion, bolt gaps and lighting/input controls | PR #44 |
| 0.69.67g | Grok | 2026-09-21 | Halve Mastermind reveal and stretch the right arm over the pit (v0.69.67g). | master |
| 0.69.68g | Grok | 2026-09-21 | Hang Mastermind's arms and open a chest furnace over the pit (v0.69.68g). | master |
| 0.69.69g | Grok | 2026-09-23 | Label chest-pop arms by the back view (v0.69.69g). | master |
| 0.69.70g | Grok | 2026-09-23 | Bake the project's Zeta model into pit spawns (v0.69.70g). | master |
| 0.69.71g | Grok | 2026-09-23 | Bake the project's camera as the factory default (v0.69.71g). | master |
| 0.69.72g | Grok | 2026-09-23 | Stop sprint heat during a jabber lock and keep skate lamps lit (v0.69.72g). | master |
| 0.69.73g | Grok | 2026-09-24 | Make the shield a hold-to-brace and randomize Beta's door (v0.69.73g). | master |
| 0.69.74g | Grok | 2026-09-24 | Show the live model in the garage, stand the shield up, and match the dump (v0.69.74g). | master |
| 0.69.75g | Grok | 2026-09-24 | Let a dump snapshot ripple the uppercut, then ease back out (v0.69.75g). | master |
| 0.69.76g | Grok | 2026-10-03 | Spawn each Beta with one shield, left or right (v0.69.76g). | master |
| 0.69.77g | Grok | 2026-10-03 | Let a headed Delta hold and dump like the player (v0.69.77g). | master |
| 0.69.78c | ChatGPT | 2026-10-03 | v0.69.78c: restore Delta hammer progression and protect garage edits | PR #45 |
| 0.69.79g | Grok | 2026-10-05 | Kill an enemy Beta once it has no legs (v0.69.79g). | master |
| 0.69.80g | Grok | 2026-10-11 | Fire Mastermind's eye beams in Boss mode (v0.69.80g). | master |
| 0.69.81g | Grok | 2026-10-11 | Aim both eye beams at the player (v0.69.81g). | master |
| 0.69.82c | ChatGPT | 2026-10-11 | v0.69.82c: Mastermind beam performance and shield collision | PR #46 |
| 0.69.83c | ChatGPT | 2026-10-11 | feat: complete Mastermind Boss encounter in v0.69.83c | master |
| 0.69.85c | ChatGPT | 2026-10-11 | v0.69.85c: Mastermind fight with reliable arm pickup and contact | PR #47 |
| 0.69.86g | Grok | 2026-10-13 | Make the load bar follow the splash (v0.69.86g). | master |
| 0.69.87g | Grok | 2026-10-16 | Raise sprint and enemy hammers, and warm Mastermind at boot (v0.69.87g). | master |
| 0.69.88g | Grok | 2026-10-16 | Verify the current playable branch (0.69.88g; do not merge) | PR #48 |
| 0.69.89c | ChatGPT | 2026-10-21 | feat: give Mastermind rectangular robotic arms in v0.69.89c | master |
| 0.69.90c | ChatGPT | 2026-10-21 | v0.69.90c: sculpt lean Mastermind arms and body-led slap | master |
| 0.69.91c | ChatGPT | 2026-10-21 | feat: explicit limb swaps, stronger eject and moving break audio v0.69.91c | master |
| 0.69.92c | ChatGPT | 2026-10-21 | feat: weight Mastermind slap and intensify consume furnace (0.69.92c) | master |
| 0.69.93c | ChatGPT | 2026-10-21 | docs: record approved 0.69.93c reference slap camera and mist scope | master |
| 0.69.95c | ChatGPT | 2026-10-21 | Restore original limb break sounds in v0.69.95c | master |
| 0.69.96c | ChatGPT | 2026-10-21 | v0.69.96c: rebuild Mastermind mechanical arms and match reference slap timing | master |
| 0.69.97c | ChatGPT | 2026-10-21 | v0.69.97c: head-local consume voice and fixed twenty-second sequence | master |
| 0.69.97g | Grok | — | (version seen only in branch name: grok/feed-and-bat-v06997g) | branch |
| 0.69.98c | ChatGPT | 2026-10-21 | v0.69.98c: closed fists, smoother Mastermind motion and closer bat camera | PR #49 |
| 0.69.99g | Grok | — | (version seen only in branch name: grok/furnace-toss-v06999g) | branch |
| 0.69.100c | ChatGPT | 2026-10-22 | docs: record approved 0.69.100c boss correction scope before code | master |
| 0.69.100d | Dot (ChatGPT agent) | 2026-10-22 | SEVER 0.69.100d — boss motion, cargo ownership and consume-clock corrections | PR #50 |
| 0.69.101g | Grok | — | (version seen only in branch name: grok/boss-pressure-v069101g) | branch |
| 0.69.102d | Dot (ChatGPT agent) | 2026-10-22 | feat: add randomized confirmed-hit hammer and jabber audio (0.69.102d) | master |
| 0.69.103d | Dot (ChatGPT agent) | 2026-10-22 | 0.69.103d: hammer dump-only / jabber chip hit audio | PR #51 |
| 0.69.104g | Grok | — | (version seen only in branch name: grok/sfx-louder-v069104g) | branch |
| 0.69.105g | Grok | — | (version seen only in branch name: grok/kick-jabber-v069105g) | branch |
| 0.69.106g | Grok | — | (version seen only in branch name: grok/aim-turn-v069106g) | branch |
| 0.69.107g | Grok | — | (version seen only in branch name: grok/floor-marks-v069107g) | branch |
| 0.69.108g | Grok | — | (version seen only in branch name: grok/spatial-v069108g) | branch |
| 0.69.109g | Grok | 2026-10-22 | 0.69.109g: breakable shield, heat, and block walk | PR #52 |
| 0.69.110g | Grok | 2026-10-22 | 0.69.110g: harder enemy dumps, tougher player hammers | PR #53 |
| 0.69.111g | Grok | 2026-10-22 | 0.69.111g: cyber cave reverb | PR #54 |
| 0.69.112g | Grok | 2026-10-22 | 0.69.112g: E swaps left, F swaps right, Q ejects | PR #55 |
| 0.69.113g | Grok | 2026-10-23 | 0.69.113g: Q left arm, E right arm, eject order | PR #56 |
| 0.69.114g | Grok | 2026-10-24 | 0.69.114g: new hit sounds twice as loud | PR #57 |
| 0.69.115g | Grok | 2026-10-24 | 0.69.115g: mountain valley, off-arm, body bumps | PR #58 |
| 0.69.116c | ChatGPT | 2026-10-24 | 0.69.116c: remove boss reveal hitch, bound spatial audio, repair tests | PR #59 |
| 0.69.116g | Grok | 2026-10-24 | 0.69.116g: quieter valley, louder bolts, jabber holds | PR #60 |
| 0.69.117d | Dot (ChatGPT agent) | 2026-10-24 | Draft: authored roll + 116c performance integration (0.69.117d) | PR #61 |
| 0.69.118d | Dot (ChatGPT agent) | — | (version seen only in branch name: dot/roll-animation-v069118d) | branch |
| 0.69.118g | Grok | 2026-10-24 | 0.69.118g: louder hammer dumps | PR #62 |
| 0.69.119c | ChatGPT | 2026-10-25 | 0.69.119c: double enemy hammer damage | PR #63 |
| 0.69.120c | ChatGPT | 2026-10-25 | 0.69.120c: allow torso destruction with attached limbs | PR #64 |
| 0.69.121c | ChatGPT | 2026-10-25 | 0.69.121c: halve shield health and vent gas from broken joints | PR #65 |
| 0.69.122d | Dot (ChatGPT agent) | 2026-10-25 | 0.69.122d: import grounded roll, smooth exit and faster hop-up | PR #66 |
| 0.69.123d | Dot (ChatGPT agent) | 2026-10-25 | 0.69.123d — roll/get-up corrections and quieter hammer dump | PR #67 |
| 0.69.124g | Grok | 2026-10-25 | 0.69.124g: quieter dump, earlier Delta wind | PR #68 |
| 0.69.125g | Grok | 2026-10-25 | 0.69.125g: earlier Delta wind | PR #69 |
| 0.69.126g | Grok | 2026-10-25 | 0.69.126g: player jabber wobble | PR #70 |
| 0.69.127d | Dot (ChatGPT agent) | — | (version seen only in branch name: dot/startup-smoothing-v069127d) | branch |
| 0.69.127g | Grok | 2026-10-25 | 0.69.127g: longer jabber lock, tougher heads | PR #71 |
| 0.69.129d | Dot (ChatGPT agent) | 2026-10-25 | 0.69.129d: startup readiness and jabber pose repair | PR #72 |
| 0.69.130g | Grok | 2026-10-25 | 0.69.130g: tougher heads, looser Gamma aim | PR #73 |
| 0.69.131g | Grok | 2026-10-25 | 0.69.131g: camera can leave the platform | PR #74 |
| 0.69.132d | Dot (ChatGPT agent) | 2026-10-25 | 0.69.132d: supplied limb-break sound variations | PR #75 |
| 0.69.133g | Grok | 2026-10-25 | 0.69.133g: shatter when a piece leaves | PR #76 |
| 0.69.134d | Dot (ChatGPT agent) | 2026-10-25 | 0.69.134d: normal-mode music and clear neon reverb | PR #77 |
| 0.69.135g | Grok | 2026-10-26 | 0.69.135g: sound menu and doubled music | PR #78 |
| 0.69.136g | Grok | 2026-10-26 | 0.69.136g: hijack clip and louder music | PR #79 |
| 0.69.137g | Grok | 2026-10-26 | 0.69.137g: one shield, Delta hammer, cool hips | PR #80 |
| 0.69.138g | Grok | 2026-10-26 | 0.69.138g: free head dump and flying smoke | PR #81 |
| 0.69.139g | Grok | 2026-10-26 | 0.69.139g: head jump, eject boom, Gamma spread, floor marks | PR #82 |
| 0.69.140g | Grok | 2026-10-26 | 0.69.140g: lights back, player hammer up | PR #83 |
| 0.69.141d | Dot (ChatGPT agent) | 2026-10-26 | 0.69.141d: fix Gamma and player bolt spawn crash | PR #84 |
| 0.69.142d | Dot (ChatGPT agent) | 2026-10-26 | 0.69.142d — laptop render-budget comparison + frame diagnostics (draft) | PR #85 |
| 0.69.143d | Dot (ChatGPT agent) | 2026-10-27 | 0.69.143d — correct target-relative render governor (draft) | PR #86 |
| 0.69.143g | Grok | 2026-10-27 | 0.69.143g: quieter music | PR #87 |
| 0.69.144c | ChatGPT | 2026-10-27 | v0.69.144c: preserve fidelity while reducing render overhead | PR #88 |
| 0.69.145c | ChatGPT | 2026-10-27 | v0.69.145c: reduce lighting and focus shader cost without reducing fidelity | PR #89 |
| 0.69.146g | Grok | 2026-10-27 | 0.69.146g: quieter mix | PR #90 |
| 0.69.147g | Grok | 2026-10-27 | 0.69.147g: quieter effects | PR #91 |
| 0.69.148g | Grok | 2026-10-27 | 0.69.148g: stick look and d-pad menus | PR #92 |
| 0.69.149g | Grok | 2026-10-27 | 0.69.149g: cool headed hammers and caste waves | PR #93 |
| 0.69.150d | Dot (ChatGPT agent) | 2026-11-03 | 0.69.150d: seamless title-menu music | PR #94 |
| 0.69.151g | Grok | 2026-11-19 | 0.69.151g: title robot spares | PR #95 |
| 0.69.152g | Grok | 2026-11-19 | 0.69.152g: music under the loading bar | PR #96 |
| 0.69.153d | Dot (ChatGPT agent) | 2026-11-22 | SEVER v0.69.153d: player onboarding and run progression | PR #97 |
| 0.69.154g | Grok | 2026-11-25 | 0.69.154g: title music before the loading bar | PR #98 |
| 0.69.155d | Dot (ChatGPT agent) | 2026-11-26 | SEVER v0.69.155d: polish startup, wave pacing, dive, boss, and Bluetooth controls | master |
| 0.69.159d | Dot (ChatGPT agent) | 2026-11-26 | [Draft] SEVER 0.69.159d — Epsilon pressure and hammer feedback | PR #99 |
| 0.69.160d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.160d: unified menus and endless progression | PR #100 |
| 0.69.161d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.161d: Mastermind model, animation, and fight pass | PR #101 |
| 0.69.162d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.162d: run soundtrack rotation | PR #102 |
| 0.69.163d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.163d: Mastermind reference rebuild and reach | PR #103 |
| 0.69.164d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.164d: adaptive enemies and ram impact | PR #104 |
| 0.69.165d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.165d: Mastermind attack motion and balance | PR #105 |
| 0.69.166d | Dot (ChatGPT agent) | 2026-11-27 | Promote verified SEVER 0.69.166d to master | PR #106 |
| 0.69.167d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.167d: Mastermind attacks at 5× | PR #108 |
| 0.69.168d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.168d: Mastermind seated silhouette, longer reach and lighting | PR #109 |
| 0.69.169d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.169d: planted Mastermind legs and four-second eye beam | PR #110 |
| 0.69.170d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.170d: armless enemy kicks and Alpha repair priority | PR #111 |
| 0.69.171d | Dot (ChatGPT agent) | 2026-11-27 | SEVER 0.69.171d: grounded slams and actual midair hitstop | PR #112 |
| 0.69.172d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.172d: Delta hammer heat and recovery | PR #113 |
| 0.69.173d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.173d: head ram, trail, and Delta heat | PR #114 |
| 0.69.174d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.174d: detached-head recovery | PR #115 |
| 0.69.175d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.175d: swept hijack contact | PR #116 |
| 0.69.176d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.176d: soundtrack seam recuts | PR #118 |
| 0.69.177d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.177d: Mastermind foot contact | PR #119 |
| 0.69.178d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.178d: Mastermind fist contact and warning | PR #120 |
| 0.69.179d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.179d: Buster beam depth | PR #121 |
| 0.69.180d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.180d: throw arm chunks at Mastermind | PR #122 |
| 0.69.181d | Dot (ChatGPT agent) | 2026-11-27 | SEVER v0.69.181d: dropped part health persists | PR #123 |
| 0.69.182d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.182d: side-roll hammer and Mastermind arm health | PR #124 |
| 0.69.183d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.183d: remove exterior arena blocks | PR #125 |
| 0.69.184d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.184d: double legless crawl speed | PR #126 |
| 0.69.185d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.185d: grounded combat and Mastermind reveal | PR #127 |
| 0.69.186d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.186d: restore crawl motion and one-leg guard | PR #128 |
| 0.69.187d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.187d: prone Jabber and Test loadouts | PR #129 |
| 0.69.188d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.188d: menu-to-arena shader hitch | PR #130 |
| 0.69.189d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.189d: fluid Mastermind transitions and loose-part floor support | PR #131 |
| 0.69.190d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.190d: stationary prone hammer | PR #132 |
| 0.69.191d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.191d: prototype subtitle | PR #133 |
| 0.69.192d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.192d: title-screen alignment | PR #134 |
| 0.69.193d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.193d: prone contact and one-arm neutral | PR #135 |
| 0.69.194d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.194d: fast prone hammer recovery | PR #136 |
| 0.69.195d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.195d: Mastermind visuals and laser | PR #137 |
| 0.69.196d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.196d: Mastermind impact and R-pods | PR #138 |
| 0.69.197d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.197d: head-ram neck priority | PR #139 |
| 0.69.198d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.198d: ground-slam spectacle | PR #140 |
| 0.69.199d | Dot (ChatGPT agent) | 2026-11-28 | SEVER 0.69.199d: Mastermind furnace top-up and scrap markers | PR #141 |
| 0.69.200d | Dot (ChatGPT agent) | 2026-11-29 | SEVER 0.69.200d: title-screen hardware acceleration note | PR #142 |
| 0.69.201d | Dot (ChatGPT agent) | 2026-11-29 | SEVER 0.69.201d: Mastermind every 15 waves | PR #143 |
| 0.69.202d | Dot (ChatGPT agent) | 2026-11-29 | SEVER 0.69.202d: minor normal-roll wear | PR #144 |
| 0.69.203d | Dot (ChatGPT agent) | 2026-11-29 | SEVER 0.69.203d: keep combat music through Mastermind | PR #145 |
| 0.69.204d | Dot (ChatGPT agent) | 2026-11-29 | SEVER 0.69.204d: floor parts and Now Playing | PR #146 |
| 0.69.205d | Dot (ChatGPT agent) | 2026-11-30 | SEVER 0.69.205d: right-side Now Playing and remove Loop 3 | PR #147 |
| 0.69.206d | Dot (ChatGPT agent) | 2026-11-30 | SEVER 0.69.206d: heavy loose modules | PR #148 |
| 0.69.207d | Dot (ChatGPT agent) | 2026-11-30 | SEVER 0.69.207d: keep dropped parts flat and audit coordinate boundaries | PR #149 |
| 0.69.208d | Dot (ChatGPT agent) | 2026-11-30 | SEVER 0.69.208d: true 3D rigid-body loot physics | PR #150 |
| 0.69.209d | Dot (ChatGPT agent) | 2026-11-30 | SEVER 0.69.209d: repair Loop 6 repeat seam | PR #151 |
| 0.69.210d | Dot (ChatGPT agent) | 2026-11-30 | SEVER 0.69.210d: detached limbs settle and articulate | PR #152 |
| 0.70.1 | Grok (early, no suffix) | 2026-09-13 | v0.70.1: industrial rendering with smooth gray plastic floor | PR #32 |
