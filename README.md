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
