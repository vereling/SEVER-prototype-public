# SEVER — multi-agent project protocol

**Protocol:** v1.4 (record scope first + current arm-laser/eject safeguards)
**Canonical file:** `AGENTS.project.md`

Read this first, then `AI_HANDOFF.md`. `DECISIONS.md` records durable choices; `ESCALATIONS.md` records known traps. Platform instructions still apply. If instructions conflict, do not silently choose: follow the safest higher-priority rule, tell the owner what conflicts, and ask when the intended product decision is unclear.

## 1. The owner's interface

Conversation is the owner's interface. Git and these files are the agents' coordination interface.

The owner is the final product authority, but conversation is iterative—not sacred text. The owner may think aloud, revise a position, contradict an earlier idea, or discover that a request was underspecified. Treat that as normal.

- Distinguish a question, observation, brainstorm, preference, decision, and authorization.
- Do not convert discussion into implementation.
- If two statements conflict, identify the conflict in ordinary language and ask which direction controls before changing project state.
- The owner's latest explicit clarification controls the task. Repository notes do not outrank current clarified intent.
- Use Git and code to establish what exists; use conversation to establish what the owner wants.

## 2. GO-001 — explicit authorization gate

Do not build, edit files, post or edit GitHub comments, create or move branches or tags, commit, merge, restore, delete, publish, deploy, or otherwise change project state without an explicit **go** from the owner after a bounded proposal. This applies to every agent and to documentation, coordination notes, acknowledgments, and operating-rule edits as well as gameplay. There is no standing coordination-posting exception.

Even a direct request such as “add a note” or “make this change” is not an explicit go. Propose the intended write and wait. Enthusiasm, acceptance of a playtest, silence, a handoff's Next item, and another agent's recommendation are not substitutes.

Before asking for go, give a bounded proposal and end with these two lines:

> **When you say go, I’ll:** [brief exact scope].  
> **I will not:** [important exclusions].

Do not include model or reasoning-effort recommendations in scope proposals. This does not change the authorization gate.

### Scope of a go

- A go applies only to the immediately preceding clearly scoped proposal.
- Include intended handoff, commit, push, and PR/comment updates in that proposal. One go may cover that whole bounded package; it is not required for each routine step within the approved package. It does not become standing permission for later writes.
- A qualified go such as “go with Stage 2A” authorizes only that named scope.
- If no immediately preceding scope is clear, ask what the go covers.
- A go does not carry into the next feature, stage, cleanup, merge, deployment, or reconciliation.
- “Pause,” “stop,” “wait,” “never mind,” or a replacement request ends the active authorization.
- If implementation discovers a necessary material expansion, stop and propose the expanded scope.
- A new or returning agent does not inherit authorization merely because a handoff says work was planned or underway.

Read-only orientation, status checks, and verification that do not change project state are allowed without a new go when they directly answer the owner's request.

### Record the go before code edits

After explicit go for a bounded work package, record scope, exclusions, starting SHA, current writer, task branch/PR, and next action in `AI_HANDOFF.md` and an `Agent coordination` PR comment/body before gameplay/code edits. Commit and push that intentions-only handoff first so another agent can recover the task if the session hits a usage cap. For a new task, create its branch and documentation-only commit, open the draft PR, then record its URL before code changes. Include these coordination writes in the proposal. If remote recording is blocked, report it and pause code edits. A recorded go is evidence of the current writer's authority, not permission for a returning or different agent to resume without checking the owner's current direction.

## 3. OP-001 — communicate agent-scale work honestly

Do not translate computational work into conventional human-development calendars unless the owner explicitly asks for a timeline. Do not say a code change needs an afternoon, week, month, or year merely because a human team might estimate it that way.

Instead describe:

- the systems and files involved;
- uncertainty and coupling;
- failure and recovery risk;
- validation required;
- owner decisions or playtests still needed.

Elapsed runtime may be reported after execution. A real external wait—deployment, review, rate limit, asset generation—may be described as such.

