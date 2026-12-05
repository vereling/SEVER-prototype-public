# Decisions

Durable product/architecture choices. Newest first. One block per decision. Do not relitigate in passing—the owner must explicitly reopen. A newer block may supersede an older one.

## 2026-11-19 - Title robot spares (v0.69.151g)

Owner said go. The loading bar builds one hidden spare of each caste, including Alpha, plus one Zeta. The title fight wakes a spare when it needs a body. A death frame only plays the death. After those spares are used, a new body is built on a later frame, not in the death. Cut from 0.69.150d. Not merged. Shared play stays 0.69.103d.

## 2026-10-27 - Cool headed hammers, caste waves, buster buzz (v0.69.149g)

Owner said all go. A Delta with its head does not heat its hammer. No glow, no steam, no pop. Once the head is gone, the hammer can still overheat. Wave 11 is five Gammas, 12 five Deltas, 13 five Betas, 14 five Alphas, 15 five Epsilons. Mastermind moves to wave 16. Later waves stay five random castes. A Gamma buster vibrates a little while it fires, including one the player stole. Cut from 0.69.148g. Not merged. Shared play stays 0.69.103d.

## 2026-10-27 - Stick look and d-pad menus (v0.69.148g)

Owner said all go. Right-stick camera speed doubles, from 22 / 16 to 44 / 32. Mouse look stays. The look slider still scales on top. The d-pad moves through title, pause, and end-card rows. A chooses the highlighted row. Left and right change a slider. Pressing A on a menu does not queue a roll. Cut from 0.69.147g. Not merged. Shared play stays 0.69.103d.

## 2026-10-27 - Quieter effects (v0.69.147g)

Owner said go. Sound effects drop another 10%, from 0.945 to 0.8505. Music stays at 0.648. The effects slider at 100 still means the new level. Cut from 0.69.146g. Not merged. Shared play stays 0.69.103d.

## 2026-10-27 - Quieter mix (v0.69.146g)

Owner said all go. Effects drop 10%, from 1.05 to 0.945. Music drops 10%, from 0.72 to 0.648. The sliders at 100 still mean these new levels. Cut from 0.69.145c. Not merged. Shared play stays 0.69.103d.

## 2026-10-27 - Equivalent renderer work reduction (v0.69.144c)

Owner approved a full review and performance pass on 143d, preserving fidelity and targeting RTX 5060 60fps+. Compatible opaque Phong meshes may be rendered as instances while original rig nodes remain authoritative for gameplay, heat and ownership. Per-instance inverse-transpose normals preserve sheared joint lighting. Sparse scenes retain ordinary draws; composer world matrices update once. Both arena and boss shader variants warm before readiness. Unchanged rigid pose callbacks are skipped. Lighting budgets, effects, focus, geometry, animations, controls and tuning remain unchanged. `?renderBatch=off` supplies a renderer bypass, not a pristine-143d rollback. Target-hardware performance still requires measurement; desktop results are not laptop certification. Draft PR88, no merge/deployment or shared-play change.

## 2026-10-26 - Lights back, player hammer, title audio (v0.69.140g)

Owner said all go. The floor marks and the duller grate are gone. Lighting is back to 0.69.138g. The player's hammer does 25% more damage on dumps, spins, and jabs. Enemy hammers are unchanged. The title fight plays when the browser already allowed audio, and the first click or key opens it when the browser was waiting. The run track still stays off the title. Cut from 0.69.139g. Not merged. Shared play stays 0.69.103d.

## 2026-10-26 - Head jump, eject boom, wider Gamma, floor marks (v0.69.139g)

Owner said all go. Head jump plays when your head leaves the body and on each head-attack click. The headbutt uses the jabber hit. Eject explosion plays at the body when it blows. Gamma shots spread wider, and wider still around a lone head. The player's buster stays tight. The floor now draws a streak under a bolt, a bar under a visor, and a disc under a round glow. The grate's glossy orb is pulled back so the mark reads. Cut from 0.69.138g. Not merged. Shared play stays 0.69.103d.

## 2026-10-26 - Free head dump, flying smoke (v0.69.138g)

Owner said all go. The first hammer dump while the player is only a head sends them flying and does not take health or cook the head. A second dump in that same moment is part of the free one. The next dump hits. Getting a torso arms it again. A real break also puts a lighter share of the existing joint smoke on the broken end of the flying piece. Swaps stay quiet. No new assets. Cut from 0.69.137g. Not merged. Shared play stays 0.69.103d.

## 2026-10-26 - One shield, Delta hammer, cool hips (v0.69.137g)

Owner said go. An Alpha with a shield will not take another. If both arms are shields, the right one drops. An Alpha with a hammer uses the Delta hold: one hammer, the early close, the feint, and the release in reach. A laser Alpha still plays like a Gamma. The Delta brain is unchanged. A hip ball clears whenever that leg's heat is back down, even if the paint cache already recorded a cool paint. Cut from 0.69.136g. Not merged. Shared play stays 0.69.103d.

## 2026-10-26 - Hijack clip, louder music (v0.69.136g)

Owner said all go. A hijack plays the supplied clip once, at the body, at its original pitch, on the effects bus. The tackle still uses the old thud. Music at 100 doubles again, from 0.36 to 0.72. Cut from 0.69.135g. Not merged. Shared play stays 0.69.103d.

## 2026-10-26 - Sound menu, doubled music (v0.69.135g)

Owner said all go. The music bus doubles from 0.18 to 0.36. Title and pause get a Sound menu. Effects and Music sliders sit at 100 for that mix. 0 silences that bus. Mute still kills everything. Cut from 0.69.134d. Not merged. Shared play stays 0.69.103d.

## 2026-10-26 - Normal-mode music and clearer reverb (v0.69.134d)

Owner said all go. Normal Start plays the supplied intro once, then the loop until death or pause. Pause holds the place. Title, Test, and Boss do not play it. The old drone is gone. Music stays dry. The room is brighter and clearer, and farther sounds keep more highs. Socket shatters and the open camera stay. Not merged. Shared play stays 0.69.103d.

## 2026-10-25 — Actual startup readiness and victim-owned jabber reaction (v0.69.129d)

Owner approved new 129d from updated 127g, including implementation and draft publication, but not merge/deployment. The loading bar counts completed preparation stages rather than elapsed time; the artificial two-second minimum is removed. Full scene compile, hidden-surface/ejection/joint-gas warm-up and restored first composer frame remain required before Start. Stages yield paint opportunities; failures offer retry, and bounded missing-asset/audio fallbacks do not trap loading.

Audio graphs, noise/impulse buffers and supplied sample decoding are prepared silently. Audible enable/resume and drone start remain gesture-driven. A shared 180 Hz wet-input high-pass reduces reverb low-end only; dry impacts, source gains, spatial-pool limits and cliff-echo timing remain unchanged. Final tone needs owner listening.

Gameplay uses invalidated saved-pose snapshots without aliasing Garage's mutable edits. Missing books/clips cache until a save/storage/resume revision invalidates them. Glyph textures may be shared only inside one renderer-owned cache; Garage keeps its independent textures. This refines the historical per-mesh glyph safeguard without sharing textures across renderers.

Held jabber contact retains the attacker's ordinary impact stop, but only a genuine victim `stunLock` selects the received-lock wobble. All 127g damage, shield/head HP, burst/lock duration, wind immunity and control lifecycle remain. Distinct inherited roll/reduced-motion lock inconsistencies are recorded separately, not repaired by this scope.

## 2026-10-25 - Shatter when a piece leaves (v0.69.133g)

Owner said go. One shatter plays at the socket when an arm, leg, chest, or head leaves a body. That includes a sever, an overheat pop, an eject, a death that throws the remaining pieces, and a swap. The sound does not follow the piece. The later husk blast stays an explosion. Possessing a body, the test-body menu, and the boss door props stay silent. An empty clip pool loads again for the next break and does not replay a missed cue. Cut from 0.69.132d. Not merged. Shared play stays 0.69.103d.

## 2026-10-25 - Camera can leave the platform (v0.69.131g)

Owner said go. The chase camera is no longer pulled inside the old pit radius. Bodies still stop at the edge. Pillars still push the camera aside, and it still cannot drop through the floor. Cut from 0.69.130g. Not merged. Shared play stays 0.69.103d.

## 2026-10-25 - Tougher heads, looser Gamma aim (v0.69.130g)

Owner said go. Every head doubles again: Zeta 520, Epsilon/Gamma/Alpha 300, Delta/Beta 380. Enemy Gamma streams, including an Alpha with a Gamma arm, aim at mid-torso and wander twice as far. Rate, damage, and the player's buster stay. While the player is jabbing, lock wobble, flinch, and the two-frame gait hitch do not touch that pose. A received lock still blocks a new attack. A roll still breaks it. Cut from 0.69.129d. Not merged. Shared play stays 0.69.103d.

## 2026-10-25 - Longer jabber lock, tougher heads (v0.69.127g)

Owner said all go. Every head has double health. Shield health is 150. A jabber lock lasts twice as long: the burst is 1.44 seconds and each connect locks for 0.4. The lock hits the body that was struck, not the one swinging. The player cannot attack during it. A roll breaks it, and a later hit can lock them again. A winding player or a winding Delta is not locked. Every enemy with a jabber uses it, including a blocking Beta, and that jabber arm takes damage while the shield is up. A head butt plays the jabber sound and deals 52. Cut from 0.69.126g. Not merged. Shared play stays 0.69.103d.

## 2026-10-25 - Player jabber wobble (v0.69.126g)

Owner said go. A jabber's hit-stop wobbles the player the same way it already wobbles an enemy, including while they are swinging. The pose keeps playing during that stop so the wobble shows. On the ground, movement and attacks stay frozen. In the air, the lock does not hang the body: they keep their speed and fall. Cut from 0.69.125g. Not merged. Shared play stays 0.69.103d.

## 2026-10-25 - Earlier Delta wind (v0.69.125g)

Owner said go. The 6.5 meter wind was still too late. A headed Delta with a hammer starts the wind at about 13 meters. The dump still releases only in reach. Dump volume stays at 0.64. Cut from 0.69.124g. Not merged. Shared play stays 0.69.103d.

## 2026-10-25 - Quieter dump, earlier Delta wind (v0.69.124g)

Owner said all go. The complete hammer-dump cue drops another 20 percent, from 0.8 to 0.64, both layers. Other hits stay. A headed Delta with a hammer starts the wind while closing, at about 6.5 meters instead of 3.7. The dump still releases only in reach. Alpha wind and headless Delta spam stay. Cut from 0.69.123d. Not merged. Shared play stays 0.69.103d.

## 2026-10-25 - Half shield capacity and broken-joint gas (v0.69.121c)

Owner authorized shared Beta shield HP 600 → 300, including player/enemy equipped shields. Blocking rules, incoming damage, heat gain/cooling and other limb HP remain unchanged; this supersedes earlier shield-capacity preservation notes.

Broken player/enemy joints and Mastermind's severed shoulder emit a strong pale gas jet for 2.5 simulation seconds, tapering over the final 0.85 seconds. Existing puffs dissipate shortly afterward. The emitter follows the exposed socket, while released gas drifts independently. A graft, changed socket, removed/hidden owner or scene reset stops emission. Voluntary swaps, test loadout changes and pre-spawned loot do not count as damage breaks.

The effect uses one prewarmed instanced plane mesh, 32 emitter slots and 384 reusable puffs; saturation replaces visual slots only. No added lights, gas textures, per-break GPU resources, combat retuning or animation changes. 120c torso vulnerability and 119c enemy hammer damage remain. No merge, deployment or shared-play promotion.

## 2026-10-25 - Torso vulnerability with limbs attached (v0.69.120c)

Owner authorized removing the arm and leg protections: torso hits must damage and be able to destroy the torso even with arms or legs attached. This supersedes the player arm-based torso targeting exclusion/damage redirection and the shared leg-based torso 1 HP floor. Actual raised shields still intercept frontal hits; Test invincibility and player head-to-torso routing remain. Destroying a torso sheds every remaining attached arm and leg as ordinary loot, preserving source, side, arm verb, heat and enemy-food eligibility; the surviving head rolls as before. Existing 119c enemy hammer damage, audio, animation and visuals remain. No merge or deployment.

## 2026-10-25 - Double enemy hammer damage (v0.69.119c)

Owner authorized doubling enemy hammer damage and selected completed118g as the base, including its roll and performance integration. All non-player hammer contacts deal twice their118g damage, including dumps, spins and acquired hammers. Existing Delta/Alpha bonuses remain layered underneath. Player hammer damage, non-hammer damage, health, timing, animations, sound levels and visuals are unchanged. This supersedes earlier damage-preservation notes only for enemy hammers. No unfinished118d integration, merge or deployment.

## 2026-10-24 - Louder hammer dumps (v0.69.118g)

Owner said go. The hammer sample on a connected dump is twice as loud, 0.7 to 1.4. Jabber hits stay at 0.7, including the jabber layered under a dump. Dump damage is unchanged. Cut from 0.69.117d. Not merged. Shared play stays 0.69.103d.

## 2026-10-24 - Quieter valley, louder bolts, jabber holds (v0.69.116g)

