# Team Kit release checklist

**Candidate only. Release is on hold.** No distribution, deployment or supported-host sign-off has been approved. The published v1.0.0 tag predates assignment ownership, handoff approvals and evidence decisions.

## Evidence and limits

| Area | Local proof | Remaining gate |
| --- | --- | --- |
| Project selection and workflow | Synthetic Chrome exercises the picker, office, keyboard preview, task map, inbox and plan at 320, 390, 1024 and 1180 pixels | Check the actual supported desktop and mobile clients, including assistive technology |
| Ownership and recovery | Host fixtures exercise shared checkouts, independent worktrees, held starts, lost replies and exact link recovery | Supervised multi-project run and real disconnect with operator approval |
| Evidence | Synthetic reviewer, changed revision, scope change and lost comment tests | Independent read-only reviewer, resolved findings and authorized decision on the exact candidate |
| Packaging | Compare a clean Git archive and npm package file by file. Test the installed source tree in isolation | Verify the actual distributed artifact and host versions after release |
| Privacy | Synthetic secret rejection and scoped session checks | Independent review of data flows, operator access and remaining risks in [the audit](AUDIT.md) |

The local environment used macOS, Node 23.7.0, npm 10.9.2 and Paseo CLI 0.22.0. The manifest minimum and SDK version are checked together. Browser widths simulate layouts. They do not establish device support. The npm archive is an inventory check. Use the reviewed source revision for the Paseo plugin.

## Before upgrading

1. Identify the tested commit and prior working revision. Record the task key, operator, checks and rollback owner in Tasks. Confirm automatic starts remain off.
2. Preserve open drafts in an approved private location before reload. In-memory drafts cannot survive a plugin reload. Inspect pending deliveries, active sessions and background work. Leave uncertain work on hold.
3. Back up the local plugin and protect host state separately. Never place receipt files, account data, private paths or raw transcripts in source control.
4. Run the [isolated rehearsal](../README.md#local-upgrade-rehearsal) with the prior revision. Check the package inventory, both typechecks, test totals and pending-delivery behavior. Record differences for older versions.
5. After approval, compare the installed files with the reviewed revision. Check the plugin is running, open the correct project and verify task links and reservations. Stop before starting any live assignment unless the operator previews and starts it.

## Rollback and maintenance

On a mismatch or failed smoke check, pause new work. Restore the previous plugin files from the protected backup and reload. Preserve the latest task and receipt state. Verify links, original session identities and pending holds again. Older versions may ignore newer receipts. In that case keep the task held and reconcile with the host operator before further changes.

For a defect, keep its task key and affected revision, assign an owner, record severity, reproduction with synthetic data, known impact and next check. Link the regression test, fix revision and independent recheck on the same card. A patch needs its own decision and post-release smoke results.

Example for a lost attachment reply in M5. The host integration owner reproduces a pending start with an existing link. A different workspace must stay blocked. The exact original link must reconcile without a second attachment. The regression is in test/board.cjs. Real-host verification remains outstanding.

## Live identity check

The coordinator can run `node test/live-read.cjs PREFIX PREFIX-1 PREFIX-2` with two approved cards from one board. Each needs one attached session in a distinct active workspace. Run from the checkout with dependencies installed and Paseo Tasks available. The check calls the local board adapter and compares fresh task revisions and each session link with the CLI and the canonical workspace directory. It checks for pending assignment receipts. It emits only a summary and a failing code location. It does not create sessions, write cards or prove that the managed scheduler dispatched the sessions.

| Scenario | Evidence | Outstanding check |
| --- | --- | --- |
| Two supervised assignments | Two named providers on separate worktrees from the same base passed the read-only identity check. Both were started through Paseo. | Verify a separate managed run from the installed UI. Use a supervised project with disposable Ready tasks. |
| Queue progression | Host fixtures cover quota recovery, stale tasks, reopened writers, background jobs, duplicate approvals and interrupted delivery. | Observe closed-session handoff and quota reporting on a supported host. Verify an interrupted reply cannot create another worker. |
| Client accessibility | Browser fixtures cover four widths, keyboard controls, forced reduced motion and automated checks. | Check native focus, screen-reader announcements and device layouts with the accessibility reviewer. |

For a live managed test, use two harmless, independently reviewable tasks with separate providers. Preview both prompts and confirm only one plan revision. Pause before finishing the first task. Verify the second stays unstarted until resume, the first card reaches Done and the first session closes. Verify the second card has exactly one linked session. Record pass or failure, host version and any remaining receipts without private content. Stop the queue, reconcile any holds and close only the test sessions. A plugin reload ends all running approvals.

## Supervised local run on 2026-12-29

The coordinator exercised the managed server handler from 8a8b8a9 through a local Paseo 0.22 client. An operator approved two read-only version checks in one TEAM workspace. The installed UI was outside this test. Automatic board starts remained off.

- Preflight stopped before launch when the SDK supplied only a snapshot timestamp. The adapter now accepts that timestamp when an individual timestamp is absent. It still rejects stale, ambiguous or unavailable usage.
- The first worker required permission and ownership clarification. Its final evidence and handoff triggered exactly one independent reviewer while the first session remained idle. Both returned the expected version comparison. Neither session changed the files.
- The reviewer had no background work inventory. The host rejected the direct inventory query. The coordinator ended the test harness with both tasks linked and the checkout reserved. No automatic release was verified. Do not infer zero work from absent inventory.
- A disposable client disconnected and reconnected. The checkout was unknown offline and reserved online. Both links remained stable and the metrics request with a foreign project was rejected. This covers client disconnects between reads. It leaves daemon interruption during dispatch, device checks and broader project isolation open.

For a read-only recheck on the same local host, run `TEAM_RECONNECT=1 node test/live-read.cjs PREFIX PREFIX-1 PREFIX-2` with the approved pair in dispatch order. Both sessions must remain linked in one workspace, and the second must own the checkout. This checks the local daemon at port 6767 and disconnects only the test client.
