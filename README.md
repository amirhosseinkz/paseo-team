# Team Kit for Paseo

> **Frozen on 29 December 2026.** Team Kit development has stopped. The local plugin is disabled. Use native Paseo and Paseo Tasks for all work. The plans, installation instructions and evaluation below are historical. Do not resume development, reviews or automation without a new explicit request.

[Approved internal plan](docs/INTERNAL-PLAN.md) · [Lead checkpoint](docs/CHECKPOINT.md)


Choose a workspace, see what needs review, and send one task to a provider configured on your host. Open a session to follow up without losing the original thread.

![Task distribution and live agent rows with sample data](media/desktop.png)

[Mobile preview](media/mobile.png) · [Companion Usage dashboard](https://github.com/amirhosseinkz/paseo-usage)

[Help](docs/HELP.md) · [Progress](docs/PROGRESS.md) · [Vision](docs/VISION.md) · [Audit](docs/AUDIT.md) · [Design](docs/DESIGN.md) · [Roadmap](docs/ROADMAP.md)

## Install

The command below installs the older published tag. The planning, recovery and evidence features described here require the reviewed development checkout.

Use Paseo 0.22 or later on the host and client. This release targets macOS and Linux hosts with Node.js and the Paseo Tasks plugin. The Tasks adapter was tested with Tasks 0.5.1 on macOS. Review plugins before installing them. They run with access to the daemon machine.

```sh
paseo plugin install https://github.com/amirhosseinkz/paseo-team.git --ref v1.0.0
```

1. In Tasks, link one board to your Paseo project. Leave automatic starts off to manage assignments here. Boards with automatic starts remain readable.
2. Open **Team Kit** in the sidebar. Choose a workspace or use **Open team dashboard** in the workspace’s **Team activity** panel. Workspaces within a project share a board. Sessions are scoped to the selected workspace.
3. Choose **New task**, enter the desired result and save. Select a provider and model on a backlog or ready task. Check the workspace, model and prompt in **Preview assignment** before choosing **Start assignment**. Provider charges may apply.
4. Select a chart bar to filter the task list. Open a task to change status, review recent comments or add a handoff note. Open a session to respond to permissions or stop work. A board status change does not stop a session.

## Operating limits

- No board link is needed to view sessions. If the board is unavailable, check that Tasks is running and exactly one board is linked. The adapter runs the Tasks CLI from the default Paseo home or the location specified by PASEO_TASKS_BRIDGE_FILE.
- The chart and search cover the first 100 tasks. Details show the latest ten comments. Open Tasks for the complete record. Session activity older than five minutes is marked stale.
- A matching task label in this workspace opens the existing session. Check other workspaces for parallel work. If a request is interrupted, check the board and sessions before resubmitting. Creating a session and updating its card are separate operations.
- Use a trusted host. People with host access can view board data. Keep secrets out of titles, comments and descriptions. Starting an assignment sends the previewed brief to the selected provider.
- Screenshots use synthetic data. No workspace IDs, provider credentials or boards need to be bundled.

## Development

Use Node.js 22 or newer. Run the checks from the repository root.

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
```

## Virtual office

![Office with sample agents](media/office.png)

Open Team Kit and select a project and workspace. Multiple workspaces under one project share a board. Each room shows up to four visible sessions on the selected host and workspace. Use the floor control for larger teams. Select a desk to zoom in, rotate in quarter turns or use Compact view. Animate is opt-in. Motion indicates recent running status, never a specific tool operation or proof of progress.

The session title opens its native thread. The task below opens the inspector. A desk can show a task label plus up to eight verified native attachments, prioritizing active work. Pending proposals remain read-only. Use Link an existing session on an editable task to attach a thread without sending it a prompt. Use an individual preview and start or [approve a bounded plan](docs/HELP.md#managed-execution). If delivery is uncertain, check the original thread and Tasks before attempting another launch.

Mission control shows the review queue, parent and child relationships on the current board page, provider capacity and session usage. Capacity uses the lowest reported remaining percentage from a unique recent provider report. Confirm account-specific limits in Paseo Usage. Session readings are optional and may cover different time intervals. A handoff note records evidence and does not transfer control or stop a writer.

[Mobile preview with synthetic data](media/office-mobile.png)

### Explore the task map

Choose **Task map** in Mission control. The map groups tasks on the current board page by parent. Each progress bar counts the task itself and its visible and collapsed descendants on that page. A task whose parent is outside the page appears at the top level. The map flags missing parents, self-links and cycles so you can still open each task. These warnings leave the original relationships unchanged.

Use **Expand** or **Collapse** on a parent to explore one branch, or **Expand all** and **Collapse all** to change the whole view. Choose **Open** on the task you want to inspect. Opening a task leaves its status and sessions unchanged.

### Prepare a handoff

Open an editable task and choose **Prepare handoff** under **Evidence & handoff**. Read-only boards and proposals awaiting approval block posting. Post or discard any existing note first. The draft uses the current task key. Summarize its goal in your own words, record the previous writer’s state, cite verified evidence, list unfinished work and blockers and identify the next owner and first action. Write “unknown” where necessary. Confirm that the previous writer has stopped and check the files and task history before anyone takes over.

Choose **Review handoff** to read the exact comment. Use **Edit handoff** for corrections. Use **Post** for a checkpoint or **Approve and record handoff** for an explicitly reviewed transfer. Posting leaves the task status and sessions unchanged. The complete note must fit within 2,000 characters. Keep secrets and private evidence out of every field. The credential check detects only common patterns.

If the task changes while you write, choose **Reload updated task**. It reloads the same task, keeps your answers and clears the previous review. Check the updated goal before choosing **Review handoff** again.

Drafts stay in memory. If a reply is lost, use **Check recent comments**. A matching note in the latest ten prevents another submission. A missing match does not prove delivery failed. Inspect the full history in Tasks before discarding or composing another note. Leave uncertain deliveries on hold.

### Browser regression checks

Run `node test/browser/run.cjs` with Chrome installed and esbuild, playwright-core, react-native-web and react-dom available to Node. The harness substitutes a synthetic host and board. It exercises the dashboard at four widths without starting a live session or editing a real task. The checks cover individual and whole-map expansion, opening a nested task, navigation guards, preserving a draft across task changes, manual review, double clicks, matching comments and lost replies. Restricted-board and proposal cases check for zero writes and zero session starts. The harness also checks common credential patterns and invalid parent links. Set `TEAM_PREVIEW` to an existing directory outside the checkout to capture synthetic mobile and desktop screenshots.

## Local project picker and assignment workflow

[Project picker preview](media/projects.png) · [Workspace switcher preview](media/switching.png)

Search by project, workspace or branch. **All** shows every matching workspace. **Running** narrows the matches to workspaces with a running session. **Needs attention** shows matches with a session in error or waiting for permission. Clearing the search keeps the active filter.

Expand a project to compare activity, then enter a workspace. In the office, choose **Project workspaces** to switch to another workspace in the same project. The board stays shared, while the session list changes to the selected workspace. Filtering and switching never start a session. An unavailable shortcut returns you to the picker. This view leaves the native workspace list intact.

Choose **New task** or start from a brief on an empty board. Discover, Design, Build, Verify, Launch and Maintain each fill in an editable goal. Add your product details before saving. Launch drafts a readiness review and rollback plan. Select a role, provider and model and review the full prompt. Roles guide the agent through instructions and do not enforce permissions.

Only **Start assignment** requests a session. Team Kit checks the reviewed task and workspace again on the host. A pending receipt under `~/.local/state/paseo-team-kit/starts` blocks another Team Kit start for that task until attachment is confirmed. If delivery is uncertain, inspect the original workspace and Tasks. Link the matching thread if present. Leave unresolved deliveries on hold. This safeguard cannot prevent independent launches outside Team Kit.

### Checkout ownership

New Team Kit starts reserve the host directory by filesystem identity. For Git checkouts, subdirectories share the nearest worktree root. Other directories use their own identity. The host checks the reservation again on Start. By default a new assignment can reuse a claimed checkout only after attachment is confirmed and the previous session reports closed with no background work. An explicitly approved [worker handoff](docs/HELP.md#managed-execution) can also release an idle worker within the same plan. A crash during reservation can leave a guard in place requiring operator review.

Check for sessions launched before this upgrade or outside Team Kit separately. Team Kit cannot prevent an independent launch or someone reopening a closed thread. See [checkout recovery](docs/HELP.md#checkout-reserved).

For accessibility regression checks, make `axe-core` available alongside the browser dependencies and run `TEAM_AXE=1 node test/browser/run.cjs`. Tested with axe-core 4.14.1. The checks cover the project chooser, dashboard, assignment preview, confirmed plan and evidence panel using simulated data. The width matrix uses dark colors at 320 and 1024 pixels and light colors at 390 and 1180 pixels. The run fails on reported WCAG 2.0 and 2.1 A/AA violations. Manual screen reader verification remains separate.

## Local upgrade rehearsal

From a reviewed checkout, run `node test/rehearse.cjs`. The rehearsal uses the committed HEAD and the local `v1.0.0` tag. To choose another reviewed base, pass its commit ID as the first argument. The script runs both revisions' tests and may download locked npm dependencies. It skips dependency install scripts.

The rehearsal stages fresh copies in a temporary directory, compares the full source inventory and bytes against Git, runs typecheck and tests, switches to the candidate, then restores and verifies the baseline. It does not reload the installed plugin, publish a package, exercise native sessions or change the real board. A passing result covers the isolated source upgrade and rollback only.

Use `node test/rehearse.cjs d970f24` to compare with a local revision that supports checkout reservations. The rehearsal checks synthetic receipt files across all three stages, exercises the pending-start guard when available and compares the packed runtime inventory against the committed source. The original v1.0.0 baseline lacks the assignment API. A preserved file alone does not prove an older version enforces the hold.

See the [release checklist](docs/RELEASE.md) for draft protection, compatibility limits, rollback and maintenance. See [release decisions](docs/HELP.md#record-a-release-decision) for the separate operator action that records supported scope in Tasks.
