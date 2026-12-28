# Team Kit for Paseo

Choose a workspace, see what needs review, and send one task to a provider configured on your host. Open a session to follow up without losing the original thread.

![Task distribution and live agent rows with sample data](media/desktop.png)

[Mobile preview](media/mobile.png) · [Companion Usage dashboard](https://github.com/amirhosseinkz/paseo-usage)

## Install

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

The session title opens its native thread. The task below opens the inspector. A desk can show a task label plus up to eight verified native attachments, prioritizing active work. Pending proposals remain read-only. Use Link an existing session on an editable task to attach a thread without sending it a prompt. A new assignment requires a preview and manual start. If delivery is uncertain, check the original thread and Tasks before attempting another launch.

Mission control shows the review queue, parent and child relationships on the current board page, provider capacity and session usage. Capacity uses the lowest reported remaining percentage from a unique recent provider report. Confirm account-specific limits in Paseo Usage. Session readings are optional and may cover different time intervals. A handoff note records evidence and does not transfer control or stop a writer.

[Mobile preview with synthetic data](media/office-mobile.png)

### Browser regression checks

Run `node test/browser/run.cjs` with Chrome installed and esbuild, playwright-core, react-native-web and react-dom available to Node. The harness substitutes a synthetic host and board. It exercises the dashboard at four widths without starting a live session or editing a real task.

## Local project picker and assignment workflow

[Project picker preview](media/projects.png) · [Workspace switcher preview](media/switching.png)

Search by project, workspace or branch. **All** shows every matching workspace. **Running** narrows the matches to workspaces with a running session. **Needs attention** shows matches with a session in error or waiting for permission. Clearing the search keeps the active filter.

Expand a project to compare activity, then enter a workspace. In the office, choose **Project workspaces** to switch to another workspace in the same project. The board stays shared, while the session list changes to the selected workspace. Filtering and switching never start a session. An unavailable shortcut returns you to the picker. This view leaves the native workspace list intact.

Choose **New task** or start from a brief on an empty board. Discover, Design, Build, Verify, Launch and Maintain each fill in an editable goal. Add your product details before saving. Launch drafts a readiness review and rollback plan. Select a role, provider and model and review the full prompt. Roles guide the agent through instructions and do not enforce permissions.

Only **Start assignment** requests a session. Team Kit checks the reviewed task and workspace again on the host. A pending receipt under `~/.local/state/paseo-team-kit/starts` blocks another Team Kit start for that task until attachment is confirmed. If delivery is uncertain, inspect the original workspace and Tasks. Link the matching thread if present. Leave unresolved deliveries on hold. This safeguard cannot prevent independent launches outside Team Kit.