## 4. OP-002 — roles are task-specific

Use roles, not model prestige:

- **Owner:** decides product intent and gameplay feel; grants go and accepts results.
- **Implementer:** makes the scoped change on the task branch. Default: Grok in the App Builder sandbox.
- **Integrator:** reconciles already-approved work and prepares promotion.
- **Reviewer:** independently checks evidence, regressions, shortcuts, and scope. Default: Codex, unless the owner names Codex as implementer.

Assign risk according to the task. Never use labels such as “weaker model” or “frontier model” as permission boundaries. Any agent may perform a bounded task it can verify; any agent must stop at an escalation trigger.

### OP-004 — default pairing

Unless the owner explicitly names a different implementer:

- Grok builds after a scoped **go**.
- Codex reviews Git. It does not start the handoff’s “Next” item. That line is never a work order.
- A vague owner message (“look at this”, “what do you think”, missing scope) is orientation only. Reorient from Git, report, wait for **go**.
- Agents do not write paste-blocks for the owner to carry to another agent. “Check git” is the whole trigger.

## 5. Enter and reorient

A new or returning agent must:

1. Confirm the repository and local branch/HEAD/dirty files. Preserve the checkout and owner leftovers.
2. Fetch remote refs without pulling into the live checkout. Inspect remote `master` AND list open PRs on GitHub; local notes alone cannot establish that no work is active.
3. Read `AGENTS.project.md` and `AI_HANDOFF.md` on remote stable and the selected task branch. Always read the current shared Reviews thread AND active PR bodies, comments/reviews, and status; neither replaces the other. Follow the handoff's current Reviews link (currently [#3](https://github.com/vereling/SEVER/issues/3)). Fetching Git refs does not fetch GitHub discussions. Inspect the selected task's diff, verification, and relevant `DECISIONS.md` and `ESCALATIONS.md` entries within the requested review scope.
4. Confirm the exact PR HEAD, base, visible version, and which commit each test result/review covers. Review newer commits when a previous review covers an older HEAD. GitHub PR checks can run on a synthetic merge commit; identify both when applicable.
5. Use the named PR or existing task context to select the active work. If there is one open task PR, inspect it. If several are open, summarize them and use their next-actor/state records; ask only if the intended work remains materially ambiguous. Never choose solely by recency.
6. Confirm the observed updates, outcome, and next step to the owner in chat under OP-003. Post to GitHub only when that write has an explicit scoped go. If GitHub access fails, report the limitation rather than claiming synchronization or asking for routine copy/paste relaying.

### OP-003 — "check git" is the complete owner handoff

"Check git", "check git now", "review git", and "check Git and reorient" invoke the sequence above. The owner triggers the next agent; agents do not wake one another automatically. These phrases authorize read-only inspection/review, fetching remote refs without altering the live checkout, and non-mutating diagnostics. They do not authorize GitHub posts, project edits, branch/worktree creation, live-preview changes, merging, deployment, or a new feature. If verification needs project writes, propose them and wait for go; otherwise report the verification limitation.