Owner said all go. The valley keeps its cliff slaps. The low rumble is eased off. The gamma shot is twice as loud, and a jabber hit plays where the bolt lands. A hammer dump plays the hammer hit and a jabber hit together, once, at the impact. Anyone with a jabber arm, in reach of the player, holds a short repeating burst about every three seconds, then goes back to single jabs. Hammers, shields, lasers, and swords do not. Cut from 0.69.115g. Not merged. Shared play stays 0.69.103d.

## 2026-10-24 - Mountain valley, off-arm, body bumps (v0.69.115g)

Owner said all go. Far hits stay audible. The room is a mountain valley: a little air up close, long cliff echoes far away, and the hit itself does not vanish. The other arm still fires while a jabber attack is held, including through that punch's hit-stop. A roll bumps the near leg for 16, or the torso if they have no legs, once per enemy per roll. A sprint tackle hits the torso for 40 and still bowls them over. No torso, then the head, then a leg. The old 102 number on that dive is gone. Hammer dumps stay. Cut from 0.69.114g. Not merged. Shared play stays 0.69.103d.

## 2026-10-24 - New hit sounds twice as loud (v0.69.114g)

Owner said all go. The hammer and jabber samples play at 0.7 instead of 0.35. That is twice as loud on each new hit voice. The older synth sounds, music, and the furnace voice stay where they are. Cut from 0.69.113g. Not merged. Shared play stays 0.69.103d.

## 2026-10-23 - Q left arm, E right arm, eject order (v0.69.113g)

Owner said all go, and the eject keys are written in that order. Q swaps the left arm. E swaps the right arm. Eject is R, F, C, X, Z, then Left Ctrl. Mouse attacks stay on the buttons. Controller buttons stay. An untouched save of the previous keyboard factory picks this up and keeps its pad buttons. A custom layout stays. Cut from 0.69.112g. Not merged. Shared play stays 0.69.103d.

## 2026-10-22 - E swaps left, F swaps right, Q ejects (v0.69.112g)

Owner said all go. On the keyboard, swap left is E, swap right is F, and Q ejects again. Ctrl, Z, X, C, and R still eject. F no longer ejects, so it does not do both. Controller buttons are unchanged. An untouched save of the previous Q-left / E-right factory picks up the new keys and keeps its pad buttons. A custom key layout stays. Cut from 0.69.111g. Not merged. Shared play stays 0.69.103d.

## 2026-10-22 - Cyber cave reverb (v0.69.111g)

Owner said all go. A hit beside you keeps a little cave. A hit across the pit falls into a lot more of it, duller and mostly wet. The shared tail is a 1.28 second cyber cave: bright early slaps, then a darker bloom. It replaces the 0.34 second bright room. The furnace voice keeps its own place. Menu clicks, music, and the death sting stay direct. Cut from 0.69.110g. Not merged. Shared play stays 0.69.103d.

## 2026-10-22 - Harder enemy dumps, tougher player hammers (v0.69.110g)

Owner said the previous all go included the hammer changes. A Delta or Alpha hammer dump deals twice the damage it did in 0.69.109g. Spins stay at the 1.5 enemy bonus. The player's own dumps are unchanged. A hammer the player is holding has twice a normal arm's health, 168 instead of 84. Enemy hammers are unchanged. Cut from 0.69.109g. Not merged. Shared play stays 0.69.103d.

## 2026-10-22 - Breakable shield, heat, and block walk (v0.69.109g)

Owner said all go. A raised shield, on a Beta or picked up, has 600 health and still takes 4% of a hit. Hammer spins take that same cut. Damage heats the plate and it cools when the beating stops. One hit cannot flash it white. After more than 15% of the door is gone, it stays dull between hits. The player walks while blocking and moving. Standing still keeps the wide plant. Enemy Betas stay planted. Sprint stays off while the door is up. Cut from 0.69.108g. Not merged. Shared play stays 0.69.103d.

## 2026-10-22 - Scattered loot and spatial effects (v0.69.108g)

Owner said all go. A dropped part slides about 0.9 meters away from parts already on the ground, then stops at the wall like any other drop. Action sounds come from where they happen, and the listener stays on the camera. A sound next to you stays dry. A sound across the pit gets quieter, duller, and more of one short bright room, about a third of a second. Menu clicks, music, and the death sting stay in the ears. The furnace voice keeps its own place. Cut from 0.69.107g. Not merged. Shared play stays 0.69.103d.

## 2026-10-22 - Floor marks are A, L, and T (v0.69.107g)

Owner said all go. A dropped arm shows A, a leg shows L, and a torso shows T. Left and right no longer change the letter. Heads keep the plain ring. Hover names and graft text stay. Cut from 0.69.106g. Not merged. Shared play stays 0.69.103d.

## 2026-10-22 - Delta windup turn and forward laser cone (v0.69.106g)

Owner said go for both. A headed Delta can turn while pressing or winding a hammer. The dump still holds his facing. A non-player laser, including a Gamma and an Alpha carrying a Gamma arm, stays inside a 60-degree cone in front of the shoulders. A target behind that cone holds the nearest forward edge until the body turns. Cut from 0.69.105g. Not merged. Shared play stays 0.69.103d.

## 2026-10-22 - Kicks use the jabber sound (v0.69.105g)

Owner said go. A connected kick, from the player or an enemy, plays one jabber sample. A miss stays silent. One strike still plays once if it hits the boss, a crowd, and a loose part. Hammer dumps stay on the hammer sounds. Damage and volume are unchanged. Cut from 0.69.104g. Not merged. Shared play stays 0.69.103d.

## 2026-10-22 - Sound effects 50% louder (v0.69.104g)

Owner said all go for sound effects 50% louder, not double. The shared effects bus goes from 0.7 to 1.05. Music stays 0.18. Hit samples and the furnace voice use that bus, so they rise with it. Cut from shared play 0.69.103d. Not merged.

## 2026-10-22 - Closer Mastermind, harder repair, softer player hits (v0.69.101g)

Owner said all go: double consume heal, halve the damage the player does to Mastermind, and let him extend further into the arena. Heal is 24, cap stays 1200. Stolen-arm damage is 52.5. Fist and player-laser hits are halved at the swing and the bolt. His slam damage to the player is unchanged. The anchor moves from 15 meters outside the rim to 7.5. Six meters clipped a hanging arm through the deck, so 7.5 is the closer stand that still clears it. The deck guard allows a 6-meter body overhang instead of pushing him back outside the rim. Cut from 0.69.100d. Not merged.

## 2026-10-22 - Consume throws (v0.69.99g)

During the consume phase, enemies move at double speed. A carrier stops inside throwing range and plays a fast, exaggerated cock-and-whip, then releases the part. The part follows a gravity arc and disappears inside the furnace. That replaces walking the part into the mouth. Mastermind's .98c fists, slap, damage, and consume voice stay.

## 2026-10-21 - Closed fists, continuous transitions and stronger stolen-arm recoil (v0.69.98c)

Owner explicitly replaced the flat slap with closed fists, requested a whole-sequence smoothing pass, more visible reactions to hits from stolen arms, and less carrying-camera pullback. This supersedes .84c/.94c/.96c open-palm requirements; keep video contact209/24s and planted aftermath361/24s, damage/ownership, matte black/full-arm DOF, body/platform clearance and .97c consume audio/twenty-second sequence.

Curl both finger joints through preparation, impact, loose carry and recovery. The real closed-finger support reaches local+Z=.94766546, requiring a3.081world-unit wrist target for floor clearance. Use the closed hand's knuckle bar as the shared player/weapon grip at(0,-7.02,.35), not the old extended fingertips; the wrist was too far up the arm to keep the closed fist above the deck. Fit the full arm swing with oriented bounds and the actual view frustum, preserving camera collision and saved-setting restoration.

An actual damaging stolen-arm contact starts1.45s of overlapping chest/neck/free-arm recoil, directed away from the contact side; misses and duplicate contacts do not react. Hitstop/pause freeze it. Capture the current pose on sever, preserve full wrist rotation during retrieval, lift before rolling the loose arm, ease the good arm home, and blend reveal/consume gaze transitions. No faster swing, carrier AI or gaze-rule integration from Grok .97g in this package.

## 2026-10-21 - Head-local consume voice and fixed twenty-second sequence (v0.69.97c)

Owner supplied `Ｉ　ｗｉｌｌ　ｃｏｎｓｕｍｅ．.mp3` and explicitly approved one cue at consume start, emitted from Mastermind's moving head, with the phase lasting20 seconds from the sound. The complete sequence is3.2s opening,14.2s feeding and2.6s closing. No-food/no-carrier conditions no longer end it early. Pause freezes the sequence and voice together; heal amount, cap and deposit requirements remain.

Keep the supplied file byte-for-byte in `public/sfx/mastermind-consume.mp3`; preload/decode once and downmix for one head-local HRTF emitter through existing SFX/mute. Camera position/orientation is the listener. The18.48s clip plays at its original rate, without looping; pause resumes from phase time. Exit, death, reset and engine disposal stop the cue; late loading must never restart an exited phase. This does not restore the rejected limb-break sample.

Grok's parallel `grok/feed-and-bat-v06997g`/`c042311` is separate: faster bat/recoil, player-facing gaze and earlier carriers. Do not silently absorb it or overwrite its preview. A future authorized combination must preserve the20-second sequence and head cue alongside Grok's carrier/deposit split.

## 2026-10-21 - Photographic mechanical arms and video-timed slap (v0.69.96c)

Owner approved a complete arm remodel from the nine geometric robot photographs and a full-body slap from the supplied video, then explicitly required matching the video's timing. This supersedes the .90c organic muscle shells, .92c doubled girth and earlier shortened slap durations. Use manufactured flat armor panels, restrained chamfers, inset faces, exposed fork/axle elbows, open forearm links, square gauntlets and articulated rectangular fingers. Keep torso/head, matte black, complete-arm DOF, contact plane and bat grip.

Attack timing is measured from the 15.041667-second reference: gather and elbow-led lift, raised moving hold, commitment at 7.75s, downstroke at 8.125s, floor contact at 8.708333s, planted aftermath through 15.041667s. A 2.8s game recovery follows the clip. Pose and damage share one clock, retaining fractional time across phase boundaries; hitstop can extend wall-clock playback on a real hit. The fingers release into the previously requested flat slap even though the generated video keeps a more closed hand. Full-body overlap, forward waist fold and delayed head/free-arm settling support the hand motion; preserve body/deck clearance and fixed palm contact.

Detailed axes, shape, timing and review instructions: [Mastermind performance .96c](docs/MASTERMIND_PERFORMANCE_096.md). This is an authored interpretation of images/video, not imported motion capture. Preserve fight damage/ownership/inputs, furnace/mist, giant-bat carry/camera and .95c original sound revert. No broader fight redesign, merge/deployment or independent/owner acceptance.

## 2026-10-21 - Restore original break sounds (v0.69.95c)

Owner rejected the supplied metal-clinking sample and explicitly approved reverting it. Restore the pre-.91c synthesized audio module and its original player glass, enemy sever/explosion and Mastermind discharge routes. Remove the repository's copied WAV and sample-only moving audio bank, preload and lifecycle hooks. Preserve the owner's Downloads original and every non-audio .91c-.94c change. This supersedes only the .91c moving break audio decision.

## 2026-10-21 - Flowing slap and giant baseball-bat carry (v0.69.94c)

Owner approved smoother continuous motion and then a two-hand giant baseball-bat grip with a wider camera. Reference poses are waypoints in a continuous trajectory, not individual ease-to-rest clips. The committed warning locks the target while the hand continues moving; wrist turns and withdrawal overlap. Preserve combat timings, grounded vulnerability, geometry clearance and the intended flat-palm impact.

The severed arm's fingers act as the handle, its shoulder as the heavy bat end. Share one grip/axis definition between weapon placement and player two-bone hand targets. Upright shoulder-loaded preparation rolls into a full body swing without changing contact windows or damage. Explicit palm orientation protects both mirrored arms from scraping the deck. Drop/reclaim preserve presented geometry.

Only while holding the giant arm, ease to a camera that fits its entire swing and the player, staying within camera collision bounds; widen FOV and crane upward when the wall prevents retreat. Restore normal saved settings on release/reclaim/death/reset. Compensate distance fog only during this temporary view, restoring the authored density after each draw. Full-arm matte/DOF and the ordinary camera/menu/settings contract remain. No wider fight redesign or merge/deployment approval.

## 2026-10-21 - Reference slap, upward look and foreground mist (v0.69.93c)

Owner supplied nine front/side robot poses and approved all discussed objectives. Gather with the chest, lift the elbow wide, fold the forearm upright, then drive forward/down into the existing flat-palm contact. The raised hand/fingers clear the head; do not force the entire palm above the crown by straightening the elbow. Keep the thick matte sculpt, blur, timings and collision safeguards. Author the hinge pole outside/back of the shoulder-to-wrist ray to prevent an axial flip.

Permit upward gaze beyond the old orbit ceiling, keeping the physical eye legal and factory/saved framing unchanged. Existing Camera settings/save controls cover the new range. Draw arena mist after the isolated boss lighting layer against their combined depth, before focus/bloom; neither clear depth nor redraw/duplicate the particles. No new lights, render targets or art direction changes.

## 2026-10-21 - Thicker Mastermind arms, elbow-led slap and furnace backlight (v0.69.92c)

