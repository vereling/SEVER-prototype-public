# Mastermind .96c: reference construction and performance instructions

## .98c owner revision — current hand and transition contract

Closed fists now supersede every flat/open-palm instruction below. Keep the measured video timing and body mechanics. Proximal digits curl-1.25rad about localX, tips-1.45rad; orientation is independent of closure. Roll the closed knuckle support toward the floor late in the downstroke. Its measured+Z extent=.94766546, so wrist targetY=3.081 at scale3.2 leaves about.0485 clearance. No late finger extension. Use the knuckle-bar grip(0,-7.02,.35) for both player hands and the weapon; the old finger handle is historical.

On damage, chest peaks at.13s, neck at.21s and free arm at.27s; let their restrained counter-settles finish by1.45s. Chest yaw turns away from contact by up to.34rad, with-.18rad recoil pitch and opposite.13rad roll. Neck adds.58rad yaw/.28rad roll/.16rad pitch with its delayed envelope. These channels are simulation-timed and only triggered by accepted stolen-arm damage. Preserve the platform guard after torso motion.

Capture the interrupted body, surviving hand's world position/attitude and actual elbow pole on sever. Lift that wrist on a continuous arc into the brace, including after a double strike; keep a stable stage-space destination for its attitude. Direct joint blending was rejected because it dragged a curled corner through the floor; a changing wrist destination could also switch quaternion routes. During reclaim preserve the whole captured quaternion: do not rebuild rotation from the long axis and lose roll. Lift from42% of reclaim, overlap rotation from48%, then return toward the socket after70%; release the good arm smoothly over the final22%. Consume gaze blends with the body bow instead of switching targets instantly. Finish reveal asymmetry before combat pose ownership. Contact holds remain intentional; only accidental pose resets are removed.

The camera fits oriented geometry to its frustum instead of an inflated sphere/world-axis cubes. Keep one envelope for the full swing, so it does not pulse on each blow. Maintain the player and weapon in frame and restore saved camera/fog afterward. Tests and neutral/gameplay captures are evidence of implementation, not owner approval.

## Authority and evidence

Owner approved complete arm remodeling and a reference-video slap; subsequent clarification explicitly requires the video's timing. Supersedes the .90c muscle shells, .92c doubled girth and .94c shortened attack. Keep matte black, whole-arm DOF, arena clearance, damage, giant-bat handling and the restored original sounds. No other enemy/model redesign.

Local video: grok-video-0e189ac3-55cb-440d-9e0d-3d8a55ac6935.mp4, 960 square, 15.041667 seconds. Studied quarter-second frames plus individual frames around contact. Images are reference observations, not recovered mocap: no skeleton data is supplied. Build an authored performance; do not claim imported historical motion capture. Analysis frames are in ../outputs/v06996c/{reference,impact-reference}/.

## Shape instructions

Read the nine photos as manufactured armor over an articulated skeleton. Shoulder: compact chamfered pauldron over a visible rotational socket. Upper arm: flat long rectangular panel, tapered corners, recessed inset face; no deltoid/biceps bulges. Elbow: exposed transverse axle in a fork with visible clearance, not a second armor capsule. Forearm: thin open proximal strut and a lower rectangular gauntlet, angular wrist cuff. Hand: broad chamfered palm, four separate two-joint digits and an opposed thumb. Flat principal faces, restrained bevels, mechanically legible gaps. Both arms mirror their thumb/fork placement, not their animation axes.

Keep bone lengths 3.5/3 model units, wrist at -6.5. Keep the palm contact face at local +Z=.735 and the finger handle near (0,-7.55,.35), so damage placement and the baseball-bat grip describe the mesh. Armor is roughly 1.1 units wide, the shoulder at most1.35; do not keep the old doubled soft silhouette. Merge static plates within each articulated link/material at boot. No per-frame geometry or additional lights.

## Coordinate contract

All authoring is in the boss stage: +Y up, +Z towards the arena, +X stage right. Arm bones run local -Y. For a hanging bone, negative X rotation moves the hand forward (+Z); positive X sends it back. Positive Z moves a -Y arm toward +X; mirror abduction once using side=-1/+1. Torso +X bends forward because the chest extends +Y; torso -X arches back. Torso +Y yaw turns its forward vector toward +X. Torso +Z leans its upper end toward -X. Do not copy arm Euler signs onto the spine.

Use a full shoulder/elbow hinge frame, not direction-only rotations. The elbow pole stays outside/back of the shoulder-to-hand ray, with a continuous projected direction. Wrist is a separate orientation: fingers local -Y, palm +Z. Raised pose has fingers up; final pose has palm -worldY and fingers towards the arena. Turn through an explicit intermediate wrist frame; never use an ambiguous 180-degree shortest-path flip. Restore neutral transforms before each evaluation; there is one final writer per joint.

## Timing sheet (seconds from attack start, matching the video)