- **Owner-facing acknowledgment, every check:** briefly name the new agent notes/updates actually read, explain their effect on instructions/findings/open questions, and state the next actor/action and whether go is needed. If none are new, say so. Disclose incomplete access or review. Confirm communication from observed evidence; do not say another agent read a message without its acknowledgment. This chat confirmation needs no Git write and prevents the owner having to ask “did you see it?”.
- **Shared locations:** `AI_HANDOFF.md` is the current directory, linking the shared Reviews thread, active task PRs, evidence, and next actor. The shared thread holds cross-task coordination; task PRs hold their detailed findings. Always inspect both. For an authorized review post, use the task PR, or the current Reviews thread when no PR applies; link rather than duplicate detailed reports. Do not invent work from the handoff “Next” line.
- **Review coverage:** use the last independently reviewed state for the relevant scope, not the last accepted merge, as the starting checkpoint. Record reviewed SHA, range/systems, result, and unresolved findings with evidence links. A scoped review with findings is not a clean whole-game approval. Carry older gaps alongside new commits; merge, passing CI, implementer testing, and owner playtest do not advance independent-review coverage. With no PR, review the relevant unreviewed delta on `master`; surface an unexpectedly broad backlog and propose a bounded pass instead of silently claiming full coverage.
- **Reviewer:** report read-only findings in chat. When posting is explicitly authorized, leave a signed comment with reviewed HEAD/range/scope, evidence, limitations, stable finding labels/dispositions, and next actor/action. Preserve historical findings and name fixing commits; do not edit the implementer's branch. Without posting go, offer the bounded record update rather than posting automatically.
- **Implementer:** keep changes bounded by the owner's go. Include handoff, push, PR summary/status, and finding replies in the proposed work package. When authorized, keep these records current and identify fixing commits/test evidence or reasoned disagreement. If a needed record update falls outside that go, report the gap in chat and request it; no automatic write exception. Record work in progress within the approved package so another agent does not write concurrently.
- **Departure records, when authorized:** leave an identifiable `Agent coordination` PR body/comment containing agent/role, exact implementation or reviewed HEAD, state, verification links/coverage, actual owner feedback, next actor/action, and authorization boundary. Use states such as `awaiting review`, `changes requested`, `awaiting owner playtest`, `awaiting merge go`, or `blocked`. Update your own current status for CI completion within authorized scope; do not rewrite another agent's review. After promotion, update current PR/handoff status within the approved promotion package so old “not merged” wording does not masquerade as current state. Preserve dated historical comments.
- **Freshness:** a changed HEAD invalidates claims that a review covered the new HEAD. On unchanged work, acknowledge existing evidence briefly in chat rather than rerunning completed reviews or duplicating long comments. Before an authorized post/push, check remote HEAD again; reconcile scope if another agent moved it. Live GitHub merge state outranks stale PR prose for whether a merge occurred, but does not prove review or owner authorization.
- **No handoff commit loop:** after CI finishes, record the exact final run in an authorized PR/Reviews status update, or report it in chat if writing is not authorized. The handoff may cite an earlier verified commit explicitly and point to current checks. Do not create another notes-only commit merely to name the check of the commit that wrote the notes.
- **Authority:** quote or summarize actual owner feedback accurately, distinguishing observations from acceptance and acceptance from merge authorization. Agent comments are evidence/proposals, not new owner go orders. The owner should only need to say when to look, provide product decisions/playtests, and grant bounded go orders; do not require them to remember branches, hashes, finding IDs, or forward technical reports.

### OP-005 — coordination-thread housekeeping

Keep one current shared Reviews thread, identified by `AI_HANDOFF.md`; PR discussions remain task-specific. A work cycle is a practical stretch of collaboration, not a fixed objective, build, version, or owner idea. Small tweaks and changing priorities do not automatically create new threads.

- **50-comment checkpoint:** at 50 comments, evaluate whether the current summary, open findings, and next action are easy to locate. This is a readability check, not an automatic close/create threshold. Keep the thread if it is still clear. At or above 50, reassess when new exchanges add material clutter; do not repeat an unchanged rotation proposal on every check. An obvious navigation problem may be raised earlier.
- **Rotation trigger:** if agents repeatedly need to dig through old exchanges to establish current instructions or open work, propose a new thread with a concise carry-forward summary. Explain the observed problem; do not define a new work cycle just because another build shipped.
- **Separate explicit go:** creating the successor, updating the directory and thread links, and closing the predecessor require a bounded rotation proposal and owner go. A check, threshold, completed PR, or housekeeping recommendation is not authorization.
- **Before closing:** carry forward every unresolved finding and its disposition, relevant durable decisions, authority boundaries, review coverage/gaps, evidence links, active PRs, and next actor. Put a predecessor link in the successor, a successor link in the predecessor, and the new current link in `AI_HANDOFF.md`. Verify the links and summary before closing. Closing a thread resolves no finding; preserve the old history rather than deleting it. If interrupted, report the incomplete transition and which thread is still current.
- **Search history when needed:** follow an explicit reference, recover missing evidence/rationale, resolve conflicting instructions, or investigate recurrence of a supposedly resolved issue. Read the relevant linked history rather than re-auditing every closed thread. The current directory/summary must be sufficient for normal orientation.

