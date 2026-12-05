# SEVER patch notes

This is the running changelog for the **d** build line at [sever.recklessroger.com](https://sever.recklessroger.com/). The version shown on the title screen identifies the build you're playing. Each entry links to the associated Git record. Publication and a merge to master are separate events.

## 0.69.209d
[Release source](https://github.com/vereling/SEVER/pull/151)
- Repaired the repeat in SEVER LOOP 6. Its last two seconds now lead into the next pass without the bass/chord jump. The intro, loop length, level, and other tracks are unchanged.

## 0.69.208d
[Release source](https://github.com/vereling/SEVER/pull/150)
- Ordinary loose parts now roll, tumble, and collide in three dimensions. Heavy parts transfer momentum between robots and each other, then settle under gravity.
- The 20-part cap, floating prompts, grafting and furnace behavior are unchanged. Sleeping parts stop simulating until contact wakes them.

## 0.69.207d
[Release source](https://github.com/vereling/SEVER/pull/149)
- Dropped arms, legs, and shields settle flat without inheriting a bent attack pose. Old robot poses no longer turn detached shields or arms through the floor.
- Documented the rig/socket and chase-view direction boundaries. Player controls and labels are unchanged.

## 0.69.206d
[Release source](https://github.com/vereling/SEVER/pull/148)
- Loose robot parts sit flat with no floor markers. Floating pickup prompts remain.
- Robots and heavy parts push back against each other; parts also collide with each other, scrape, and settle.
- Kept the 20-part cap, part condition, and the special Mastermind scrap and furnace interactions.

## 0.69.205d
[Release source](https://github.com/vereling/SEVER/pull/147)
- Moved Now Playing directly above the version number on the lower right, clear of the body HUD.
- Deleted SEVER LOOP 3 from the combat rotation and from the shipped game. Other track names and numbers are unchanged.

## 0.69.204d
[Release source](https://github.com/vereling/SEVER/pull/146)
- The arena keeps up to 20 loose parts instead of 10 before clearing the oldest uncarried part.
- The gameplay HUD shows the name of the combat track actually playing.

## 0.69.203d
[Release source](https://github.com/vereling/SEVER/pull/145)
- The current track keeps playing through Mastermind. When he dies, it fades out and a different track takes over.

## 0.69.202d
[Release source](https://github.com/vereling/SEVER/pull/144)
- A normal dodge roll takes 0.5 HP off each attached part except the head, down to a minimum of 1 HP. Sprint dive damage and its recovery roll are unchanged.

## 0.69.201d
[Release source](https://github.com/vereling/SEVER/pull/143)
- The red horizon rises as wave 10 starts. Mastermind stays hidden until wave 15 is clear, then rises into the fight.
- Mastermind returns after waves 30, 45, 60 and every 15 waves thereafter. After each victory the run resumes with the same body, gear, loot and score. The standalone Boss mode plays the same fight without the waves. Both modes show the shared fight revision, MM-01.

## 0.69.200d
[Release source](https://github.com/vereling/SEVER/pull/142)
- Added a hardware-acceleration tip at the bottom of the title screen in the same typeface as the prototype credit. Gameplay and the loading screen are unchanged.

## 0.69.199d
[Release source](https://github.com/vereling/SEVER/pull/141)
- Each part that reaches Mastermind’s furnace restores 4 of his 1,200 overall HP and still repairs the more damaged arm. The furnace does not passively heal him.
- Settled Mastermind arm scrap is marked by a cyan ring on the grate. The ring disappears while the scrap is carried or thrown and returns if it lands back on the grate.

## 0.69.198d
[Release source](https://github.com/vereling/SEVER/pull/140)
- Mastermind’s ground slam kicks harder, throws a lit shockwave across the grate and sends more debris out from each fist. The BLAMM is stronger at gameplay distance. Attack contact, timing and laser effects are unchanged.
- Furnace reinforcements now use Epsilon, Gamma, Delta, Alpha and Beta in that order. Fight opening and the five-enemy cap are unchanged.

## 0.69.197d
[Release source](https://github.com/vereling/SEVER/pull/139)
- Head-ram aim assist favors a reachable, unobstructed neck when a headless enemy is clustered with an ordinary target. Deliberately aiming at a separate enemy still produces a normal ram, and hijacking still requires contact.

## 0.69.196d
[Release source](https://github.com/vereling/SEVER/pull/138)
- Mastermind’s ground slam lands with a layered BLAMM and a stronger camera jolt. Eye-beam ignition gets its own punch and short kick; the continuous motor sound and subtle sustained shake remain.
- Reduced both R-pods to exactly 75% of their previous size around their original mounts. The skull and eyes are unchanged.

## 0.69.195d
[Release source](https://github.com/vereling/SEVER/pull/137)
- Mastermind plants, lifts, and withdraws his legs in separate steps. Both lower legs emerge before the long-reach slam, while the planted sole and fist still meet the grate at impact.
- Extended both R-pods outward for a wider silhouette, using the supplied Mastermind still as reference.
- Mastermind’s beam catches normal movement. A sustained sprint can stay ahead of it; cover and shield blocking still work. Firing duration and damage are unchanged.
- Added a continuous eye-beam sound with a rising coil whine, low motor resonance and a modulated metallic rasp through charge and fire. The ignition hit remains distinct.

## 0.69.194d
[Release source](https://github.com/vereling/SEVER/pull/136)
- Prone hammer dumps give control back as soon as the uppercut clears its hit window, whether it lands or misses. The visual follow-through plays faster. Standing hammer attacks, the hit window and hitstop are unchanged.
- Mastermind’s ground impacts kick the camera, and his firing eye beam adds a much softer vibration. Both respect the screen-shake and reduced-motion settings.

## 0.69.193d
[Release source](https://github.com/vereling/SEVER/pull/135)
- A lone hammer tilts Roger down onto the same low shoulder as his torso-only side roll. The overhead spin still stays put and the original torso roll is unchanged.
- One- and two-arm prone neutral use the same body posture and remaining arm placement. Losing the other arm no longer swaps in an upright idle.

## 0.69.192d
[Release source](https://github.com/vereling/SEVER/pull/134)
- Aligned the title, controls and menu at 1080p and ultrawide 5K2K. Removed the decorative footer and duplicate slogans; all menu actions, best score and the prototype credit remain.

## 0.69.191d
[Release source](https://github.com/vereling/SEVER/pull/133)
- Added “A combat prototype for” and “Reckless Roger the Bullet Dodger” directly beneath the SEVER logo on loading and title screens.

## 0.69.190d
[Release source](https://github.com/vereling/SEVER/pull/132)
- Roger stays put while spinning a hammer prone, even with a free bottom arm. That arm braces instead of pulling him forward. Normal crawl, standing hammer, knockback, and dump timing are unchanged.

## 0.69.189d
[Release source](https://github.com/vereling/SEVER/pull/131)
- Smoothed Mastermind’s beam entry and exit, his rise out of the slam hold, and his recoil into defeat. Strike timing, eye-beam tracking during firing, fist and foot contact, and damage are unchanged.
- Loose limbs and returned furnace cargo now settle using the visible shape of the part, so an inverted boot or shield stays above the grate. Pickup range, part condition, and airborne behavior are unchanged.

## 0.69.188d
[Release source](https://github.com/vereling/SEVER/pull/130)
- Fixed a menu-to-arena hitch caused by the skate trail compiling its shaders on first motion. Verified zero first-motion shader links in fresh Run, repeat Run, Test, and Boss in the same browser test environment.
- Split the existing loading-screen warmup into smaller steps with a chance to repaint between them. Rendering quality, movement, gameplay, and Mastermind's reveal are unchanged.

## 0.69.187d
[Release source](https://github.com/vereling/SEVER/pull/129)
- Restored the prone neutral pose from 184d. Legless Jabber uses the original punch and held animation, tilted up to strike forward instead of down. Timing and damage use the original Jabber rules.
- Test's Loadout Lab installs, replaces or removes only the selected part. Other parts keep their remaining health and heat. Body-form shortcuts preserve retained parts; repairing or restoring stock Zeta are separate actions.
- The 186d crawl movement and one-leg guard stay unchanged.

## 0.69.186d
[Release source](https://github.com/vereling/SEVER/pull/128)
- Restored the 184d moving crawl animation. Roger still rests face down with his arms out, and crawl speed, the single-arm movement restriction, and the legless weapon moves stay unchanged.
- One-leg idle restores Roger's fighting guard. He balances over the surviving boot with subtle breathing and no side-to-side boot drift.

## 0.69.185d
[Release source](https://github.com/vereling/SEVER/tree/dot/sever-v069185d)
- Roger reaches, plants his hand, and drags his torso toward it instead of sliding through a looping arm pose. Two arms alternate. One arm repeats the pull and can't move Roger while attacking. With no arms, his torso rocks and rolls without a phantom pull.
- Legless neutral rests on his stomach with the arms out, rather than sitting upright.
- While legless, Jabber attacks swipe horizontally over the grate with matching fist contact. With two arms, the free hand braces and pulls between swipes. Standing tap/hold behavior is unchanged.
- While legless, Roger raises the shield above his head and back, with its angled face matching the actual covered area. The plate clears the grate while raising and lowering.
- In one-leg idle, Roger balances over the remaining foot with a slight knee bend, counterlean and breathing. Hop behavior is unchanged.
- Moved Mastermind's first-use shader and render-path setup into startup so it is not compiled on the reveal frame.
- The free lower arm still pulls during an overhead hammer spin. Crawl speed and the Gamma/Buster move remain unchanged.

## 0.69.184d
[Release source](https://github.com/vereling/SEVER/tree/dot/sever-v069184d) · [Previous source](https://github.com/vereling/SEVER/commit/0957f81912ce054cf8e380dcaa123c2eeb7f0389)
- Doubled Roger's movement speed when crawling without legs, including while the lower arm pulls him during a hammer spin. With no free arm, the spin still holds him in place. Enemy movement, hopping and head rolling are unchanged.

## 0.69.183d
[Release source](https://github.com/vereling/SEVER/tree/dot/sever-v069183d)
- Removed the three floating rectangular blocks outside the arena ring, along with their invisible collision volumes. The deck, ring, lighting and six interior pillars are unchanged.

## 0.69.182d
[Release source](https://github.com/vereling/SEVER/tree/dot/sever-v069182d) · [Previous source](https://github.com/vereling/SEVER/commit/baf5f5d3b1ac9c2208865d159a3898ca869110ea)
- With no legs, Roger tips onto the side opposite his active hammer and spins it overhead. The regular hold and dump controls are unchanged.
- Mastermind’s arms have 270 HP each instead of 540. The first chunk breaks at 135 HP remaining. Head health, chunk damage, and furnace repair per delivery are unchanged.
- His lower arm can pull him along. With only the hammer arm, he stays in place during the spin. Both sides are supported.

## 0.69.181d
[Release and verification](https://github.com/vereling/SEVER/pull/123) · [Previous source](https://github.com/vereling/SEVER/commit/497625c8cddcd936137704ee7c90dd3cfb0612b9)
- A part Roger drops keeps its health when picked up again. Moving it to a socket with a different maximum preserves its remaining health percentage.
- Damage taken on the floor still counts. Destroyed player parts cannot come back as fresh gear. Untouched enemy loot is unchanged.

## 0.69.180d
[Release and verification](https://github.com/vereling/SEVER/pull/122) · [Previous source](https://github.com/vereling/SEVER/commit/26a6247c160220269a188464e6d72525913a58ff)
- Break pieces from Mastermind's grounded arms, pick up a chunk with either swap button, and throw it at his head with either attack button. The throw helps when aimed near the head, but can miss.
- Mastermind's head is the only boss health pool. Chunks deal the big hits; a Gamma/Buster graft can chip the head from a clear line of fire.
- The furnace rebuilds damaged arms from delivered parts and never restores head health. When both arms are broken, he can still use his eye beam. The extra slam warning remains.

## 0.69.179d
[Release and verification](https://github.com/vereling/SEVER/pull/121) · [Previous source](https://github.com/vereling/SEVER/commit/6eeb23bc513373e43489cc7da8906e4199e06660)
- The green Buster beam now respects Mastermind and arena depth. It stays visible when in front and is still blocked when it passes behind solid geometry.
- Laser damage, aim, and attack timing are unchanged.

## 0.69.178d
[Release and verification](https://github.com/vereling/SEVER/pull/120) · [Previous source](https://github.com/vereling/SEVER/commit/2c027ae2d392a046bba5e98655d016a8636cb00e)
- Fixed a range of edge-angle slams where Mastermind's visible fist could stop short of the marked impact point.
- Added one full second to the committed slam telegraph. The marks and committed pose stay fixed through the extra hold; the swing itself is unchanged.

## 0.69.177d
[Release and verification](https://github.com/vereling/SEVER/pull/119) · [Previous source](https://github.com/vereling/SEVER/commit/df76cd2ff7aa8d711e768950cdc98198493b6656)
- Mastermind's visible sole pads now plant flush with the arena grate. The stepping feet clear the lip on the way in and hold their landing through the strike.
- Attack timing, fist impacts, the seated pose, and combat music are unchanged.

## 0.69.176d
[Release and verification](https://github.com/vereling/SEVER/pull/118) · [Previous source](https://github.com/vereling/SEVER/commit/544eb5c0eec089e78569eb0668689d190e4b011b)
- Recut the combat soundtrack's Loops 2, 4, and 5. The returning beat and harmony now line up better, including before the exact wrap. Each loop keeps its previous playback length.
- Kept the full rotation, the title and original combat music, and the post-Mastermind shuffle unchanged.

## 0.69.175d
[Release and verification](https://github.com/vereling/SEVER/pull/116) · [Previous source](https://github.com/vereling/SEVER/commit/9fa9c9e56bfb654e284870b979e3e38c800debc6)
- Head jumps now check the full movement path against the actual moving neck opening on eligible headless bodies. Passing through the opening between frames can register even when neither endpoint overlaps.
- The hijack catch radius, ordinary head-ram damage, and hit feedback stay the same.

## 0.69.174d
[Release and verification](https://github.com/vereling/SEVER/pull/115) · [Previous source](https://github.com/vereling/SEVER/commit/67b561bb103bb3a8af925c46a0a4f07e61060c6f)
- Detached Roger takes a short initial hit reaction, then gets time to steer or ram. Follow-up enemy hits still deal damage but no longer chain hitstop, knockback or stun during that escape window.
- Losing the torso clears body-only knockdown and jabber locks. Incoming damage, attached-body combat and the impact freeze on Roger's own attacks are unchanged.

## 0.69.173d
[Release and verification](https://github.com/vereling/SEVER/pull/114) · [Previous source](https://github.com/vereling/SEVER/commit/fb58e24340beaaace79fad9023dfbcfab7ea43b6)
- Three clean head rams sever a fresh Epsilon's head, even with a full cooldown between hits. The hammer impact sound and hitstop are unchanged.
- The detached-head light trail lasts 135 ms instead of 75 ms. Its width and travel-aligned orientation are unchanged.
- Headed Deltas favor a cooler hammer, wait rather than restart a hot one, and dump a winding hammer before overheating. Self-generated arm wear cannot sever them while their head is attached. Incoming hits and headless Delta behavior are unchanged.

## 0.69.172d
[Release and verification](https://github.com/vereling/SEVER/pull/113) · [Previous source](https://github.com/vereling/SEVER/commit/d29b77ecc09da53f342e034589235875849dbee2)
- Headed and headless Deltas build hammer heat at Roger's rate instead of holding the spin indefinitely.
- Deltas can still dump when they have an opening. If they keep spinning, they dump before overheating, then leave a 0.65-second opening after the swing's recovery before they can wind again.

## 0.69.171d
[Release and verification](https://github.com/vereling/SEVER/pull/112) · [Previous source](https://github.com/vereling/SEVER/commit/afa7638da8873d73fd89ecdf118b6387c3a8217a)
- Mastermind's fist geometry lands at grate height on the damage frame. Slam sparks, sound, and the damage footprint share that floor contact.
- Roger visibly holds his airborne dive pose on a damaging hit, even against a grounded target, then resumes the dive. Hammer impact and short grounded hitstop remain.
- Enemies knocked off their feet use Roger's get-up animation and timing.
- Roger's detached-head trail is narrower and follows travel instead of tumbling with the head.

## 0.69.170d
[Release and verification](https://github.com/vereling/SEVER/pull/111) · [Previous source](https://github.com/vereling/SEVER/commit/13eff0228be44914ba6bb8cc1d8325672537400b)
- Armless enemies with a usable leg close into range and use Roger's kick. Headless enemies kick along their existing facing instead of tracking Roger.
- Alphas prioritize an available replacement for an empty socket before fighting or upgrading, even headless or when only Alphas remain. Headless enemies still cannot carry parts to Mastermind's furnace.
- Sprint dives use the hammer-dump impact sound and stronger impact feedback, including on a torso break. Hitting an airborne enemy gives Roger extra hitstop; grounded and enemy hitstop durations are unchanged.
- Audited the entire soundtrack rotation. Repaired the joins on Loops 2, 3, 5, 7 and the original run track without removing tracks or changing the post-Mastermind shuffle. See the release record for the exact tracks and audio verification.

## 0.69.169d
[Source](https://github.com/vereling/SEVER/commit/13eff0228be44914ba6bb8cc1d8325672537400b) · [Release and verification](https://github.com/vereling/SEVER/pull/110)
- Added Mastermind's shins, ankles, and feet. He plants his feet when he rises or reaches for a deep strike.
- Slowed active attacks from 5× to 2.5×. The laser fires continuously for four seconds and trails a moving Roger; attack gaps were retained.
- Doubled Roger's hammer and head-ram damage; enemy hammers were unchanged. Every damaging dive contact now gets hitstop, including a torso sever.
- Enemy shields only block and repel frontal hits. Attacks from behind or the side deal normal damage.

## 0.69.168d
[Source](https://github.com/vereling/SEVER/commit/503cbb9ce8809fd0e45f3dd0ae9b833df2b758f0) · [Release and verification](https://github.com/vereling/SEVER/pull/109)
- Mastermind sits at his previous neutral height, then stands and lunges nearly to the far rim. Rebuilt his head with large glowing eyes and wide R-pods.
- Fixed reveal clipping and separated attached-arm lighting from the furnace. Doubled the gap between attacks while active timing stayed at 5×.

## 0.69.167d
[Source](https://github.com/vereling/SEVER/commit/8e8cc5541ca32b66612a9abd61550aaa0ae245d2) · [Release and verification](https://github.com/vereling/SEVER/pull/108)
- Sped up Mastermind's slams, beam, and recovery to 5× with the same choreography, attack range, and total damage.

## 0.69.166d
[Source](https://github.com/vereling/SEVER/commit/439a54decf6b2770170ea051f0a11202bc755900) · [Release](https://github.com/vereling/SEVER/pull/106) · [Master promotion](https://github.com/vereling/SEVER/pull/107)
- Made Mastermind more aggressive, widened his upper chest and biceps, armored his shoulders, and lowered the surviving arm during stagger.
- Direct slams and a sustained direct beam can sever torsos. Removed the two starter shields in Boss mode. Furnace couriers move at half speed when carrying and drop cargo on decapitation.

## 0.69.165d
[Release](https://github.com/vereling/SEVER/pull/105)
- Cleaned up humanoid arm motion, halved the overhead hold, and doubled laser damage and fist health. Set the furnace stance farther from the deck while keeping Mastermind's gaze on Roger.

## 0.69.164d
[Source](https://github.com/vereling/SEVER/commit/d89bcdd613a2e2f06ebe4846b5522ede0d4c4b4d) · [Release](https://github.com/vereling/SEVER/pull/104)
- Added the shared kick fallback for enemies with a missing arm, more urgent Alpha repairs with a short variable reaction, and hammer-style hitstop and sound for Roger's head ram.

## 0.69.163d
[Source](https://github.com/vereling/SEVER/commit/10eb80592942985e985bea84362f001276d7c5db) · [Release](https://github.com/vereling/SEVER/pull/103)
- Remodeled Mastermind's torso to the reference, extended his standing melee reach, and kept the attached body behind the deck during stagger with his head angled upward.

## 0.69.162d
[Source](https://github.com/vereling/SEVER/commit/5eca6201c4fffdf26b4a05ec302dd3e5d3f04519) · [Release](https://github.com/vereling/SEVER/pull/102)
- Added nine alternate loops alongside the original. Starts pick a random track; the first new numbered wave after each Mastermind defeat picks a different one.

## 0.69.161d
[Source](https://github.com/vereling/SEVER/commit/a76e7819724c6cd0c50a998d80bc4c1381489bed) · [Release](https://github.com/vereling/SEVER/pull/101)
- Rebuilt Mastermind's silhouette and reference-driven slam, improved backward stagger and stolen-arm hit response, and added a longer tracking beam. Added slower furnace carriers while holding a part.

## 0.69.160d
[Source](https://github.com/vereling/SEVER/commit/09a7c6f081637545d0e6d7c10ab84e4585b01887) · [Release](https://github.com/vereling/SEVER/pull/100)
- Made menus match the title style, with Cross to confirm and Circle to go back. Tuned controller look and roll, and introduced the escalating randomized endless waves and recurring Mastermind gates.

## 0.69.159d
[Source](https://github.com/vereling/SEVER/commit/6c1da2e9f9b5dc26152b3ebb150413c42322daa8) · [Release record](https://github.com/vereling/SEVER/pull/99)
- Made enemy jabbers close in and follow up after connecting. Raised the hammer-spin ticking sound. The Dot build moved to the current canonical address.

## 0.69.158d
[Source](https://github.com/vereling/SEVER/commit/f3f30397aaf06456f88359dc7343ede7ff9d0b20) · [Release record](https://github.com/vereling/SEVER/pull/99)
- Expanded DualSense vibration feedback to movement, menus and combat, including a build-up while spinning the hammer.

## 0.69.157d
[Source](https://github.com/vereling/SEVER/commit/ca8ef6d0908e93bf0fcc177567584b3c40bd3671) · [Release record](https://github.com/vereling/SEVER/pull/99)
- With exactly one leg, either equip button fills the empty leg socket instead of replacing the leg Roger is standing on.

## 0.69.156d
[Source](https://github.com/vereling/SEVER/commit/a1ebec7faa0ab5c047680a119ccd109eb4bf62b8) · [Release record](https://github.com/vereling/SEVER/pull/99)
- Added DualSense WebHID input fallback when the browser grants access but supplies no native gamepad input.

## 0.69.155d
[Source](https://github.com/vereling/SEVER/commit/af1393ac8c538f89c77545db9d85a5a37f6ee586) · [Release record](https://github.com/vereling/SEVER/pull/99)
- Restored title music continuity, spread out expensive wave setup, made sprint dives spend torso health and damage enemy torsos, and moved the boss glow behind Mastermind. Added Bluetooth-first DualSense effects and the Alpha-only attack rule.
