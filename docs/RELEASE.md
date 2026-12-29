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
