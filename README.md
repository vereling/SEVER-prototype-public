# SEVER

A third-person robot brawler that runs in the browser. TypeScript, React, Three.js. No game engine.

It's the first prototype for *Reckless Roger the Bullet Dodger*. Game 1 is planned as a AAA third-person action-adventure.
Project: <https://recklessroger.com> · This prototype: <https://recklessroger.com/a/prototype-sever>

Build: **0.69.209d**. Newest Grok build: **0.69.154g**. Full list: [BUILD_HISTORY.md](BUILD_HISTORY.md).

## To the Grok for Builders reviewers

Most developers don't pick one AI vendor. Limits pick for them. You burn through tokens on one, switch to the next, come back tomorrow. That's how this got built.

It's built by an agent swarm that works across vendors, with a human routing the work. Grok builds carry a `g` suffix. Dot, a ChatGPT agent, carries `d`. Earlier ChatGPT builds carry `c`. The log has 416 numbered builds:

| Vendor | Suffix | Builds |
|---|---|---|
| Grok | g | 83 |
| Dot (ChatGPT agent) | d | 69 |
| ChatGPT | c | 29 |
| Other | a, b | 2 |
| Early builds, before the suffix convention | none | 233 |

The vendor hopping is a workaround. Tokens and usage limits are the bottleneck, not ideas. Access to the Grok program would cut that hopping and let far more of this run on Grok. That's why this repo is public.

## Built with Grok

- It started in Grok's App Builder workspace. The scaffolding is still here: `.grok/`, `startup.sh`, the auth wiring.
- 83 builds are Grok builds, from 0.69.34g to 0.69.154g. Examples: breakable shields and heat (0.69.109g), the mountain valley arena (0.69.115g), caste-based enemy waves (0.69.149g), stick look and d-pad menus (0.69.148g), title-screen robot spares (0.69.151g).
- I'm not claiming more than that. The other builds in the log are other vendors' work, and the early ones aren't attributed.

## What's in the code

- **Engine.** One Three.js renderer in `src/game/engine.ts` (about 11,700 lines). Arena, lighting, a render-budget governor, spatial audio, hit stop, pause and resume.
- **Boss.** The Mastermind fight: arm models, beam attacks, slaps, a feeding sequence, a detachable-chunk system and impact fragments. About 1,200 lines in `mastermind.ts`, plus the `boss*.ts` files.
- **Animation.** A rig with IK-driven walk and run, ragdoll, pose blending, get-up and roll presentation. A garage view edits poses and saves them.
- **Combat.** Limbs come off and become loot. Detached parts settle on the floor as rigid bodies. Enemies lose arms and legs and keep fighting.
- **Input.** Keyboard and mouse, gamepad, haptics, a pad menu.
- **Tests.** 168 script test files plus unit tests under `src/`. Numbers below.

## Run it

Node 22.

```bash
npm ci
npm run dev
```

It serves on <http://localhost:8080>. Sign-in is off by default (`.grok/app-env.json`), so you need no environment variables. If you want live-preview sign-in, set `GROK_PREVIEW_CLIENT_SECRET`. No secret is stored in this repo.

`npm run typecheck`, `npm test`, `npm run build`, `npm run verify`.

## Status and known gaps

- This is a snapshot of a private working repo at build 0.69.209d. The private git history isn't published. [BUILD_HISTORY.md](BUILD_HISTORY.md) is the record.
- Binary assets are not in this repo: all audio, and the logo and glyph images. It runs without them. Expect silence and missing title art.
- Tests: 798 tests, 767 pass, 31 fail. Ten of the failures need files that aren't in the repo (audio, images, a tooling folder). The other 21 are gameplay probes that fail on the source as it stands. Most trace to the helper list in `scripts/game-test-support.mjs` lagging the engine (for example, it doesn't pull in `armRecovering`). I haven't fixed them. `npm run typecheck` passes.
- 0.69.210d is scoped in the private repo but has no code yet.

## License

All rights reserved. The source is here to read. No license to copy, modify or reuse it, and none to *Reckless Roger the Bullet Dodger*, its characters, story or art. See [LICENSE](LICENSE).
