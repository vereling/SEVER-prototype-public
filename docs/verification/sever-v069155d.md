# SEVER 0.69.155d

Base: `d1413b453b59a984d050f01ebb7a6677fccd48ef` (0.69.151g). This is a draft and does not change the shared play, public, or Xsolla build.

## Changes

- Title music preloads at page entry and starts on the earliest browser-permitted playback. A new profile usually needs a click, tap, or key. One source plays over loading and the title, including the existing seamless 25–97 second loop. It does not restart when loading completes.
- The engine prepares up to one upcoming wave's rig per visible frame in the existing inter-wave break, off-scene, and activates that wave as before. Cancellation disposes of hidden resources, and a slow or interrupted break falls back without dropping opponents.
- Each landed sprint dive spends 40% of the player's max torso health. Three from full sever the torso through the normal body-loss mechanic. Each contacted enemy takes a heavy, swept torso hit once. Normal rolls are unchanged. Sandbox invincibility still takes precedence.
- Mastermind's red backdrop keeps its position and appearance but is depth-tested behind opaque geometry and drawn before other transparent visual effects.
- Chrome/Edge: pair a DualSense over Bluetooth and turn on **Connect DualSense adaptive triggers** from **Inputs**. Defaults place the two arm actions on L2/R2; a Hammer has light resistance in press and more in windup, then clears on release/strike, cancel, pause, loss of focus, or loss of the part. Put the trigger back to rest after reconnect. Regular controls don't need device access. PlayStation prompts and optional event rumble are independent of the enhanced trigger connection.

- With only living Alphas left in normal gameplay, they stop prioritizing loot and attack the player. Mixed waves, title attract mode and standalone Boss behavior are unchanged.

## Verification

- Three Alpha-specific tests passed: lone and grouped Alphas, a surviving mixed roster and the last non-Alpha falling, and title/standalone Boss exclusions.
- Combined build and TypeScript check passed. Script tests: 625/630. Typed game and application tests: 394/396. Both suites reproduced precisely the same failing assertions on untouched 151g.
- The combined production build also passed separate Chromium checks: the cold-start title source played across the loader/title transition after a trusted click; the Inputs screen showed PlayStation controls and a mocked WebHID device connected/cleared; production dive logic left the player torso at 60%, 20%, then 0% while preserving its head, and a contacted enemy lost 62% torso health. Mastermind's backdrop depth and ordering configuration was verified, not playtested at all attack angles.

- Isolated Chromium title checks covered cold profile with a trusted click, a simulated autoplay-allowed profile, and a trusted click before hydration. One source started while loading was held and continued into the title. These checks instrumented Web Audio; they did not listen to speakers.
- In a rendered SwiftShader Chromium comparison of wave 10, the timed first boundary CPU chunk went from 4.2 to 1.1–1.9 ms, and repeated median from 3.6 to 0.65–3.1 ms (eight repeats per run). All five opponents appeared in every transition. An isolated Three.js rig benchmark also reduced the cold boundary by spreading construction into the break. These figures are boundary CPU timings, not FPS or a claim about other hitches.
- Next physical QA: use a real DualSense on Windows Chrome or Edge, paired over Bluetooth with no cable, and check a Hammer on each arm, ordinary input with the chooser declined, fresh reconnect at neutral, release, pause, and window focus changes. Check distinct rumble strength on live hardware. Verify perceived frame pacing on the intended machine, and eyeball Mastermind's swipe at the camera angles that previously clipped. No physical controller was available to this run.

Protocol references: [Chrome WebHID](https://developer.chrome.com/docs/capabilities/web-apis/hid), [nondebug DualSense Explorer](https://github.com/nondebug/dualsense/blob/main/dualsense-explorer.html), [Linux hid-playstation](https://github.com/torvalds/linux/blob/master/drivers/hid/hid-playstation.c), [Chrome autoplay policy](https://developer.chrome.com/blog/autoplay/).