| Time | Reference performance | Required body action |
| --- | --- | --- |
| 0-.75 | Stable stance, begins gathering | Head finds target; knees soften and waist shifts away from striking shoulder; hand barely moves at first. |
| .75-1.65 | Elbow leads outward | Shoulder elevates/abducts, elbow travels wide; wrist hangs below it. Chest starts a modest turn and back arch. |
| 1.65-3.20 | Forearm unfolds upright | Upper arm approaches horizontal; elbow stays folded about60-90 degrees; wrist rises later than elbow. Shoulder blade rises; free hand counterbalances. |
| 3.20-5.30 | Raised load settles | Maintain the bent silhouette, slight unequal shoulder/waist settling. Fingers remain softly curled. No freeze and no constant-speed mechanical arc. |
| 5.30-7.75 | Threatening moving hold | Small authored drift rather than repeated sine motion. Chest and head remain engaged; arm retains load. The wind phase can aim until commitment. |
| 7.75-8.125 | Commit and transfer weight | Target locks. Hips/waist start forward, chest uncoils; raised wrist still lags. Hand never locks in place with the marker. |
| 8.125-8.708333 | Accelerating downstroke | Shoulder leads, elbow opens, hand follows a forward/down arc. Palm turns down late, before contact. Hand/torso spacing increases into the hit; do not ease to rest before impact. |
| 8.708333-9.20 | Contact and absorption | Palm reaches the exact floor plane and stays there; chest, head and free arm finish later. Small controlled compression/settle; no hand skating or rebound through floor. Existing impact event occurs here. |
| 9.20-15.041667 | Planted aftermath | Support weight through the straight arm, keep torso pitched and head watching. Vulnerable arm stays reachable for the entire reference hold. |
| after15.041667 | Authored game recovery (not shown in source) | Peel fingers/wrist, lift clear, fold elbow and pull shoulder back with chest following. 2.8s continuous return, no waypoint braking. |

The single attack clock is wind7.75 + lock.375 + slam7/12 =209/24 seconds to contact; exposed19/3 seconds brings it to361/24 seconds, the video's length. Double slaps share contact time but should not duplicate identical pre-contact shoulder/finger poses. Game hitstop may extend wall-clock playback on an actual hit; pose and damage still share simulation time.

## Performance channels

- Root/hips: slight early compression then lift under the load; transfer toward the committed mark late. Preserve the existing outside-rim reach solution and body-clearance guard. Never translate the whole boss straight through the deck to reproduce a camera-space pose.
- Chest: about18 degrees back arch and21 degrees yaw under load; about33 degrees forward at impact, with a small side tilt. The change of direction begins before the wrist. Root support rises3.4 world units for the deeper hinge; solve reach at that same height so the head stays above the deck without forcing the hands away from their marks. Human biomechanics adapted to an outside-pit giant, not a new torso model.
- Shoulder: clavicle elevation and small retraction during lift, protraction during release. Keep shoulder attachment visually covered by the socket/pauldron. Upper arm rises wide rather than circling through the torso.
- Elbow: unfolds from a gathered short reach to an upright forearm; no backward bend. On the downstroke open progressively to the nearly straight landing, maintaining the hinge plane.
- Wrist/fingers: late release, explicit palm roll, staggered finger extension. Use photographic joint shapes; preserve a flat slap even though the generated video curls its fingers at impact.
- Head: oppose some torso rotation to keep intent on target; slight delayed nod after impact. Do not have the gaze drag the entire torso or reset on phase boundaries.
- Free arm: low, restrained counterbalance; follow-through arrives after the chest. No symmetric waving. During double slap, keep small side-specific preparation offsets but simultaneous contact.
- Recovery: stationary support first, then peel, elbow fold and settling shoulder. Do not interpolate all channels with the same easing curve or stop at every key.

## Review passes and acceptance evidence

1. Neutral-lit arm closeups, front/side/three-quarter against photos: silhouette, planar panels, exposed elbow, gauntlet break, digits/thumb, no organic bulges. Also inspect actual matte/DOF gameplay; diagnostic lighting is not shipped.
2. Reference-time pose sequence at .75,1.65,3.2,5.3,7.75,8.125,8.4,8.7083,9.2,15.0417. Compare whole body, not just wrist coordinates. Then watch/capture at normal speed, default and raised camera.
3. Verify exact contact timing/event once, continuity and angular speed at every phase join, no pole/wrist flips, no target-following after lock. Test left/right/double and rotated arena headings.
4. Test real mesh triangles against floor, body/head outside platform, fixed palm contact, detached drop/pickup/bat framing and actual weapon damage/reclaim. Keep old tests unless an explicitly superseded aesthetic/timing assumption is documented.
5. Build/typecheck and portable CI. Report implementer visual evidence separately from owner acceptance. Do not call the result accurate solely because numbers pass.

## Primary guidance consulted

- [Animation Mentor: body mechanics breakdown](https://www.animationmentor.com/blog/animation-tips-tricks-what-makes-or-breaks-a-good-body-mechanics-shot/): analyze force, balance and anticipatory weight shifts before polishing limbs.
- [AnimSchool animation curriculum](https://animschool.edu/ClassesOffered): silhouette, weight, asymmetry, overlap, timing variation and moving holds; block characters clarify biped mechanics.
- [Masanobu Tanaka, CEDEC2021: giant-character animation from Colossus/Trico](https://cedec.cesa.or.jp/2021/session/detail/s60618f166c1be.html): primary session establishes the giant-character animation topic and creator experience; the public abstract is not evidence for unpublished numeric rules. Our timings come from the owner's video, not invented studio data.