Owner explicitly requested 2x arm thickness, superseding .90c's thin cross-sections. Double the shoulder/upper-arm/elbow/forearm sculpt widths and depths, retaining bone lengths, palms, matte black and full-arm DOF. The torso and head turn into the windup; elbow lifts first, wrist follows and turns outward, then rolls palm-flat during the axe-like descent. Preserve attack durations/contact marks. Use an explicit forward-fingers wrist waypoint so the hanging-to-raised turn never switches quaternion paths. Thicker loose-arm support must clear the deck without an initial sever/drop pop.

Lower the full consume aperture center from about 4.25 to 1.75 world units while the body-clearance guard keeps the torso outside the platform. Keep the flush vertically opening rectangle. Strong HDR emission and three high-priority requests from the existing 64-light bank provide broad amber furnace backlighting; opening/closing fades and the Boss lighting switch apply. No new light nodes, shadow maps or post passes. Cargo progressively heats over the existing 1.2s delivery and reaches the actual aperture, separate from the safe carrier navigation point; interruption restores normal loot heat. Healing, enemy cap and broader fight loop stay unchanged. Owner playtest remains necessary for lighting/gesture acceptance.

## 2026-10-21 - Explicit equipment sides, ejection and moving break audio (v0.69.91c)

Owner approved right swap E/RB/R1, left swap Q/LB/L1, and each of Left Ctrl/Z/X/C/F/R for hold-to-eject. Triggers/mouse still attack; RS/R3 still eject. Either arm fits either arm socket and either leg fits either leg socket. Preserve chase-view mappings by reflecting authored shape, not animated bone scales. Legacy controls migrate once without resetting unrelated preferences.

Grounded player knockdown/get-up run at 2x, without changing enemies or airborne motion. Eject hold/fuse stay 2s/2s; splash is 128 damage, radius 6. Whole-body charge heat is a final pose/material writer and restores on cancel. Effects use eight preloaded/warmed reusable slots plus the fixed light bank.

Historical audio decision, superseded by .95c: owner supplied metal-clinking WAV replaced break cues and followed actual detached limbs, with one spatial mono decode and eight bounded voices. Normal-speed Mastermind review found overhead hand framing and obscured sculpt readability still limit intent; redesign was excluded from this go.

## 2026-10-21 — Lean sculpted Mastermind arms and body-led slap (v0.69.90c)

The owner rejected .89c as too bulky and pinwheel-like, then explicitly superseded rectangular/enemy-shell shapes with lean, fully sculpted arms. Integrate the shoulder into the upper arm, use restrained anatomical contours, articulated elbows, tapered forearms and small sculpted hands. Avoid stacked primitive caps, bulky muscles and visual clutter. Keep the existing matte black and full-arm blur, including severed/carried arms. Head/torso geometry is unchanged.

The giant gathers and coils through knees, root, torso and shoulder, folds the arm into an overhead commitment, drives a direct palm-down slap with his body, then peels/folds away and returns home. Use a complete hinge frame for joint orientation and one stable folded pose during the final return blend; no axial flips or rigid shoulder-circle sweep. Contact remains a nearly straight arm and flat palm at the committed mark. Preserve encounter durations, damage, inputs and the wider fight loop; validate platform clearance and the whole sever/pickup/reclaim path. This is authorized implementation on isolated draft #49, not owner acceptance, merge or deployment.

## 2026-10-21 — Rectangular Mastermind arms (v0.69.89c, superseded above)

Replace oval arm shells with beveled rectangular upper arms/forearms, broad flat palms, squared articulated fingers and segmented thumbs. Compact transverse hinges connect the elbow, wrist and fingers. Preserve the shared matte-black material and full-arm DOF tags, including detached and carried arms.

Keep the existing shoulder/elbow/wrist frames, palm contact plane and animation writers. Fit rectangular corners within the verified swat, fall and reclaim paths instead of changing combat reach or compensating with pose offsets. Existing damage, phase timing, controls, pickup and stolen-arm contact behavior remain. The head and torso are outside this remodel. Work stays on isolated draft PR #49; no merge/deployment or broader fight-loop approval.

## 2026-10-16 — Default inputs (v0.69.88g)

Left arm is LMB, Xbox LT, and PlayStation L2. Right arm is RMB, RT, and R2. Roll is Space, A, and Cross. Sprint is Shift and left-stick click on both pads. Swap is E, X, and Square. Eject is Q and right-stick click on both pads. WASD, the arrows, and Pause stay. The Inputs menu and the title control list show those pad buttons as icons.

Mouse look speed and controller look speed are separate sliders at the top of Inputs. They use the old look-speed range. A saved look speed copies onto both. The Camera menu no longer has a look-speed slider.

Original Keys is gone. Restore defaults sits at the top-left of Inputs and restores this set. A saved layout that is still the previous factory updates once. A customized layout stays.

## 2026-10-16 — Sprint, enemy hammers, and the boss warmup (v0.69.87g)

Sprint is 25% faster. The multiplier is 1.85 for the player and for an enemy that is sprinting. Walk stays 1.25. Rolls, slams, rams, scavenge rushes, Alpha panic, and the title-screen chase stay where they were.

Delta and Alpha hammer dumps and spin hits deal 1.5×, including those castes on the title screen. The player hammer is unchanged, including a stolen one. Other castes are unchanged. Reach, wind time, and knockback are unchanged.

Mastermind is still built at boot and shown at wave 11. The boot now draws him once through the boss pass, so that show is not the first upload. Wave 11 still only starts him. The roster on that frame is unchanged.

## 2026-10-13 — Load bar follows the splash (v0.69.86g)

The splash bar no longer runs an 18-second animation toward 88%, and it no longer stretches the two-second title clock across whatever sliver that animation left. The same bar starts empty and tracks the splash clock directly. It reaches full when the splash leaves, and it does not jump backward. Boss health, beams, swats, and pickup are unchanged.

## 2026-10-12 — Boss arm paths, contact and pickup (v0.69.85c)

Owner approved the full Boss-mode encounter with one detached arm at a time, then requested palm-down near-straight-arm slaps, complete arm blur, no body/platform clipping, matte black arms and easier pickup. Wind and return route above/outside the deck; the telegraph clears the actual head crown. Double swats fit both real shoulder-to-mark distances. Sever/drop/reclaim capture the presented root, elbow and wrist before other pose writers. Retrieval lifts and turns the loose arm outside before reattaching the exact neutral pose; the good arm uses an upward elbow pole. Arm armor shares the torso's matte black, without emissive or metallic highlights. Full boss blur remains on attached, severed and carried arms.

The stolen weapon's rendered surface points sweep between fixed poses against real body triangles; bounds are only broad phase. Facing and proximity cannot award boss damage. Existing 105 damage, hit-stop, 9.5s carry and four 2.35s swings stay. Pickup follows the visible bone segments with horizontal 5.5m reach, accepts held use or a 2.2s buffered tap through the original 1.8s settling/stagger, and offers a pointer-free HUD button. Held use cannot retrigger drop; recovering does not refresh the damage timer. Normal waves, reveal/beam/consume timing, light bank, camera and map remain unchanged. .84c clearance/readiness claims are superseded by the full-path .85c checks; independent review and owner playtest remain required.

## 2026-10-11 — Boss eye-beam performance and collision (v0.69.82c)

Owner authorized a complete pass on the slow beam and underpowered animation. The charge stays at the eyes; a .30s aim commitment precedes an immediate full-length .38s blast. Spine, shoulders, arms and knees anticipate/recoil/recover together. One simulation clock controls aim, damage and pose, while the original reveal clock keeps its 3/5/3/8 cue sheet. Both eyes still converge on the same target. Moving after aim lock can evade it.

The nearest posed shield plate bounds, player body, arena cover or floor sets both collision and visible endpoint. Shields behind the body or merely nearby do not block. Damage integrates only during actual body exposure, capped at the existing 34 per eye per pulse, and stops when a door intercepts it. A shield can be raised or lowered during the pulse. Beam cores render after the distant backdrop and supply their own depth for gradual focus. Existing boss lamps are reused. Death clears the discharge; pause holds it. This supersedes .81g's tracking-through-fire and one-time damage check. Boss health/death, furnace, normal-wave combat, unrelated tuning and promotion remain outside this go.

## 2026-10-11 — Eye beams meet on the player (v0.69.81g)

The Boss beams no longer cross. Both eyes aim at the chest. A planted door stops every beam that runs through that door, so both doors up stops the shot. The charge is longer, the eyes flare hard, and the beam is a white core inside a red sheath. He still has no health. Start, Test, and wave 11 still do not fire. This supersedes the split-lane aim in v0.69.80g.

## 2026-10-11 — Boss mode eye beams (v0.69.80g)

Boss mode keeps the stare reveal. Once he is standing, both eyes charge, then each fires a beam. He stays outside the rim. The beams stay apart at the pit. A planted door stops the beam that hits that door, and one door stops only one beam. A beam that gets through hurts the torso. An empty torso kills. Two shield doors are on the floor. He has no health and does not die. Start, Test, and wave 11 do not fire. Player bolts still ignore shields.

## 2026-10-05 — A legless Beta dies (v0.69.79g)

An enemy Beta with no legs left is killed. One leg still hops. Other castes still crawl. The player is not a Beta. The severed leg still drops, then the Beta dies by the normal kill.

## 2026-10-03 — Delta and garage correctness pass (v0.69.78c)

Owner authorized the two review fixes and affected test repair. A headed Delta's existing press/wind continues through the outer AI route and the new-attack commitment gate; starting another attack still respects those guards. Equally cool hammers alternate after a dump. Existing armor, headless Delta/Alpha behavior, damage and player attacks remain unchanged. Garage loads are provisional until they return: intervening model/pose/hold edits, snapshots, undo/reset/save, newer load requests and disposal invalidate old responses. A new explicit load still works. No art, camera, Mastermind or balance changes; no merge or preview synchronization authorized.

## 2026-10-03 — Headed Delta uses the player's hammer (v0.69.77g)

A headed Delta with hammers holds, walks, and releases the way the player does. It lets go when the target is in reach and the spin has come around. A short hold that will miss is a feint. It uses one hammer, then the other. It does not freeze for two seconds after the uppercut. A Delta with no hammer still jabs. Headless Deltas still wind both hammers and dump on the last second of heat. Alphas, the dump's damage, and the player's hammer stay.

## 2026-10-03 — Beta spawns with one shield (v0.69.76g)

A Beta spawns with one door, left or right, even odds. It does not spawn with two. A door picked up later is unchanged. The brace, the pushback, and the upright tower stay.

## 2026-09-24 — Dump snapshot ripples the uppercut (v0.69.75g)

A Dump snapshot is a key on the uppercut, not a stuck frame. The code swing and the tuck play first. The key eases in before its time, is fully that pose at that time, and eases back out so the uppercut finishes. Two keys blend between those times, then the swing eases back after the last. A shot near the jump peak stores as that peak. The shot stores the whole body. Older leg-only dump shots do not paint the swing. The pit uses the same blend after the airborne tuck. The figure stays on the captured pose until you scrub or press Play. Idle Snapshot does not write a shot. Other clips still ease in and then hold the last key.

## 2026-09-24 — Garage shows the live model; the door stands up (v0.69.74g)

The garage and the pit open the newer of the browser lookbook and the project file. Model puts that model back after a clip. The shield is a vertical tower in every pose: the arm does not tilt it, and it only yaws with the body. The garage Dump clip is the pit uppercut, including the airborne leg tuck. Old leg-only dump snapshots do not paint over that preview.

## 2026-09-24 — Shield is a brace (v0.69.73g)


The shield does not swing. Hold plants the door. The player's brace is Beta's brace: wide feet, the same hip and chest. A melee hit on a raised shield still knocks the attacker back. Bolts do not. Beta may carry the door on the left arm, the right arm, or both. Both is uncommon. Two doors cover a wide blast; either can be dumped for another limb.

## 2026-09-23 — Jabber lock drops sprint heat; skate lamps stay lit (v0.69.72g)

A frozen body is not sprinting. Leg heat does not keep filling through a jabber lock. Skate lamps stay on at the feet when a robot stops. The trail still fades.

## 2026-09-23 — Owner camera is the factory (v0.69.71g)

The factory chase is height 1 m, distance 115%, shoulder 0.76 m, angle −7.63°, look-ahead 1.55 m, field of view 55°, follow 4.2, turn 12.5, look speed 1×, impact on. An older browser save does not override it.

## 2026-09-23 — Zeta model file is the pit bake (v0.69.70g)

The Zeta parts in `src/game/lookbook/zeta.json` apply to every new spawn. If the browser copy is newer, that copy wins. The authored idle stand stays; a Save snap of the playing idle clip is not part of the model.

## 2026-09-23 — Chest-pop arms use the back view (v0.69.69g)

Arms that fall off with a chest use the same side as a normal sever. `rightArm` is the arm on the left of the back, so that drop is L, not R. Socket names are not labels.

## 2026-09-22 — Restore the stare reveal (v0.69.66c)


Owner pulled the furnace lean and the arm reach. Live Mastermind is the 66c introduction again: wait 3, swell 5, hold 3, sit-up 8, then stare. No chest hatch, no reach pose, no halved timing. 67g and 68g are not live. 66c combat stays.

