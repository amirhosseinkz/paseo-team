# Team Kit production audit

Revision verified against `git show 0eef59a` and `git ls-files` on the dashboard checkout. The tree matches the tracked manifest. No live services were exercised during review, so every statement about live starts, attachments, reconnects, real hosts and real providers is an untested-area statement, not a result.

Status: the M2 tree is suitable for supervised evaluation only. It has passing static and unit gates and a source-reviewed safety design, and it has not been exercised against a live host. No readiness claim is made beyond that.

## Executive assessment

The M2 tree passes its measured gates (`npm run typecheck` and `npm test`, 39 tests, four synthetic browser widths). The source review finds the handoff pipeline (prepare, review, post-failure freeze, recovery check) and the assignment chain (receipt-first start, per-key serialization, identity revalidation, attach verify, status step) defended on both sides of the RPC boundary.

What the dashboard controls, it controls. What the Tasks CLI exposes, the dashboard cannot exceed. The new comment and update surfaces have no staleness token or idempotency field, and whether upstream intends to add such support is unknown from this review. The client narrows the resulting windows with gates of its own, and the residual races should be treated as adapter limitations. Two safety protections deliberately hold user effort back — the permanent pending receipt and the exact-text double-send check — and are limitations by design.

## Findings

| # | Severity | Category | Evidence | Assessment | Fix direction | Verification |
|---|----------|----------|----------|------------|---------------|--------------|
| F1 | High | Concurrency | `shared/board.ts:75-86` update input has no staleness field, unlike `attachThread` at `:117-121`. Client check-then-write at `client/Team.tsx:518-533`. | Confirmed narrow race inside the adapter: two readers can hold the same updatedAt and one write discards the other. Upstream CLI stay on staleness tokens is unknown. | Requires an upstream contract change. The adapter can only shorten the window locally. | Two clients move the same task from the same revision, second must fail with the refresh receipt. |
| F2 | Low | Onboarding and workflow | `client/Team.tsx:658-675`: success clears uncertain, failure leaves it held. Prompt lives at `:621-647`. | As designed, accurately described here: a successful create resets the flow, a failed create holds the uncertain state so the prompt and "I checked Tasks and found no copy" recovery apply before a retry. Identical titles remain permissible on the board. | None. | Press create during a bridge failure, prompt appears, retry once the failure clears. |
| F3 | Low | Recovery | `server/board.ts:150-169, 287-383` keep a pending receipt on the failure path, and `attachThread` denies other threadIds at `:412-413`. | Accepted limitation: the receipt deliberately survives disconnects so an unverifiable start is never silently retried. Resolution path for an orphaned receipt is outside this audit, and this file does not advise manual deletion. | Treat as an operator question, not a client fix. | Simulate create failure, confirm the task shows pending and that host operators have a decision path they were trained on. |
| F4 | Low | Duplicates | `client/Team.tsx:473-477, 507-513` match exact comment body, `shared/board.ts:96` caps visible history at ten. | Accepted limitation: recent-only display keeps the panel bounded, and a lost reply freezes re-send (`client/Team.tsx:487-488`). A matching note beyond the visible window is what the recovery path surfaces. | Keep as is. If the window is ever raised, adjust recovery copy in the same change. | Post inside the visible ten after a forced drop, expect one comment and the no-copy receipt. |
| F5 | Low | Privacy | `client/Team.tsx:264-268` note screen, `client/activity.ts:109-126` title screen, schema caps in `shared/board.ts:22-30`. | Mechanism statement, not a guarantee. The note screen rejects named credential and key patterns, the title screen adds its own rejections. Malformed values may pass either. | Optional hardening: extend the note screen with JWT and long-hex patterns. | Rejected samples trigger the warning at `client/Team.tsx:909-913`. |

## Verified coverage (source review)

