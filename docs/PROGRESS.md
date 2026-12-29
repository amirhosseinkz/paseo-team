# Team Kit progress

**6 of 10 milestones locally verified · 60%**
`[██████░░░░]`

Each cell represents one verified milestone. The count tracks tested batches on main. Production readiness and release approval require separate evidence.

The [internal freeze plan](INTERNAL-PLAN.md) and [current checkpoint](CHECKPOINT.md) track local operating limits separately.

## Batch briefs

| Milestone | Work and user benefit | Evidence required to count it | Next step |
| --- | --- | --- | --- |
| M1 · Verified | Choose a project, filter live activity and switch offices without losing drafts. | [067a0bb](https://github.com/amirhosseinkz/paseo-team/commit/067a0bb9a70e90c1673b49c14f18544b40a047eb) · Picker, sibling switching, host boundaries and office checks passed. | Keep these checks in every batch. |
| M2 · Verified | Explore related tasks and review a handoff before posting it. | [0eef59a](https://github.com/amirhosseinkz/paseo-team/commit/0eef59a8f95ac4b3f05165eab9b925ba8e317809) · Map, stale draft, blocked write and lost reply checks passed. | Retain the lost-reply and stale-draft checks. |
| M3 · Verified attention inbox | Find issues across projects and open the exact affected thread. | Groups by project id, keeps shared names apart, filters the rows without changing totals, and opens the original thread with no writes or starts. Browser harness passed at 320, 390, 1024, and 1180. | Keep stale, offline and reconnect checks in every batch. |
| M4 · Onboarding and accessibility | Guide a first-time user through setup and make controls usable across screen sizes. | Complete setup by keyboard and verify focus, labels, contrast and narrow layouts. | Welcome, focus, keyboard and live reduced-motion checks passed. Unlinked through preview passed with zero writes or starts. Automated axe checks passed for chooser, dashboard, preview, confirmed plan and evidence panel. Verify native screen readers and manual contrast. |
| M5 · Locally verified · Ownership and checkout isolation | Prevent two writers from editing the same checkout. | Concurrent claims and shared-path tests block the second writer. Independent checkouts remain usable. | Host reservations and preview checks passed with two plugin instances, aliases and independent worktrees. Scoped owner display and interrupted claim checks passed. Verify native recovery. |
| M6 · Locally verified · Planning and team practices | Turn a goal into reviewable assignments with owners and dependencies. | A sample plan identifies blocked work, review responsibility and explicit start decisions. | Session-local editor and dependency validation implemented. Linked steps and editable practices flow into manual preview. Verify live host behavior before release. |
| M7 · Locally verified · Capacity and recovery | Resume safely when a writer stalls or reaches a limit. | Missing usage is shown as unknown. A recovery drill preserves the checkpoint and holds uncertain delivery. | Host capacity, quota, expiration and reconnect checks added. Synthetic transfer checks cover closed, open, missing and resumed writers, background work and lost replies. Live recovery remains open. |
| M8 · Evidence and shipping | Review exactly what changed before approving a release. | Link checks to a revision, reject stale approval and rehearse rollback. | Local review checks linked identities and committed revision. Rehearsed isolated source upgrade and rollback. Decision workflow tested with fixtures. Real sign-off and release approval remain open. |
| M9 · Live reliability and privacy | Keep project boundaries and private data intact during failures. | Approved live checks cover disconnects, denied access, duplicate replies and redacted output. | Two live Paseo assignments passed read-only session and checkout matching. A supervised two-step run dispatched both workers once. A standalone client reconnected with links intact. Missing background inventory blocked final release. Multi-project recovery and interrupted dispatch remain open. |
| M10 · Release and maintenance | Keep upgrades reversible and support ownership clear. | Record release approval, clean install, upgrade and rollback results, and a maintenance owner. | The isolated 1db5527 → 8a8b8a9 → 1db5527 run passed 56, 61 and 56 tests. All 28 package files matched. Check the [release checklist](RELEASE.md) on a supported host. |

## Local batches

| Revisions | Verified behavior |
| --- | --- |
| `6ef2381`, `2df0c1a`, `32e7885` | Read-only inbox, keyboard onboarding, live reduced motion and automated browser accessibility checks |
| `81bc813`, `c3d62c5` | Checkout ownership, held deliveries and scoped owner details |
| `75150cf`, `1ccf78b` | Plan review, dependency validation, manual assignment preview and host revalidation |
| `136f632`, `dcdb108` | Expiring host quota reports, revision checks and inbox note filtering |
| `92c8078` | Handoff transfer preflight and recovery after a lost reply and plugin restart |
| `de8a47a`, `a55267b` | Isolated source rehearsal and revision-bound evidence checks |
| `591dd78`, `d970f24` | Responsive plan review, step navigation and keyboard focus |
| `8589323`, `feb6f94` | Exact pending link recovery, isolated graph tests, host note screening and revision-bound checkpoints |
| `59d7fce` | Manual decision preview, reviewer and scope validation, restart recovery and maintenance details |
| `1b9894c` | Package inventory and isolated rollback with a preserved pending receipt |
| `2695fa3` | Reusable project instructions and six practices in manual preview |
| `b3134b1` | Quota checkpoint across reconnect and revision changes, focused control contrast |
| `a6acc37` | Session identity changes, double-click and lost launch reply |
| `55adeba` | Exact handoff text, one-use approval and interrupted transfer guards |

Managed execution at `1db5527` adds opt-in sequential starts, prompt review, pause, resume, stop and quota reserve recovery. See [managed execution](HELP.md#managed-execution) for the approval boundary.

M5–M7 count local fixtures only. Checkout protection covers Team Kit starts. An operator must check independent writers and confirm which account a reported quota applies to. Native accessibility, live recovery, independent approval and release remain open.

## Verification and handoff

Local revision `1db5527` passed `npm run typecheck`, all 56 tests in `npm test` and the [synthetic browser checks](../README.md#browser-regression-checks) at 320, 390, 1024 and 1180 pixels. Browser fixtures use simulated tasks and sessions. Count a new cell only after the batch passes its checks and its reviewed revision lands on main.

1. **Before writing**, check the task history, existing thread, assigned owner and checkout. Agree on the goal and files.
2. **Before handing off**, record the revision, files, checks, blockers and next action on the task. Keep secrets and private evidence out of the note. Use [Prepare handoff](../README.md#prepare-a-handoff) and review the comment before posting.
3. **Before taking over**, confirm the previous writer has stopped. Compare the actual files with the recorded revision and check for pending changes. If ownership or delivery is uncertain, hold the work and inspect the original thread. Posting a comment does not stop or start a session.