## 2026-09-21 — Chest furnace lean (v0.69.68g)

After the sit-up, Mastermind bows onto the pit so the upper chest hangs above the grate. Two armor doors open and a furnace core glows. Both arms hang; the 67g reach pose is gone. Reveal timing stays halved. No attacks, feeding, or HP. Codex still owns a later arm/body model pass.

## 2026-09-21 — Faster Mastermind reveal, right arm over the pit (v0.69.67g)


Both reveal stages are half as long: wait 1.5, swell 2.5, hold 1.5, sit-up 4 (was 3+5+3+8). As soon as he is visible, the right arm reaches out over the grate so its shape and length can be read from below. Left arm keeps the hang. No furnace, attacks, feeding, or wave-mode fight.

## 2026-09-19 — Correctness pass after .65c review (v0.69.66c)

Owner authorized the six reviewed corrections, without a redesign or balance retune: shield targets hit once per swing; piston conversion is Jabber-only; Buster flight continuously sweeps limb volumes and respects intervening cover/floor; frozen-player light submission does not tick pose/trails; pad/touch look uses elapsed time at 60 Hz reference sensitivity, with raw mouse displacement unchanged; all lamp controls include pooled heat/impact, Buster, skate and Mastermind illumination and update immediately while paused. Eye emissives and atmospheric art stay. The bank remains 64 fixed lights. Existing shield motion and crosshair target selection stay.

## 2026-09-19 — Level shield whap and projectile crosshair convergence (v0.69.65c)

Owner explicitly corrects .64g: shield attacks sweep horizontally from the saved neutral shield hold; player Buster projectiles hit the crosshair without pulling the arm inward toward a nearby camera look point. Shield motion rotates the neutral pose around world up after parent pose writers, preserves the elbow/door hold and removes the additional body corkscrew. Duration, hit window, dump damage and cooldown stay .64g.

Player aiming uses the actual rendered camera and HUD reticle ray, queries existing enemy/cover collision volumes for its target, then fires from the physical muzzle toward that world point. The muzzle-origin projectile sweep still stops at intervening cover. No target snapping or aim assist. Empty space uses a finite range endpoint; floor is targetable. Existing 0.072 spread remains centered on this direction. The firing arm stays parallel to the view, resolved after parent animation and using the inverse parent matrix to account for squash/stretch. Enemy tracking and melee aiming remain unchanged. This supersedes .64g's player arm convergence and shield Euler sweep, not its other tuning.

## 2026-09-19 — Heat, aim, shield, Alpha scrap, spread (v0.69.64g)

Limb fill times double (hammer/piston/wind 8s, skate 8s, Gamma buster 4.3s, player buster 8.6s). Jabber heat 0.04, kick 0.025. Cooling and heat HP wear stay. Player buster fires and points muzzle through the crosshair; enemy Gamma still tracks chests. Shield sweep stays in garage-hold Euler (forearm bent, no invert), deals a full 2s hammer dump once per target, and cannot be restarted or auto-chained until the 1.12s commit plus cool finish. Enemies with no torso, or lost off the pit, scrap so waves advance. Buster cone is 0.072.

## 2026-09-19 — Pending mentions pack (v0.69.63g)

Test spawn snaps to the same chase facing as Start/Boss. Title camera only orbits counter-clockwise; dummy respawn and returning to title do not snap the angle. Pancake (flop) moves twice as fast. A headless Beta takes ×3 damage from behind. Gamma aim wander is doubled; player buster and other castes stay. Enemies in jabber lock stay stuck but play a looping got-hit flinch, restarted on each connecting punch.

## 2026-09-19 — Mastermind from wave 11, not Test (v0.69.62g)

Mastermind stays on the title screen. Waves 1–10 hide him. Wave 11 starts the buried sit-up. Test mode has no Mastermind. Boss sandbox still brings him in. Look, sit-up, camera, and DoF stay.

## 2026-09-18 — Jabber hold is a piston punch (v0.69.61g)

Holding a jabber button machine-guns that arm: fast extend/retract, heats like a hammer wind, and a connecting hit freezes attacker and victim in hit-stop (including midair after a dump) for as long as the punches land. The other arm can keep winding a hammer. Each connect pops an impact light. Tap jabbers stay single punches.

## 2026-09-18 — Eject boom hits twice as hard with a bright sphere (v0.69.60g)

The ejected torso explosion deals 64 splash (double 32) and shows a bright additive sphere with a hot flash.

## 2026-09-18 — Alpha hunts dual busters, stays smart headless (v0.69.59g)

Alpha hangs in the back looting until one other enemy remains, then fights. Dual gamma lasers outrank every other arm pair. Headless Alpha keeps that brain. Stolen and dual busters fire at the player. Enemy bolt damage is half of 6.25.

## 2026-09-18 — Player loot, shared air dump, shield sweep (v0.69.58g)

Combat severs drop player arms and legs as graftable loot, same as enemies. Head still vanishes. Overheat still vaporizes. Every hammer dump is the air uppercut; ground and planted dumps are out. The Beta shield arm does a slow wide frontal sweep that knocks everyone in front back.

## 2026-09-18 — Ten-wave intro, then endless fives (v0.69.57g)

Waves 1–10 teach Epsilon, then Delta, then Gamma, then Beta, then Alpha, ramping to five in the pit. After wave 10, every wave is five random picks from those five castes; no minimums. The pit does not clear.

## 2026-09-18 — Roll back ten new castes (v0.69.55g)

Owner rolled back v0.69.56g. Playable tree is the six-caste original box chassis. Eta–Pi and their waves are out. 56g remains at `checkpoint/v06956g` (`730ef39`).

## 2026-09-17 — Original chassis restore (v0.69.55g)

Fightable castes use the v0.69.50g box-armor `buildRobot`. Sleek / Gundam / sloped-plate / Armored Core dressings are out. Combat, camera, DoF, bolts, pose-blend, and walking stay.

## 2026-09-17 — Armored Core caste dressing (v0.69.54g)

Every fightable caste reads as an AC: snout visor, boxy core, shoulder units, quad booster, hip binders, wide feet. No V-fin. Sockets, graft, combat, and caste colors stay. Mastermind is unchanged.

## 2026-09-17 — High-poly sloped Gundam plates (v0.69.53g)

Armor uses chamfered trapezoid plates (chest, helm, pauldrons, V-fin, skirts, knees) instead of rotated boxes. Limb cylinders are 32-segment. Sockets, graft, combat, and caste colors stay. Mastermind is unchanged.

## 2026-09-16 — Gundam caste dressing (v0.69.52g)

Every fightable caste reads as a mobile suit: V-fin, dual camera eyes, faceplate, pauldrons, skirt armor, backpack verniers, knee armor. Sockets, graft, combat, and caste colors stay. Mastermind is unchanged.

## 2026-09-16 — Sleek tapered chassis on every caste (v0.69.51g)

All fightable classes share a fencer chassis: visor blade, tapered limbs, narrow waist, blade feet. Sockets, roles, graft, combat, and caste colors stay. Mastermind is unchanged.

## 2026-09-16 — Drop pose-blend cache on limb/torso swaps (v0.69.50g)

Pose restore/blend only run when the rig tree is the same objects in the same order. Graft, possess, and any attach/detach that changes identity skip the stale cache so a swapped arm is not the dropped one and a new chest does not yank the head.

## 2026-09-16 — Player idle hang matches enemies; wider stance (v0.69.49g)

Player idle arms use the enemy hang. Player stance `footX` is 0.08. Enemies, run cycle, and combat stay.

## 2026-09-16 — Import Codex 2–11 with extra jitter/spread (v0.69.48g)

Bring Codex .48c/.49c/.50c items except seven title fighters. Title DoF is pit-center. Bolts spawn at the muzzle. Timing jitter ±20%. Spread 0.036 rad. Buster damage 25 / 6.25. Title husks tick. Shared render-resource cleanup. Camera save matches chase pitch and stays contained. Collision bounce sign corrected. Boot does not write stale Zeta saves.

## 2026-09-16 — Slower Mastermind sit-up (v0.69.47g)

Sit-up is 8 seconds. Body, spine, and delayed head lift share that clock. Wait / swell / hold stay 3 / 5 / 3.

## 2026-09-16 — Mastermind head stays lowered through half the sit-up (v0.69.46g)


Head stays fully bowed until halfway through the 4s stand-up, then lifts over the second half. Spine still unbends on the full rise clock.

## 2026-09-16 — Restore v0.69.34g chase; keep current DoF (v0.69.45g)


Factory chase is v0.69.34g: stand 3.2, crawl 2.9, roll/flop 2.7, follow lerp 4.2, look lerp 5.5, look-height lerp 5, factory pitch -0.10. Current focus-globe DoF stays. Camera panel stays; factory matches 34g.

## 2026-09-16 — v0.9.2 player camera position and movement (v0.69.44g)


Factory chase is v0.9.2: stand 3.35, crawl 2.9, roll 2.55, flop 2.7. Pitch moves the eye and is clamped -0.18..0.62. Look aims 1.55 ahead of the player. Playing camera snaps; look-height lerp uses 7. Title orbit and the Camera panel stay; factory pitch is 0.28.

## 2026-09-16 — Restore 0.69.15 chase camera; fold Mastermind start (v0.69.43g)

Factory chase is v0.69.15: stand 3.2, crawl 2.9, roll/flop 2.7; look heights 1.52 / 1.18 / 0.62 / 0.38 / 0.34; +0.12 above look; kick 0.35. Extra 40% height scale is off. Camera panel, mouse-up/up, and title orbit stay. Mastermind starts more folded (spine 0.55, head 0.75, knees 0.85) and unbends into the same sit-up.

## 2026-09-16 — Buried Mastermind rise, spawn on load (v0.69.42g)

Mastermind’s sit-up starts one head lower (`bury` 27, was 15) so the crown is not visible before he sits. He is spawned into the pit when the game loads and keeps running through title and Start; Start does not reset the cue sheet. Isolated Boss still restarts the intro.

## 2026-09-15 — Raise cam 20% and 10-point DoF (v0.69.38g)

Chase look heights are 20% above v0.69.37g (stand 1.094). Stage DoF focuses on the player at chest height from the camera. Effects Amount, Far, Mastermind blur, and Attack trails are 0–10. Old 0–100 saves reset (Amount 2, Far 4, Mastermind 4, trails 6). Look % is unchanged.

## 2026-09-15 — Lower chase camera 40% (v0.69.37g)

Chase look heights are 60% of v0.69.36g (stand 0.912, one-leg 0.708, crawl 0.372, roll 0.228, flop 0.204). Camera sits 0.072 above that look. Title orbit is unchanged.

## 2026-09-15 — Player stays sharp, Mastermind blur is his (v0.69.36g)

Stage DoF focuses on the actual camera-to-player distance (floor 1, not 2.4). Mastermind’s dedicated blur composites only where he was drawn, so it cannot haze the player or the pit. Effects slider is **Mastermind blur**; higher = more gradual.

## 2026-09-15 — Closer chase cam and Mastermind DoF (v0.69.35g)

Chase follow distances are half of v0.69.34g (stand 1.6, crawl 1.45, roll/flop 1.35). Mastermind is drawn on his own depth layer and blurred with a dedicated falloff so he reads out of focus from any camera distance. Effects **Boss falloff** (0–100, default 40) is the world-unit focus falloff. Title orbit and FOV are unchanged.

## 2026-09-15 — Original DoF and wave-mode Mastermind (v0.69.34g)

Stage DoF runs in play whenever the player has it on, including while Mastermind watches. The later boss/active DoF cut (added after the too-dark complaint) is removed. Start plays the Codex watching reveal beside normal waves. Isolated Title **Boss** stays empty.

## 2026-09-15 — Bolts seat on the muzzle (v0.69.33)

Bolt mesh origin is the muzzle glow. The geometry already runs local +Z, so the tail sits in the barrel and the bolt goes forward. No half-length pullback.

## 2026-09-15 — Grate restored, ram assist, bolt spread (v0.69.32)

The pit floor is the tiled see-through grate again. Head ram and hijack pull harder in a wider camera cone; hijack gets a fatter contact. Buster bolts have a tiny variable disc spread (0.018 rad).

## 2026-09-15 — Dark glossy hatch, no bump (v0.69.31)

The pit floor is the owner's dark hatch plate, mapped 1:1, flat Phong, glossy. No bump. No normal. No extra lighting tricks.

## 2026-09-15 — Hatch-plate grate with bump (v0.69.30)

The pit floor is the owner's circular hatch plate, mapped 1:1 on the disc. Panel seams and recesses use a bump and a normal map so they catch light without extra mesh. The old 25× tiled see-through grate is gone.

## 2026-09-15 — Auto-fire buster at 864 BPM (v0.69.29)

Hold sprays bolts at 864 BPM. Click still fires the first shot. Per-shot damage stays 50 / 12.5. Heat-per-shot still scales with BPM, so a full-rate volley cooks in the same time.

## 2026-09-15 — Faster, longer, denser buster bolts (v0.69.28)

Bolt speed 112, length 1.84, cap 288 BPM. Per-shot damage stays 50 / 12.5, so cap DPS is double the old beam. Heat-per-shot still scales with BPM, so a full-rate volley cooks in the same time.