- **Task lifecycle.** Prefix and project membership enforced server-side on every read and write (`server/board.ts:203-218, 496-511, 547-562`). Write access denied for auto-start boards (`server/board.ts:196-201, 494`). Task map dedupes and rejects self, missing and cyclic parents (`client/TaskMap.tsx:48-99`, `test/map.cjs`).
- **Assignment chain.** Receipt written and synced before the irreversible create (`server/board.ts:318-325`), per-key serialization (`:161-169`), workspace and CLI revalidation at each step (`:294-362`), status moved only after attach verification (`:365-371`). Client will not repeat an uncertain launch (`client/Assignment.tsx:117-183`). Idempotency key present on agent starts (`shared/flow.ts:84`).
- **Identity.** `verifiedAgent` (`server/board.ts:220-245`) rechecks id, workspace, project, background and closed state after refresh, at every use. Client rows drop refs whose snapshot id no longer matches (`client/Sessions.tsx:27`, `client/Projects.tsx:42-44`, `client/Control.tsx:53`).
- **Project layer.** Single host, non-background, non-archiving, project-attached rows only (`client/Projects.tsx:18-28`), rechecked at render (`:76-82`).
- **Office and panels.** Seat rows derive from `activity()` scope, staleness and status whitelist (`client/activity.ts:14-105`), with `findLinks` request dedupe (`client/Office.tsx:496-507`). Panels refresh local times without host reads (`client/ActivityPanel.tsx:83-97`).
- **Providers.** Ready, non-slash, shownModels filtering (`shared/flow.ts:42-61`); capacity takes the newest report per provider under five minutes (`server/board.ts:254-284`); remaining values are capped by the zod schema (`shared/board.ts:122-131`).
- **Navigation.** Thread open calls always pass the host-bound serverId plus a validated agent id (`client/Sessions.tsx:72`, `client/Office.tsx:430`, `client/Team.tsx:537, 747`, `client/ActivityPanel.tsx:69-73`). Screen routing with a 450ms sidebar debounce and deep-link resolution against eligibility (`index.client.tsx:14-77`, `client/Team.tsx:105-140`).

Measured by the supervisor at M2: `npm run typecheck` passes, `npm test` runs 39 tests green (the tracked `run-tests.sh` compiles the listed shared and client modules), and four synthetic browser widths exercised the layout.

## Gaps, explicitly untested areas

- **Live start and attachment.** No start was executed against a real agent. The `space.agents.create` path, attach round-trip, pending state and receipt behavior are all untested areas.
- **Reconnect and disconnect.** Real host restarts, bridge loss mid-start, and mid-comment network drops were not exercised. Recovery flows are sources submitted only.
- **Privacy and permissions on real hosts.** The note and title screens were not exercised against an agent-supplied title containing hostile text. Whether host permission prompts surface correctly behind awaiting-permission states was not observed.
- **Mobile and keyboard.** Four desktop widths were measured; touch focus, hardware keyboard handling, iOS HIG scale and reduced-motion are untested areas.
- **Clean install, update and rollback.** A fresh installation of the plugin on a host without another version installed was not performed. Dependency removal, version drift and rollback behavior are untested areas.
- **Onboarding.** `OVERVIEW.md` is short. First-run copy exists (`client/Team.tsx:1188-1228`), but no first-run experience was observed live.
- **Cross-project.** The UI is scoped per project and per host. A cross-project attention queue remains unbuilt work, and its design constraints (identity guards, eligibility rechecks, host gating) are documented in review notes, not code.

## Release gates

1. `npm run typecheck` and `npm test` green on the release tree.
2. F1 verified once upstream staleness support exists, or F1 stands honestly documented as an adapter limitation the upstream dependency has not closed.
3. No release without supervised evaluation of the untested areas above: one live start with attach and one bridge loss on a real host, before anything wider.
4. Version bump in `package.json` with the paseo requirement unchanged (`paseo-plugin.json` requires `>=0.22.0`), release notes naming F1 through F5 disposition and the untested areas list.

## Follow-up to F1

Team Kit now includes the reviewed task timestamp on moves and comments, rejects simultaneous changes for the same key inside the same handler, and checks the requested status and stage against the update result. Tests cover two simultaneous callers, mismatched results, proposals and stale timestamps. An independent writer can still race the final CLI call because the installed Tasks CLI exposes no documented conditional update flag.

## Local follow-up decisions

| Finding | Decision and remaining work |
|---|---|
| F1 | Keep the local revision checks. The external race described above remains open for the Tasks adapter maintainer. |
| F2 | Keep explicit recovery after uncertain creation. The browser fixture drops a reply and requires a history check before retry. |
| F3 | Keep the durable hold. In the synthetic host rehearsal a second workspace with a free checkout could not start the same task. A mismatched workspace link stayed held. The original link cleared the receipt after a restart without another attachment or start. See the pending start procedure in HELP. A live host rehearsal remains open. |
| F4 | Keep the ten-comment display and hold on missing matches. Browser cases cover lost and dropped replies. Check older history in Tasks before discarding a draft. |
| F5 | Client and host reject common credential formats, JWT-like strings and selected raw hexadecimal lengths before posting. This cannot establish that arbitrary prose is safe. Review all shared text manually. |

The map graph tests import the compiled shared module directly. The renderer has separate tests. Native thread navigation accepts server and agent IDs. The office test checks both values and the task destination separately. Host, workspace and agent mismatches suppress the row. Chrome's accessibility tree confirms the preview button's role, name and focus. VoiceOver and mobile device behavior remain unverified.