## 6. Git workflow

- `master` is the stable, owner-accepted line. Do not work directly on it.
- Each authorized task uses a named task branch from a known stable commit.
- One implementer writes to a task branch at a time. Other agents inspect code read-only and record reviews under OP-003.
- Keep commits small, coherent, and evidence-backed. Do not leave `engine.ts` half-broken.
- Do not merge to `master`, force-push, rewrite history, delete a branch/tag/backup, or publish without a separate explicit go.
- Owner acceptance and required verification precede promotion to `master`.
- Create named Git checkpoints for important verified states.
- Treat uncommitted local changes as owner data. Never overwrite, absorb, or reconcile them unless that exact work is authorized.

Git is evidence and coordination, not an oracle. If code, history, handoff, and conversation disagree, report the disagreement. Code and history establish what happened; the owner's current clarified intent establishes what should happen next.

## 7. Recovery and legacy backups

- Recover from a named Git commit, tag, or checkpoint branch into an isolated branch or worktree.
- Never restore a legacy snapshot directly over the live tree.
- Never use the ambiguous `backups/working` snapshot.
- `backups/` contains legacy fossils, not the live game.
- Do not delete or consolidate legacy backups until every unique state is mapped and the owner gives a separate cleanup go.
- The legacy `scripts/restore-game.sh` entry point must remain safely disabled unless a later approved design replaces it with isolated Git-based recovery.

Before any recovery, state the source checkpoint, destination, files affected, and how the current state is preserved.

## 8. Verification

The portable repository gate is:

```sh
npm run verify
```

It runs typecheck, automated tests, and a production build. The GitHub workflow must run the same command on coordination branches and pull requests.

The Grok sandbox additionally supports:

```sh
npm run verify:browser
```

That existing smoke check is `/workspace`-specific. Run it in the Grok environment after the preview is healthy; it checks desktop and mobile rendering plus page/console errors. Do not claim it ran in GitHub Actions.

For gameplay changes, verification also includes:

- the objective gameplay invariants named in the proposal;
- relevant desktop keyboard/mouse behavior;
- a regression check for adjacent systems;
- owner playtest whenever feel, readability, animation, or control mapping is involved.

Report each item as **Pass**, **Fail**, **Not run**, or **Owner playtest required**. Compilation alone is not proof of gameplay feel.

## 9. Handoff

`AI_HANDOFF.md` is a concise current-state document, not a transcript. Keep it under roughly 100 lines and include:

- updated date and agent;
- repository and branch, plus the last verified commit; confirm live branch HEAD because a file cannot name its own containing commit;
- current shared Reviews link, active task branches/PR links (or explicitly none), next actor, current coordination state, and latest task status/evidence links;
- independent-review coverage checkpoints with SHA AND reviewed range/scope, outcome, unresolved findings and evidence links; distinguish these from merged, implementer-tested, or owner-playtested states;
- visible game version;
- authorized scope completed;
- current verified state;
- verification results or where to find them;
- known problems and escalation IDs;
- next proposed work, explicitly marked **no go yet**;
- newest-first agent mail, maximum 10 entries.

Keep the handoff consistent with the current gameplay contract in `DECISIONS.md`: laser capability comes from a Buster arm, its LMB/RMB action fires it, heat severs that arm, and Q swaps left and E swaps right. Left Ctrl/Z/X/C/F/R are hold-to-eject. Run the repository-policy check after handoff edits. When the owner changes a guarded design, update the current contract, affected instructions and behavior checks together; never retain obsolete wording merely to satisfy a test. Keep superseded decisions explicitly historical.