## 2026-09-15 — Buster bolts, not a hold-beam (v0.69.27)

The buster is Star Wars-style bolts. Player fires one shot per click, per arm, cap 144 BPM. Hold does not spray. AI with a buster (Gamma, title, Boss pit) fires at that cap so DPS matches the old beam: 50 player / 12.5 enemy. Heat is per shot and matches the old cook time at cap. Bolts travel at 56, range 15.6, no lead. Green light rides the slug and pops on impact. Light bank is 64. Jabbers and hammers are unchanged.

## 2026-09-15 — Gamma COM wobble and ram view-cone assist (v0.69.26)

Combat Gamma (and any AI holding a buster) wanders its beam slightly around the target's chest. Independent per-unit rates, a slow pace modulator. Player buster still follows the barrel. Title Zeta pit-spray is unchanged.

Head ram assist uses the camera frontal cone (~50°) instead of the move cone, and adds a light in-air steer while the target stays in that cone. No lock-on from the side or behind. Speed, damage, and skull contact stay.

## 2026-09-15 — Hammer glow 50% and strike impact pops (v0.69.25)

Owner asked to take hammer emissive down to 50% of the previous divine paint. Any strike pops a super-bright short point light at the contact. The gamma/buster beam keeps the same kind of light at its impact, green, with a long throw. Old buster debug lamps stay off by default.

## 2026-09-15 — Playable jabbers + Codex 21b Mastermind (v0.69.24)

Owner ordered the current v0.9.2 jabber playable combined with Codex v0.69.21b Boss mode (PR #35 `codex/mastermind-v06921b` @ `52293b0`). Title Boss opens the existing pit without waves. Quiet 0–3s, red swell 3–8s, hold to 11s, Mastermind stands over 4s outside the rim; recessed eyes track the player. Pause has Restart reveal. Start/Test/Title/crash clear the mode. Jabbers stay v0.9.2. Grok 21a and Codex 22c stay on their branches.

## 2026-09-15 — Restore v0.9.2 jabbers (v0.69.23)

Owner ordered jabber arms back to v0.9.2 in every combat way. Cock-snap-hold-recover, mash plus opposite 1-2, old durations and hit windows, old damage/heat/recoil. Slap lock, lunge, knockdown, tumble, and muppet arm are tossed. Swords, hammers, lasers, walking, loot, and AI stay. This supersedes v0.69.15–v0.69.22 slap decisions for jabber arms only.

## 2026-09-15 — Fast physics muppet slap (v0.69.22)

Owner asked to keep the current Jabber slap, speed it up, and drive the arm from a shoulder physics fling — a super-fast muppet slap. Clip is ~0.4s. Contact stays at .54. Lock, knockdown, and the once-per-swing hit event stay. Body tracks stay; azimuth/elevation/elbow come from a two-bone Euler sim (forearm lags, then snaps). No merge, Boss, Alpha, loot, or sword-jab rewrite.

## 2026-09-15 — Loot drops in place; knockdown stays on the floor (v0.69.21)

Severed parts remember the world xz they came off at. They must not snap to the pit origin. Knocked bodies are lifted so meshes sit on the floor. Alpha AI is unchanged in this go.

## 2026-09-15 — Full-body Jabber smack (v0.69.19, PR #34)

Owner explicitly approved the stronger cartoony body drive, front-arc crowd smack, sideways head-over-heels launch, heavy impact hold and slight camera jerk after calling .18 a great start. Jabber gets an explicit combat context rather than inferring the hit type from any busy arm. The existing once-per-swing .54 event resolves the front half-disc; damage/lock/duration and shield/armor resistance remain. Side tumble reuses the landing/get-up state with a slap-only hip pivot/floor support and bounded camera impulse. This supersedes .18's preservation of old single-target knockdown/2-frame hitstop only for Jabber. Keep other attacks and movement/rendering untouched; real transformed geometry and real resolver/state tests are the regression evidence. No merge or wider approval is implied.

## 2026-09-15 — Jabber direction-space roundhouse (v0.69.18, PR #34)

Owner asked Codex to correct the v0.69.17 slap against the five-pose reference. Slap directions now live in character space (+Z front, +Y up, positive azimuth toward the attacking side), with an explicit elbow flexion plane. The shoulder arc, mirrored side, torso drive and parent-to-local conversion are authored together in slap.ts and shared by Garage and combat. Verify transformed hand endpoints; do not substitute literal Euler-number checks. Existing input/socket mapping, geometry, attack timing/lock/knockdown and other attacks stay unchanged. Older v0.69.15–17 pose-number choices are superseded by this geometric implementation, not their gameplay rules.

## 2026-09-14 — 5-frame slap (v0.69.17)

Owner reference: reach back, high side, down across the chest, then locked-straight out to the opposite side. Off-hand pulls back. Torso cocks into each beat.

## 2026-09-14 — Slap shoulder-arc (v0.69.16)

The slap keeps the pull-back, then wheels a locked-straight arm around the shoulder through the front and over the opposite arm. The torso top cocks toward beat 1, then toward beat 2.

## 2026-09-14 — Slap 1-2 (v0.69.15)

Jabbers are a funny slap. Click starts a locked reach-back then a swing across the front. A connecting slap knocks the enemy down. No second slap until the first finishes.

## 2026-09-14 — Share card from owner cover (v0.69.14)

`public/og.jpg` and `public/x-banner.jpg` are the owner's SEVER wordmark cover, not generated stand-ins.

## 2026-09-14 — v0.69.13: original arena, new UI, saved Beta

Owner rejected all map/rendering changes from v0.70 and kept the new UI. v0.69.13 starts from Grok v0.69.12 / eb824a6 and adds only title/menu presentation, cyan UI styling, additive original-logo blending, and the owner's saved Beta lookbook edits. Original arena, materials, lights, floor markings, geometry, shadows/postprocessing settings, title camera and all gameplay/AI/hitstop stay at v0.69.12. Do not merge the rejected rendering branch wholesale. PR #33 holds integration evidence; owner visual/feel acceptance is pending.

## 2026-09-13 — Headed caste AI (v0.69.12)

No shared one-attacker token. No default orbit. Epsilon closes and jabs. Delta plants and dumps. Gamma holds a mid burst lane. Beta is the door. Alpha hunts kits then fights. Headless and title Zeta unchanged. Carry into v0.70.

## 2026-09-13 — Pair hitstop (v0.69.11)

Hitstop freezes only the attacker and the defender. Other fighters, FX, and the camera keep moving. Carry this into v0.70.

## 2026-09-13 — Saved binds are the default (v0.69.10)

Every rebind is stored as the live default (local + session). Next boot uses it. Original WASD stays behind Original keys.

## 2026-09-13 — Title Zeta god-gamer (v0.69.9)

Intro Zeta never overheats, scavenges best kits, knocks Beta heads, ejects and bounces as a head, then ram-hijacks Betas. In-game player control is unchanged.

## 2026-09-13 — Loading bar hang (v0.69.8)

One splash bar. It crawls during the bundle wait, never blanks or resets, then finishes forward and fades.

## 2026-09-13 — Run-derived walking replaces the plod (v0.69.7, PR #31)

Owner explicitly asked to discard plodding walking and adapt the liked run as its foundation. Ordinary walking reuses the run's leg/body tracks, directional projection, contact-aware leg application and ground covered per cycle; actual displacement supplies walking playback speed. Retain current neutral stances and role-specific arms, including v0.52.2 enemy carriage, and blend to rest. This supersedes the separate v0.69.2-v0.69.6 moving-foot trajectory/IK. Preserve current walking speed increase, sprint, combat, player guard, lighting and effects. Run contact is approximate; do not carry forward the removed path's zero-drift test claims. Owner feel acceptance is pending.

## 2026-09-13 — Faster ordinary walk and historical enemy arms (v0.69.6, PR #31)

Owner explicitly increased actual walking speed by 25%. Apply only to ordinary grounded two-legged walking; preserve sprint, attack/charge movement and special-body modes. Match stride and cadence using actual displacement. Enemy neutral/walking carriage follows v0.52.2 (dbc6bafe): upper arms slightly back, elbows bent, hands forward at waist, superseding v0.69.5 straight low arms. Keep player guard, weapon holds, run/attack poses and lighting. Owner playtest pending.
## 2026-09-13 — Athletic walking and role-specific neutral (v0.69.5, PR #30)

Owner approved refining the improved walk into agile athletic footwork and replacing neutral stances. Keep distance-driven contact; narrower reach/lanes, taller support, lighter pickup. Player stays squared with a compact guard; enemies keep hands near their sides. Select live role by player identity, not caste. Blend walking into the same neutral; procedural Idle supersedes saved idle pose overlays without deleting their data. Preserve run, movement speed, attacks/timing, weapon-specific holds, lighting and effects. Owner feel acceptance remains pending.
## 2026-09-13 — Beta furnace back (v0.69.4)

Three emissive orange stripes across Beta's back panel. Other castes unchanged.

## 2026-09-13 — Loading bar (v0.69.3)

Thin centered bar on the HTML splash during the real bundle wait, then the same bar on the 2s title curtain. No spinner. Does not change curtain length.

## 2026-09-13 — Walking-only foot timing (v0.69.2, PR #29)

Owner liked v0.69.1 running and explicitly authorized correcting sliding/awkward walking. Preserve the run exactly. Use a separate actual-displacement walk phase, constant backward support-foot travel, continuous lift/recovery, directional reach/lanes and walking-only parent-frame-aware leg placement. Exclude every action/run/knockdown path; retain existing floor placement and all speed/combat/lighting/effects behavior. No blanket world-anchor solver returns. Garage shares walk poses and nominal Zeta walking pace. Owner walking acceptance remains pending.
## 2026-09-13 — Correct rejected animation pass (v0.69.1, PR #28)

Owner rejected v0.69.0 as worse and explicitly authorized correction. Restore v0.68.12 asymmetric gait/cadence and complete live pose ownership; remove the overriding world-foot solver and blanket joint bridge. Reauthor compact jab/cross guard and hand-space strike travel, preserving contact endpoint/time and combat clocks; carry velocity through recovery. Tune short limb trails by body-relative motion, not body translation. No movement, lighting, input, balance or simulation retune. The previous v0.69.0 design is superseded where it conflicts; its passing CI did not constitute feel acceptance. Owner acceptance of v0.69.1 remains pending.
## 2026-09-13 — Continuous animation and localized motion (v0.69.0, PR #28)

Owner approved the full animation overhaul on v0.68.12 movement and combat. Eight-way feet now use world contacts and measured chain IK; attack tracks interpolate through their full original travel intervals. State boundaries blend for 55 ms; hit events and hitstop remain unchanged. Motion accents use one bounded geometry pool with an intensity control and reduced-motion opt-out, with no new lights. No fullscreen blur, physics retune or input/socket remapping. Garage shares jab tracks and exposes diagonal stride previews. Owner feel acceptance is still pending; see AI_HANDOFF.md and the PR for exact verification limits.

## Current gameplay contract

- Laser capability comes from a Buster arm; its LMB/RMB action auto-fires click-bolts at 864 BPM. Heat severs that arm. Chest grafts do not grant laser capability.
- Q swaps left and E swaps right. Left Ctrl/Z/X/C/F/R are hold-to-eject: hold 2 seconds, release cancels; the abandoned body explodes after 2 seconds. An already head-only or incapacitated player cannot eject.
- Gamma spawns one Buster and one Jabber, with random sides. Dual Busters are acquired through grafting. Gamma releases at 85% attack heat and can restart below 55%; laser range is 15.6.
- Buster bolts: 25 player / 6.25 enemy per shot, speed 112, length 1.84, spread 0.036 rad, interval jitter ±20% around 864 BPM. No lead. Heat is per shot.
- The head is you, not a part. It is never loot and never grafted. Chest, arms, and legs are the graftable parts.
- A new chest (Q/E graft or hijack) restores attached head HP to full. It does not reattach a missing head. Head heat is unchanged.
- Zeta head HP is 144. Spawn table and Beta door are 75% of the v0.11 doubled values (door 14999).
- Forward dive (v0.16.4): Superman. Face down, head first. Not on your back.
- Hammer (v0.16.5–0.16.6): the old mjolnir name is gone. Wind and buster walk at 75% speed. Hammer wind is 2× and vertical. Both jabs go straight. Gamma bursts have random gaps.
- PS1 look (v0.11.0): 240p nearest lens, Lambert plates. Superseded by v0.12.0.
- PS2 look (v0.12.0): 480p bilinear, Phong spec. Superseded by v0.13.0.
- Native lens (v0.16.7): fill the window like v0.9.2. Antialias on. Pixel ratio capped at 1.5. No 720p crunch.
- Waist split (v0.16.8–0.16.9): legs face the move, chest faces the camera. Hips + waist ring yaw as one joint. Full 180. Snap. Off during roll/dive/crawl/cube/plant.
- v0.68.12: Default door is centered on the wrist, level and flat. APEX tilt is brace-only.
- v0.68.11: APEX Beta lookbook (door + left shoulder) is the in-game brace. Baked json applies without localStorage. Extra 15° arm roll is off.
- v0.68.10: APEX viewer default background is perfect grey (#808080).
- v0.68.9: APEX right-drag vertical pan inverted.
- v0.68.8: APEX left-drag orbits. Right-drag pans on the screen axes (up/down/left/right).
- v0.68.7: APEX loads Beta brace with the in-game door hold. Snapshot to save.
- v0.68.6: Beta brace rolls the shield arm ~15° so the door stands vertical with the flower.
- v0.68.5: Title Zeta buster aims at its AI target, not along the orbit camera. In-game player buster still follows the reticle.
- v0.68.4: Title camera is a hard orbit. No lerp, dip, collision, mouse, or hitstop grab. Orbit keeps moving when the brawl freezes.
- v0.68.3: Title camera detaches from Zeta. Medium-speed orbit of the pit from high corner height, looking at the center.
- v0.68.2: Hammer dumps ignore iframes and always loft. Divine hammer emissive ×0.5.
- v0.68.1: Headless Alpha keeps hunt/fight/loot. Only extras: always aggressive, spam any weapons (can overheat). Enemy dumps juggle the player with the same dump-flip. The Delta sit-down 102 knock is gone.
- v0.68.0: Player jab hits and lunges along the line from that shoulder through the crosshair. Alpha always spawns dual jabbers. Alpha arm hunt, best to worst: two hammers; hammer + buster; two busters; any kit with a shield; jabbers. They keep upgrading until two hammers. Hang back until two busters or better unless they are alone.
- v0.67.3: Jab and jab poses are v0.58.5 again (cock-snap mash). Queue, APEX overlay, and the stretched single-pose are gone. Codex walk/run stay.
- v0.67.2: Hero/Epsilon jab duration ×0.75. Punch whiff recover 0.14s. Unchained cool 0.18s. Hitstop stays 2 frames. Superseded for jabs by v0.67.3.
- v0.67.1: Player jabs are one-at-a-time. Opposite click queues one punch behind the current anim. Extra clicks are ignored. Enemy 1-2 overlap stays.
- v0.67.0: Codex v0.66.0 authored gait/workbench stay. Movement style and speed and jabs are v0.58.5 again: ice-slide accel, walk `* 0.75`, hop `* 0.96`, crawl `* 0.44`, mash jab (24 dmg, 2-frame hitstop, cool 0.36). Codex doubled `* 1.5` is gone.
- v0.66.0: Authored locomotion workbench and fighting footwork (Codex, #27). Speed double superseded by v0.67.0.
- v0.65.2: Walk/run base is `* 0.75` again (v0.58.4 number) on the current plant-push motor. Hop/crawl 2x, poses, and jab stay. The 0.42 cut and +10/+20 bumps are gone.
- v0.65.1: Apex torso move handle and waist ring rotate the whole upper body. Snapshots store joint positions.
- v0.65.0: Click jab is a single forward lunge (stun + hitstop). APEX loads the jab strike for Snapshot. No grenade-cook. Opposite-arm hook stays.
- v0.64.1: Hitstop freezes fighters only. Camera look and follow keep running.
- v0.64.0: Jab lunge ×0.5, damage ×2, 8-frame hitstop, 0.62s stun. Opposite-arm click during recover is a hook with a shallow lunge. Walk and run are different gaits (plant/hip-dip vs flight/lean/pump).
- v0.63.1: Stand walk +10%, run +20%. Lunges, crawl, limp unchanged.
- v0.63.0: Grounded plant-push walk (skate lights stay). Whiffed jab/dump holds recovery. Dump feint if you release the wind-up before 0.65s. Hitstop is 5 frames on jab, 12 on heavy.
- v0.62.2: Tiny idle breathe on the stand when still. Does not fight punches, dumps, or walk.
- v0.62.1: Owner Apex idle snapshot bakes into `lookbook/zeta.json` and is Zeta’s pit stand. Snapshot/Save writes every caste lookbook to disk.
- v0.62.0: Run cycle ×2 with smoothed gait (no snap-stutter). APEX loads Zeta’s neutral stand; snapshot is the pit idle. Crawl ×2, limp ×2, limp hops quicker and higher.
- v0.61.3: Jabber cock is a high grenade-cook. Release lunges ×2 and holds a stretched jab: lead knee up, rear leg back, off-hand elbow pinned.
- v0.61.2: Walk/run cadence faster, stride rounder, swing foot picks up higher.
- v0.61.1: Walk/run steps are shorter and faster. Forward movement only +10%; strafe and back stay. Attack lunges stay.
- v0.61.0: Cel off everywhere (robots = pit Phong). Headed enemies never overheat a limb. Beta brace/plant uses the lookbook door hold. Dual-buster Alpha melee pat-rushes then retreats. Player buster damage 12 (enemies 3). Neutral walk *0.42; attack lunges carry speed. Jabber is hold-to-cock, release to punch, full anim, no mash cancel.
- v0.60.0: Dump after 2s of wind is ×3 (on hammer ×2). Head ram is skull-to-skull in move direction, tight cone, no body-cylinder bounce. Alpha spawns 1 shield + 1 hammer, hyper-armored wind, dump at 2s (second hammer at ~3s). Headless: Epsilon punch-spam then cook-off; Delta sprint-winds near the player; Gamma random fan + sprint; Beta frozen block; Alpha scav-spam. Hijack keeps body facing; camera whips behind.
- v0.59.1: Hammer dump after 2s of wind deals ×2 (stacks on hammer ×2). Earlier dumps unchanged. Spin chips unchanged.
- v0.59.0: Pit is plain Phong (no poster bands / snapped reflect). Tiny nearest env stays. Fighters/parts stay cel. Delta plants, winds every hammer, dumps in the last second of the 4s fill; two hammers dump 1-delay-2. Hyper armor during that sequence (wiggle only). Wind chips hurt; only dumps knock. Hammer wind has no arm emissive for the first 2s; dump keeps glow.
- v0.58.9: Hide waist ring and bearing when the chest is gone or the head is rolling. Pancake still hides them. Hip sockets unchanged.
- v0.58.8: Pit reflections are a tiny nearest env with snapped reflection vectors. The 0.58.7 wall-fill step is gone. Hammer glow follows swing speed: whole arm ~92% white-gold at 50% max spin, ~95% at full speed. Overheat fill still 4s.
- v0.58.7: Pit Phong gets a soft 8-band lighting step mixed at 35%. Robots/parts keep 4-band cel. Effects Ink still only flips fighters. Superseded for the pit by v0.58.8.
- v0.58.6: Hybrid look. Pit/grate/furnace/walls use old Phong (no cel). Robots, grafted parts, floor loot, and debris keep cel bands. Effects Ink toggles character/part cel only.
- v0.58.5: Splash mark is native 2172×1433, centered. Hammer dump/spin damage ×2 (dump 60–204). Gamma-chest uppercut hop ×2 (soar 3.125, pose 0.876). One-leg walk ×2 (hop 0.96). Comic hatch overlay removed. Phong cel bands stay and only step lighting intensity; emissives, bloom, and colored lamps stay intact. Effects Ink toggles cel.
- v0.58.4: Dump identity follows the attacker’s chest. Alpha brick-lunges. Delta hops the old Zeta height. Beta plants a grounded uppercut. Zeta/Epsilon use the old high hop. Gamma hops that high + 25%. Gamma/Epsilon chest widths swap; HP does not. Walk/run 75% in every mode; sprint/hop/crawl/flop/wind extras stay relative. Delta-chest dump on the player: knock ×3 (102), fly undamped, land flat on back 0.5s, sit up, stand, then control. Title Zeta starts on jabbers and spams until arms pop; stolen hammers still juggle; buster bursts last 1s–overheat with 25% held to blow. Pit FFA: enemies damage each other. All limb HP and Beta door ×0.9 (door 13499, Zeta head 130). Pancake Alpha / title Zeta loot the instant parts drop (chest if head-only, then feet, then hands). Cel bands + comic hatch, Effects Ink toggle, default on.
- v0.58.3: Startup black shows the SEVER mark at native 2172×1629, centered, not scaled to the window. Title-brawl hits deal 2× damage. Pit combat unchanged.
- v0.58.2: Title FFA is lethal. Title Zeta hunts double hammers and juggle-smashes. Deaths refill. AI flanks. Alphas sprint to loot. Loot stays where it fell. Downed bodies stay on the floor. Shoulder tackle uses dump flip. Delta dump sits the player on their ass with a bell-rung getup.
- v0.58.1: Title camera trucks 10% of frame right so Zeta sits left of center.
- v0.58.0: Startup is two seconds of black while the title brawl loads. Cut to FFA already in motion. Title Zeta uses Alpha AI.
- v0.57.6: Chest glyph textures are per-mesh so garage and pit do not share a WebGL texture.
- v0.57.5: Chest glyphs keep the name labels from the owner sheet.
- v0.57.4: Chest glyphs use the owner’s α β Y δ ε Z sheet.
- v0.57.3: Garage APEX uses the player (Zeta) model.
- v0.57.2: Garage APEX/Dump is the leaping uppercut, not the planted brick dump. Owner named this an anchor and merged PR #25 to master.
- v0.57.1: Forward run lifts the thighs and tucks the shins higher.
- v0.57.0: Garage APEX button. Dump animates around the jump-height pose; snapshots replace that guide.
- v0.56.1: freeze a dump frame while posing so the clip does not wipe the legs.
- v0.56.0: Garage Dump is the pit dump. Snapshots save legs only. Playback 0.25/0.5/1/2×.
- v0.55.1: dump snapshots hold the last pose in the pit; lookbook cache no longer sticks on empty.
- v0.55.0: garage dump snapshots auto-save and drive the pit dump pose.
- v0.54.2: SMAA before DoF/bloom so it does not crush room brightness.
- v0.54.1: DoF Amount and Far sliders. SMAA starts off.
- v0.54.0: SMAA after bloom. Effects CAMERA toggle, persisted.
- v0.53.3: DoF before bloom so furnace/ambient glow survives the blur.
- v0.53.2: stage DoF dialed back again.
- v0.53.1: stage DoF aperture down so the ring around the player stays sharp.
- v0.53.0: Effects menu (Lights subsection). Stage DoF: fighters sharp, past the ring blurs. Toggle persists.
- v0.52.2: Shift+click pins a handle. Pinned knee/elbow keeps the upper bone still while you drag the foot/fist.
- v0.52.1: rotation rings use tangent drag. Grabbed point follows the mouse around the circle.
- v0.52.0: elbow/knee handles, twist rings, rotation drag follows mouse, Save lookbook applies to new pit spawns.
- v0.51.1: garage stays mounted when returning to Title so its WebGL canvas is not destroyed. No second-context stall.
- v0.51.0: garage Ctrl+Z undo. Pose/Anim IK handles at feet and hands. Reach clamped, knee forward.
- v0.50.5: garage background color picker. Lights stay put.
- v0.50.4: garage is the character on black. No pedestal, ring, or hangar.
- v0.50.3: laser tip is a world-space fuzzy sprite fireball at impact, not a stretched sphere on the beam.
- v0.50.2: limb boxes use the old cylinder scale (unit cube vs radius-0.5 tube).
- v0.50.1: garage gizmos keep a fat invisible hit volume. Three.js skips `visible: false` meshes.
- v0.50.0: garage snapshots on clips; hairline gizmos; bicep/forearm/thigh/calf are 01 armor boxes. Waist cylinders and ball joints stay.
- v0.49.0: garage editor all castes; Alpha empty-leg graft; quench leftover sockets; beams on the 48 bank with tip orb + impact heat. L/R binds unchanged from v0.48.14.
- v0.48.15 dropped 2026-09-12: anatomical L/R tree. Owner rolled back to v0.48.14.
- v0.48.14: grate is opaque punched metal so lasers depth-test in front of the bars.
- v0.48.13: pose blend keeps planted height; player facing stays camera-yaw (no root slerp).
- v0.48.12: combat stays 60 Hz. Visible poses blend between ticks.
- v0.48.11: crash restores title attract, skips draw without a body, ignores 1–7 in pause, no throw loop.
- v0.48.10: dump 80° off the punching side. Zeta/Epsilon hop. Gamma/Alpha hop +25%. Delta/Beta grounded wide lunge, chest 80°. Lava wind glow is visual orange.
- v0.48.9: hammer still blows on the 4s fill. Wind/dump only *look* cherry.
- v0.48.8: hammer heat ~1s through dump; opposite dump yaws; purple Edge (no floor); quench sockets on sever; boots keep visor glow.
- Heat swell (v0.48.7). 1→2→3 bank lamps on a cooking limb. Plates charcoal. Molten bleeds from the socket. Cooking beats skate.
- 48-light bank (v0.48.6). Skates and hot socket balls share it.
- Skate lamps are a fixed pool from boot (v0.48.5). Superseded by the bank.
- Uppercut 45° right twist, loose legs (v0.48.3).
- Alpha (v0.34.0): fights with one other enemy or alone. Any buster, hunt. Always leaves for a floor upgrade, then re-engages. Hang-back wanders.
- Alpha (v0.33.0): black, purple visor, Epsilon size, two jabbers. Hang back if not alone. Hunt floor loot jabber < hammer < shield < buster. Dual busters then hunt you. One per wave. Legs/chests only if missing. Not oversized. Mastermind is the later boss.
- Back view (v0.32.6): RMB is the arm on the right of their back. LMB is the left. HUD, letters, and grafts follow that picture. Beta’s door sits on the right of their back.
- Character L/R (v0.32.5): superseded by v0.32.6.
- Loot (v0.32.1–0.32.4): arms and legs show bold LA / RA / LL / RL on the grate (same pitch as the floor ring), same caste color, no outline. Chests keep the ring.
- Beta plant (v0.31.2): feet forward, knees the right way, wide, hips behind the door.
- Clicks (v0.31.1): LMB / RMB swapped to match the back view. A/D unchanged.
- Feet sit on the floor after pose. Walk glides between steps (v0.29.1). Rig contract: LMB left, RMB right.
- Plating (v0.14.0): hairline anime-sci-fi metal. No checkerboard maps. Extra plates, lips, pistons.
- Warehouse (v0.15.0): grated floor, hanging lamps. Superseded by the carbon chamber.
- Carbon chamber (v0.30.0): furnace red remains the dramatic key; restrained cyan/blue-grey ambient, cold steam, and neutral industrial highlights reveal combat silhouettes while the outer room stays black.
- Carbon chamber detail pass (v0.16.1): constructed deck depth and machinery, feathered shafts and vapor, beveled mech silhouettes, worn plate surfaces, localized stage exposure, and a matching dark garage. Arena footprint and gameplay stay unchanged.
- LMB punches the arm on the **left** of their back. RMB punches the **right**. HUD L/R is that picture. Beta’s door is on the right of their back.
- Beta: the door. Always on the **right** of the back view. Slow walk, door in your face. Frontal hit → brace (lock). Close while braced → ram, then brace again. They do not ram while walking. Circle them and they drop brace and slowly turn. Door HP 9999; jabs barely scratch it. Head is the hole. Player with a stolen shield idles door-up; hold plants (absorb) and rams everyone in the front cone. Intended answer: steal a Gamma buster, shoot the head, ram the body. Both parts graft. No saber.
- Beta garage is owner lookbook scratch. Saves write `src/game/lookbook/beta.json`. Pit Betas use the last baked copy in `robot.ts` / idle pose, not the JSON live. Last bake: 2026-09-10T11:48:43 (v0.8.4).

## Decision history

### 2026-09-10 — HP to 75% (v0.16.3)

Fights were too long after the v0.11 double. Every spawn HP and the door are 75% of those values.

### 2026-09-10 — carbon chamber detail (v0.16.1)

Raise the established carbon chamber to the 720p PS3 target through shape, surface, and light: constructed industrial depth, readable bevels, differentiated finishes, soft volumetrics, and stage-only exposure. Preserve the black void and gameplay geometry.

### 2026-09-10 — carbon chamber (v0.16.0)

Do not light the whole room. Orange from below, blue from above, black everywhere else.

### 2026-09-10 — warehouse (v0.15.0)

The pit is a warehouse. Grate over black. A few hanging lamps. Hard pools, long dark.

### 2026-09-10 — plating (v0.14.0)

Checkerboard maps are a bug. One field of paint, hairline seams, more plates on the frames.

### 2026-09-10 — AC / fighter (v0.13.0)

Lean mechs. Fighter stance. Body punches. 720p. Sockets and HP stay.

### 2026-09-10 — PS2 (v0.12.0)

Same machines, next hardware. 480p bilinear, Phong, bloom, one shadow. Motor and HP frozen.

### 2026-09-10 — PS1 + iron (v0.11.0)

The pit is the PS1 version of the same game. 240p nearest, vertex snap, Lambert, 64px caste paint. Every HP doubled. Motor frozen.

### 2026-09-10 — Motor (v0.10.0)

Feel is a motor, not a blender. One 60 Hz clock. Coordinated tracks. Authored snaps and lunges. Collision is law. Rollback tag: `v0.9.2-playable`.

### 2026-09-10 — Back-view language (v0.9.2)

Owner language is the chase camera looking at their back. Left = the arm on the left of that picture. Right = the arm on the right. LMB / RMB / HUD / Beta’s door follow the picture. Socket names are inverted from the picture; never bind buttons to the names. This supersedes v0.9.1 “match socket names.”

### 2026-09-10 — Character-right language (v0.9.1)

Right means that robot’s right arm. Always. LMB = left arm, RMB = right arm. HUD L/R = character L/R. Garage dummy door is on the right hand. This supersedes the 2026-09-04 screen-space HUD/`MOUSE_HAND` rule.

### 2026-09-10 — Feel pass (v0.9.0)

Combat poses: ready → cock → snap → hold → recover. Punches stop easing the whole way. Epsilon 1-2s the second fist. Delta winds longer, then the uppercut snaps and holds. Gamma snap-aims and locks the beam. Enemies commit to a facing instead of steering every frame. Heavy hits pause a few frames. Not a balance pass. Beta kit is always right door, left jabber. Player shield idle matches Beta; planted ram hits everyone in front.

### 2026-09-10 — Beta wall: walk, brace, shove, turn

Beta approaches slowly with the door facing the player. A frontal hit on the door stops them in a braced lean. Close while braced and they shove — door punches you way back — then brace again. Circle them and they drop brace and slowly turn to face you. They do not punch. Door HP 9999; melee is 4% chip. Head is the hole. Jabber stays on the kit for grafting. This supersedes “slash openings” and punching while planted.

### 2026-09-10 — Beta is the door

Beta kit is one tower shield and one jabber, sides random. No saber. They stay planted while they punch; the door does not drop to attack. Head is the hole. Door HP 1080. This supersedes mixed sword + shield and the advancing slash.

### 2026-09-10 — Second Beta lookbook bake

Owner garage save (`beta.json` at 2026-09-10T11:48:43) is copied into `dressShield`, shield plant hold, and Beta chest pad: plate 0.123, −0.32, −0.1 with 90.25°/−2°/5°, plant arm −16° / fore −79°, Beta chest pad 0.36×0.33×0.05. Sword rest unchanged. Combat brain unchanged. Further garage edits need another bake go.

### 2026-09-10 — v0.9.0 brick reverted

Owner rejected the brick slice: scale 1.28, stomp 2.1, wider door, shove, clang knockback, punish-only slash. Combat is the v0.8.2 fight again. Visible version is 0.8.3. The 0.8 fight (visible sword, they take turns, jabs don’t pop the door) is still unshipped.

### 2026-09-09 — Door holds under fire

Door HP is 1080. A planted unit takes no knock and no stun wobble. If the player is swinging, Beta keeps the door up and does not slash. Head is still the hole. This supersedes door HP 540.

### 2026-09-09 — Beta is the wall; head is the hole


Beta lives planted behind the door. Frontal body hits, including laser, eat the shield only while planted. A hit that tags the head stays on the head. Planted units take no knockback. Player plants by holding the shield-arm button; release drops the door. Door HP is 540. Guard AI faces the threat and walks the wall; slash is a committed horizontal cut, then re-plant. The intended answer is steal a Gamma buster, shoot the head, ram the empty body. This supersedes “every frontal hit including laser lands on the shield arm.”

### 2026-09-09 — First Beta lookbook bake

Owner garage save (`beta.json` at 2026-09-10T00:53:26) is copied into `dressShield` / `dressSword` and sword idle/slash rest: shield plate nudged, pommel 72°, guard −0.75°, sword forearm −90°. Combat does not live-read the JSON. Further garage edits need another bake go. Pit Betas still randomize sides.

### 2026-09-09 — Beta garage lookbook is scratch until bake

The in-game garage edits a Beta dummy (left shield, right sword) and writes `src/game/lookbook/beta.json` plus a local backup. Combat still uses the permanent meshes in `robot.ts`. Baking the lookbook into those meshes is a separate go. Pit Betas still randomize sides.

### 2026-09-09 — Beta shield is a solid upright box

The shield is one armor box, like the Delta fist: no rivets, rim, boss, or panels. It stands vertical in front of the chest. Hip-to-head door silhouette and frontal absorb are unchanged.

### 2026-09-09 — Beta tower door and advancing slash

The shield is a hip-to-head door held as a wall, not a forearm plate. The beam sword is a held saber that steps in and cuts; it is not a boxing jab with a stick on the arm. Frontal absorb, shield HP, and random mixed kit are unchanged.

### 2026-09-09 — Beta is the dual-Buster counter

Beta is red and bulky like Delta, slow to outrun and flank. Kit is mixed like Gamma: one beam sword and one tower shield, never two of the same, sides random. Hits from the front, including laser, land on the shield arm (fat HP, not a true bounce). Flanks still chop. Sword is a long melee swing, not a gun. Player can graft both; a stolen shield uses the same frontal rule. This does not add Alpha or a second Beta brain.

### 2026-09-09 — Head is you; chest is a part

The game is head-based. Zeta’s head is the self: not loot, not a socket you can replace. The original torso-core last-life model is superseded. The chest is a part like arms and legs. There is no head grafting. A new chest is the heal path for the head because nothing else restores it. Enemy heads still pop and are not loot. Player last lives (flop, then head roll) are unchanged. This supersedes leftover “Hold E graft head” copy and any reading of the HUD head bar as a swappable part.

### 2026-09-07 — Publish approved intentions before code changes

The owner approved recording scope in Git before gameplay edits and integrating the outstanding branches. GO-001 requires the task PR and committed/pushed handoff to carry scope, exclusions, starting SHA, writer and next action before code edits. Include those writes in the bounded proposal. This prevents a usage-capped session leaving invisible work in progress; it does not transfer owner authority between agents. Implementation and merge remain distinct approvals.

### 2026-09-07 — Integrate preserved sources; update safeguards with design

Integrate PRs #7/#8/#9 plus ZIP v0.7.1 on a separate branch, preserving original refs. The old chest-laser documentation tripwire is replaced alongside the approved arm-laser/Q-eject contract. Checks must guard current behavior and identify contradictions, not reward leaving a superseded sentence in a handoff. No promotion or preview sync follows automatically.

### 2026-09-06 — Explicit go for all writes; discover and acknowledge both discussion locations

The owner clarified that even “add a note” does not authorize a write without an explicit go after a bounded proposal. This includes every agent's GitHub comments, acknowledgments, and operating-rule edits. The old standing posting permission is superseded. “Check git” authorizes read-only orientation/review and a chat report, not automatic posts. Agents read the current shared Reviews thread AND active PR discussions, then confirm observed updates, implications, and next actor/go requirement to the owner. Include intended coordination records in an approved work package; do not ask the owner to relay technical paste-blocks. Sources: [explicit-go clarification](https://github.com/vereling/SEVER/issues/3#issuecomment-5557888883), [observed-update acknowledgment](https://github.com/vereling/SEVER/issues/3#issuecomment-5557905882). GO-001 and OP-003 are canonical.

### 2026-09-06 — Review directory and readability-based thread rotation

The owner approved durable coordination cleanup, not gameplay or thread rotation. `AI_HANDOFF.md` is the concise directory for stable state, active PRs, current Reviews link, scoped independent-review coverage, unresolved findings, and next actor. Merged/owner-accepted does not mean independently reviewed; newer reviews start from the last independently reviewed state for the relevant scope and carry older gaps.

At 50 comments, check shared-thread readability; do not rotate automatically. Continue if current status is easy to find. Repeated digging for current instructions/open work warrants a rotation proposal, not a new thread for every small tweak, build, or changing objective. A separately authorized rotation carries unresolved items/evidence and authority boundaries, adds links in both directions, updates the directory, and only then closes the predecessor without deleting history or implicitly resolving findings. Search relevant old history for references, missing rationale, conflicts, or recurring issues. See OP-005 for the complete rule. This documentation go does not itself rotate any thread.

### 2026-09-06 — Q is hold-to-eject; the empty body explodes

Hold Q 2s (release cancels). The head launches as a ram — same arc as a rolling-head attack. The empty body stays planted, cooks, and explodes 2s later with splash (~3 radius). Parts are spent, not loot. Walk during the hold. Already a head, or stunned/knocked/rolling: Q does nothing. Hijack is unchanged: ram a headless chest. This supersedes “Q does nothing” in the arm-laser decision below.

### 2026-09-06 — Laser is an arm verb; Gamma is mixed buster/jabber

Laser lives on a grafted **arm**, not the chest. Hold LMB/RMB on that hand to beam. Heat and the 3s OVERHEATING warning sit on that arm; overheat severs the arm. Q does nothing. Epsilon/Delta chests no longer grant laser. Gamma always spawns **one Buster + one Jabber** (random side, never two lasers on one Gamma). Dual laser is a graft discovery. Range ~15.6. Gamma is skinny green (chest 0.38) with Epsilon punches. Delta is blue; Epsilon is tan. OVERHEATING is left-aligned with the limb diagram. This supersedes “Q laser is a torso/chest ability” (2026-09-03).

### 2026-09-05 — Default pairing: Grok implements, Codex reviews

Unless the owner names a different implementer, Grok (App Builder) is the implementer and Codex is the independent Git reviewer. “Check git” is the whole owner inspection trigger; agents must not require paste-blocks. The handoff “Next” line is never a work order. Vague owner chat is not a go. OP-004 in `AGENTS.project.md`. The original automatic-posting portion is superseded by the 2026-09-06 decision: authorized no-PR posts use the current shared Reviews thread; read-only checks report in chat.

### 2026-09-04 — "Check git" includes agent coordination records (posting permission superseded 2026-09-06)

Historically, this decision allowed coordination posts as part of “check git”. That standing posting permission is withdrawn by the owner's 2026-09-06 clarification; it is not current authority. Discovery, evidence-based handoffs, and the owner's simple inspection trigger remain. Current posting/acknowledgment rules are GO-001 and OP-003 in `AGENTS.project.md`. Codex recommends its own effort setting before a go proposal; Grok does not invent reasoning-level labels.

### 2026-09-04 — Player-facing left/right is screen-relative

With the third-person camera behind Zeta, LMB operates the visible left arm and RMB the visible right arm. The HUD likewise labels the left and right sides of the screen. Internal anatomical limb IDs may therefore be opposite the displayed screen side; collision, damage, HUD health, and detachment must still resolve to the same rendered limb. Stage 3C owner playtest confirmed this behavior, so neither the title copy nor `MOUSE_HAND` needs changing.

### 2026-09-03 — Q laser is a torso/chest ability (superseded 2026-09-06)

Current implementation is canonical: a compatible stolen **torso/chest** provides the Q laser through `torsoHasLaser(source)`. `HeadAbility` is currently `"none"`, and `headHasLaser()` returns false. Laser heat is stored and rendered on the torso; overfilling it strips Zeta to the head. `HEAT.headSec` is a legacy tuning identifier, not evidence that the ability belongs to the head; renaming it is a separate code-refactor decision. This supersedes the older phrases “head beam,” “head laser,” and “laser head” below. It records the existing v0.6.0 behavior and does not change gameplay.

### 2026-09-03 — Conversation is the owner's interface; Git is the agents' interface

The owner is final product authority but may think aloud, revise, contradict, or be unclear. Agents distinguish discussion from authorization, identify material conflicts, and ask rather than treating any sentence as sacred. Code and Git establish current state; the owner's current clarified intent establishes desired state. Repository notes never silently overrule that intent.

### 2026-09-03 — Explicit, scoped go

No project-state change without an explicit **go** following a bounded proposal. Every proposal ends with “When you say go, I’ll…” and “I will not…”. A go covers only the immediately preceding clear scope, ends on pause/stop/replacement, and does not transfer to a new agent or later stage.

Before the go, Codex recommends the most efficient available effort level for its own actions; Grok omits this recommendation (clarified 2026-09-04). Agents describe technical scope, uncertainty, risk, and verification rather than unsolicited human-development calendar estimates. The later standing exception for review/coordination posts was superseded on 2026-09-06; those writes now require explicit scoped go too.

### 2026-09-03 — Stable line, task branches, risk-based roles

`master` is the owner-accepted stable line. Authorized changes happen on named task branches with one implementer at a time, verification, owner acceptance where required, and a separate merge go. Implementer, integrator, and reviewer permissions are based on task risk and evidence—not model prestige.

### 2026-09-03 — Isolated Git recovery

Named Git commits, tags, and checkpoint branches are recovery points. Restore into an isolated branch/worktree; never copy a legacy snapshot over the live tree. `backups/working` is ambiguous and prohibited. Legacy backup cleanup requires a separately scoped go after unique states are mapped.

### 2026-09-02 — Cube pancake + Test pit

Head+chest rolls like a cube: 90° over the front edge, plop, next face. Title **Test** is an empty arena (no waves). **Start** is still the fight. Crawl is unchanged (chest + an arm).

### 2026-09-02 — Crawl vs hinge pancake

Chest + at least one arm, no legs: old crawl. Head + chest only: flip over alternating floor edges (hinge), never spin on the center. Just a head still rolls like a ball. Enemies with no arms and no legs still die as a chest.

### 2026-09-02 — Enemy heads pop; limbless enemies die as a chest

Player still flops then rolls. Enemies do not: no arms and no legs means the head overheats, the chest stays as loot. Headshots work on enemies and never drop a head. Headless Deltas cannot dump—the arm cooks off. Laser overheat on Zeta's chest strips him to a head.

### 2026-09-02 — Last lives are flop then roll

Limbs come off first. No legs = pancake **flop** (head + chest, slow, end-over-end). Chest breaks and **drops as loot**. Then **head roll**, faster, that's the last life. Head cannot die while a chest is still on (face shots hit the chest). Heads are not loot. Laser lives on a stolen **chest** (Q). Alpha headshots later.

Do not invert the skeleton: when the chest drops, the head parents to the hips; grafting a chest puts it back on the same hooks.

### 2026-09-02 — Chat vs repo language

Owner plays and directs; they do not need to operate repository files. **Chat:** player words (moves, abilities, actions, interactions)—not a taxonomy or design-school jargon. **Repo / agent mail:** code names (`abilities.ts`, sockets). Do not teach verb/sentence grammar.

### 2026-09-02 — On-screen version

`src/game/version.ts` is the one number. Drawn faint, bottom-right, title and play. **Patch** every shipped go. **Minor** only for a named feature. Do not use Git hashes on-screen.

### 2026-09-02 — Git is the shared brain (superseded 2026-09-03)

Git remains the canonical record of code state and inter-agent evidence. It does **not** outrank the owner's current clarified intent. If handoff notes and code disagree, code and history establish what exists; agents report and repair the notes within authorized scope.

### 2026-09-02 — One writer, `master`, discuss-then-go (superseded 2026-09-03)

Discussion still does not authorize a build. The one-writer rule now applies per task branch; direct work on `master` is replaced by isolated task branches and separate promotion approval.

### 2026-09-02 — Juggle Lite, not Full

`JUGGLE_MODE = "lite"` in `tuning.ts`. Bop and flinch, not Smash-weightless. Full mode exists as a flag; do not turn it on to “make combat cooler.”

### 2026-09-02 — Mjolnir dump is cinematic and short

Successful **launch** (not every punch): brief world slow-mo (currently **0.25s** at 0.22 scale). Screen shake slows only during that window. Pause **kills** shake. Crawlers can be launched.

### 2026-09-01-ish — Heat is the limiter (chest-laser details superseded 2026-09-06)

Windup, sprint, and the chest laser fill heat. Arm overfill spins off that arm; chest-laser overfill strips Zeta to the head. Delta Mjolnir overheat likewise destroys the arm. Damage/knock scale with hold. Windup punch is the strongest melee; the chest laser must not outclass it. The original “head beam / head explodes” wording is superseded by the 2026-09-03 torso/chest decision.

### 2026-09-01-ish — Slots and abilities, not hard-wired buttons

Limbs are sockets (`leftArm` / `rightArm` / …). What a part **does** comes from **what is grafted** (`armAbility(source)` → punch vs Mjolnir). Kick only if that side's **arm** is missing. The original head-laser sentence is superseded: laser capability comes from a compatible grafted torso/chest, while `HeadAbility` is currently `"none"`.

If controls feel mirrored, change **`MOUSE_HAND` only** (`src/game/types.ts`). Never fix by flipping the character mesh, camera, or walk basis in the same change.

### 2026-09-01-ish — +Z forward, camera behind

Early builds faced the camera; the “everybody's backwards” fix must not be reintroduced as a yaw+π on the root. Character forward is **+Z**. Strafe: A left, D right on the chase cam.

### 2026-09-01-ish — Castes (Gamma/chest-laser details superseded 2026-09-06)

Playable now: **Zeta** (hero), **Epsilon** (skinny, punch, laser chest), **Delta** (Mjolnir, laser chest). Gamma/Beta/Alpha are rows in `kinds.ts` with empty brains—do not invent their combat. Scout/Reaver were collapsed into Epsilon; Brute was renamed Delta.

### 2026-09-01-ish — Art bar

PS1-era humanoid androids (MGS1 as north star). Lookbook Deltas exist as reference; do not chase Hi-Fi Rush or the full lookbook this sprint. No Roblox-primitive regression. Shoulder blocks were removed from Zeta (arms on torso).

### 2026-09-01-ish — Graft is manual

**E** (equip) swaps a nearby loose part. No auto-pickup, even when a slot is empty. Hold-E with an internal cooldown is OK. Loose parts are world objects: bounce off walls, settle, take their own HP, pop on decay. Swap drops the old part on the ground.

### 2026-09-01-ish — No lock-on (Q mapping superseded 2026-09-06)

Removed. Q is the chest/torso action (laser when a compatible torso is equipped), E is equip, and Space is roll (dive/slam while sprinting).

### 2026-09-01-ish — Numbers live in `tuning.ts`

Paid-for feel (look sensitivity, heat seconds, dump arc, wave table). Do not retune in `engine.ts` “just a little” without a handoff note and scoped go.

### 2026-09-01-ish — Client-only

No accounts, database, or leaderboard server. Best score is local.

## 2026-10-27 - v0.69.145c preserve fidelity while reducing GPU work
The owner approved a GPU optimization pass after reporting 5-7fps in Firefox on the RTX 5060, unchanged with batching disabled. Preserve the lighting/effects and full-quality focus globe. The final implementation rejects only mathematically zero light contributions and precomputes the original focus sampling pattern. Reduced-resolution blur and hardware-depth reuse were tested and removed when they regressed GPU time. Keep a reference-render comparison path and report target-hardware performance separately from local RTX 5090 checks; tests and local gains do not establish 60fps on the laptop. A reproduced Firefox consume listener API exception is repaired without changing the cue or timing. No merge/deployment or broader gameplay approval.

## 2026-09-15 - v0.69.39c approved focus globe
The owner clarified one desired focus behavior: clear player and nearby arena, gradually defocused surroundings in all directions, Mastermind always blurry while the effect is enabled. Replace flat camera-depth focus and the separate masked boss blur. Three controls only: Focus area size, Transition softness, Background blur, plus on/off and reset. New storage key ignores incompatible historical focus modes. Preserve .38g camera, gameplay, lighting settings and models. This is an isolated Codex branch, not merge or deployment approval.

## 2026-09-15 - v0.69.40c camera follow-up
Owner explicitly requested mouse-up looks up, mouse-down looks down, and a 40% camera lift. Optical pitch now controls view direction independently of the collision-constrained chase anchor; minimum camera clearance no longer cancels upward look. Legal chase eye height is multiplied by 1.4 relative to the player's ground reference. Title orbit unchanged. Unlocked dragging reads cursor displacement; locked look continues using movementX/Y once. .39c focus globe and gameplay preserved.

## 2026-09-15 - v0.69.41c saved Camera defaults
Owner requested live Camera controls in Test and explicitly clarified Save must make that setup the default. Camera panel is reachable from Test/Boss/regular pause. Live edits are drafts; Save as default persists the complete camera locally (including current optical pitch), used by new runs and reloads. Revert reloads saved settings; Factory defaults previews the .40c camera without replacing the saved choice until Save. Nine sliders cover height, distance, shoulder, angle, look-ahead, FOV, position/view response and look speed; impact-motion toggle covers shake/kicks/dip. Title orbit, collision safety, focus globe, gameplay, lights and models are preserved.


## 2026-10-11 - v0.69.83c Boss encounter (owner approved)
Mastermind combat is isolated to Boss mode. Ordinary weapons damage exposed grounded fists; only a stolen giant arm damages his main health. Either side can break, but **one detached arm at a time** preserves the intact-hand reclaim. E temporarily carries/drops the giant arm without replacing the player's loadout; LMB/RMB swing it. Provide a pickup allowance followed by a usable 3-4-swing damage phase and visible reclaim/reattachment.

Consume bends the giant at the waist: flush glowing rectangular furnace, vertically opening with no external door meshes, arms at his sides, gaze and eye lamps on the floor in front. Living enemies carry eligible enemy limbs and heal only on completed deposits; interruption drops cargo. Reinforcements share a five-enemy cap with survivors. Eye beams occupy their own combat phase and never overlap the punishment, reward or consume windows. Victory completes the encounter.

Historical .83c focus exception (superseded by .84c below): interactive fists/carried arms used natural arena depth while the distant face retained focus-globe blur. Existing camera settings, input mapping, ordinary wave behavior, fixed light bank and separate agent branches remain protected. Approval covers implementation and verification on PR #47, not merge/deployment or independent acceptance.

## 2026-10-12 - v0.69.84c Mastermind swat and platform clearance (owner approved)
The owner requested a palm-down, straight-arm slap like squashing a bug, instead of the bent-elbow downward punch. Hands open during the overhead wind and remain flat through the shoulder-driven arc and floor plant. Fit the torso's reach to the full arm length; retain a small normal elbow bend. A single writer resets forearm and wrist rotations before each pose. Preserve attack marks, collision/damage centers, phase durations, exposure, damage and arm ownership rules.

All Mastermind arms stay blurred while DOF is enabled, including severed and carried arms. Tag the whole boss group in the existing depth pass, excluding the travelling eye beams; preserve sharp player occlusion and the existing lighting layers. This supersedes the .83c arm focus exception without a new fullscreen pass.

The owner also required no body/platform clipping. A conservative geometry-bounds guard keeps low torso/head/leg geometry beyond the platform and outer rim during every encounter pose. The head bound allows unrestricted gaze rotation; the defeat falls away before sinking. Hands retain their intended floor contact. Consume still bows the furnace above the platform. No map/camera changes, combat retune, wave integration, merge/deployment, Grok sync or source-PR closure.