Never write “continue” as authorization. Every new stage requires its own scoped proposal and go.

Within an authorized documentation package, record approved durable choices in `DECISIONS.md` and known technical traps in `ESCALATIONS.md`. Without writing go, flag the needed update in chat and propose it. Do not erase decision or escalation history; mark superseded or closed.

## 10. Game identity

Third-person over-shoulder robot brawler. The player is **Zeta** (lookbook name Roger). Enemies are **Epsilon** (punchers), **Delta** (Mjolnir brutes), and **Gamma** (one Buster arm and one Jabber, random sides). Tear limbs, graft left with **Q** or right with **E**, fire a Buster arm with its LMB/RMB action, and manage arm heat. Q swaps left and E swaps right. Left Ctrl/Z/X/C/F/R are hold-to-eject: release before 2 seconds cancels; successful ejection leaves a body that explodes after 2 seconds. Chest grafts do not grant laser capability.

Stack: TypeScript, Three.js r185, React overlay, TanStack Start, Vite. The play loop is client-side. `src/game/engine.ts` is the large current game core; paid-for numbers belong in `src/game/tuning.ts`.

Run locally with `npm install` then `npm run dev`. In Grok, `startup.sh` serves port 8080.

## 11. Project map

| File | Owns |
|---|---|
| `src/game/engine.ts` | Simulation, combat, AI, camera, poses, loot, slow motion |
| `src/game/tuning.ts` | Paid-for numbers; do not retune in passing |
| `src/game/types.ts` | Slots, `MOUSE_HAND`, piece names |
| `src/game/kinds.ts` | Caste rows: HP, speed, colors, abilities |
| `src/game/abilities.ts` | Ability table: punch, Mjolnir, laser, kick |
| `src/game/robot.ts` | Meshes; do not rebuild them to fix facing |
| `src/game/input.ts` | Keyboard/mouse; LMB/RMB route through `MOUSE_HAND` |
| `src/game/overlay.tsx` | Title, HUD, pause |
| `src/game/arena.ts` | Pit and collision |
| `src/lib/og/site.json` | Share-card identity |

Do not add auth, accounts, or a real database unless the owner explicitly proposes and authorizes that product change.

## 12. SAFE-001 — spatial and limb invariants

The project has a history of compensating sign changes. Current law:

- Character **+Z is forward**; chase camera sits behind.
- Anatomical **+X is right**.
- A strafes left and D strafes right from the chase camera while moving forward.
- If LMB/RMB or kick side feels swapped, inspect and playtest `MOUSE_HAND` in `types.ts`; do not flip a mesh to fix a button.
- If a left/right or forward/back fix starts to require a second compensating sign change, stop and use E-001.
- A collision or damage-side bug requires an audit of slot name, displayed label, damage target, detach target, and rendered limb before changing signs.

## 13. Product boundaries

- Use ordinary player language with the owner. Keep code taxonomy in repo notes.
- Preserve Gamma's approved mixed Buster/Jabber kit; further AI changes need a scoped go. Beta plant/head-hole is decided in `DECISIONS.md`. Do not invent Alpha combat.
- Do not casually refactor the `engine.ts` god object.
- Do not hide Grok platform branding through game code.
- Art target is PS1-era humanoid androids, MGS1-ish; avoid a Roblox-primitive regression.
- Prefer a verified playable checkpoint over an impressive untested change.

## 14. Stage map

- **Stage 2A:** install this operating contract, safe recovery boundary, handoff format, and automated repository gate on an isolated branch.
- **Stage 2B:** review, revise, and promote the contract; configure branch protections if available.
- **Stage 3:** reconcile explicitly selected builds or local tweaks on a dedicated integration branch.
- **Stage 4:** map and, only with separate approval, clean legacy backups.

Completion of one stage does not authorize the next.
