# Team Kit help

**Skip** dismisses the welcome message. Choosing a workspace opens its dashboard. Neither action starts a session or writes to the board.

**Permissions** must be approved or denied in the original Paseo thread. Team Kit shows the request but cannot resolve it.

**Board privacy** matters because anyone with host access can read board data. Keep secrets and private evidence off the board.

## Workspace status

- **Host offline** means Team Kit cannot reach the host.
- **Workspace unavailable** means the requested workspace is missing or inaccessible.
- **Read-only board** means you can view the board but cannot edit it here.

## Checkout reserved

A preview checks whether another Team Kit assignment owns this checkout. Every role can write, including a reviewer. Use an independent worktree for parallel work. For sequential work, confirm delivery and close the previous session in Paseo after its background work finishes. Cancel the preview and open it again to refresh the check.

A board move, idle session or missing reply keeps the reservation. If a launch was interrupted, inspect the original workspace and task. Link only a confirmed matching thread. Leave uncertain deliveries on hold. If the owner cannot be verified, ask the host operator to investigate before retrying.

## First assignment

Use **Getting started** on the project chooser to reopen the guide. Search for the project and choose the workspace where the agent should run. If **Connect Tasks** appears, link one board in Tasks and press **Refresh**. Resolve multiple links before continuing. On a read-only board, check that automatic starts are off.

Choose a ready task or explicitly save a new one. Team Kit checks common credential patterns before task creation and assignment. Inspect the full prompt yourself because no pattern check catches every private detail. Select the role, provider and model, then choose **Preview assignment**. Review the directory, provider and prompt. Cancel to leave without starting. **Start assignment** requests a session and may incur provider charges. Inspect the work and handle permission requests in the original Paseo thread.

**Linked sessions** shows the role label, short session ID, activity status and link source. **Task label only** means the task is named in a session label but Tasks has not confirmed an attachment. A reviewer label alone cannot prove read-only access. Unknown activity does not establish that work has stopped. If a session changes identity, refresh and check Tasks.

For a reservation in this project and workspace, the preview shows the task key, assigned role, short session ID and reason. Compare the ID with the original thread in Paseo. A different workspace sees only the reservation. An interrupted or unreadable reservation blocks Start. Keep unresolved deliveries on hold and ask the host operator to check the original session, board links and background work.

## Plan work

Open **Plan work** in a workspace. Enter the goal and give each step a title, an owner and an acceptance check. Add a reviewer, skills, proposed role, workspace, provider and model when known. Select **After step** for each prerequisite. Step numbers stay fixed when the order changes.

When a required field is blank, **Confirm plan** opens the first incomplete step and focuses the missing field. A blank plan goal gets focus first.

**Confirm plan** shows the work in dependency order. Each step groups missing details under **Unknown**. If another step depends on one you want to remove, choose **Go to step** and deselect the prerequisite there. Repeat for each dependent step, then return to remove the original step. After confirmation, keyboard focus moves to **Edit plan**. Choosing it returns focus to the goal and invalidates confirmation until you confirm a new revision. Planning creates no board records or sessions.

Use **Hide plan** to return to the dashboard. Each workspace keeps its own draft while this Team Kit screen is open. Closing or reloading the screen clears these local plans. Keep secrets and private evidence out of the editor.

### Reuse project instructions

Enter **Project instructions** for guidance that applies to all steps. After confirming, open another workspace in the same project and choose **Use last project instructions** to copy the last nonempty confirmed instructions. A copy is editable and does not change another plan. Closing Team Kit clears this local history.

Discover, Design, Build, Verify, Launch and Maintain supply editable instructions for a single step. The prompt includes both the step practice and project instructions. Practices never start a session or add work to the queue. Choosing a practice does not assign a worker.

### Connect a plan to Tasks

Enter an existing **Board task key** on a step. Each linked prerequisite needs a completed task on the same board. Pick a practice such as **Use Verify** and edit its instructions as needed. Version 1 practices guide the prompt. They grant no permissions.

After confirming, open the linked task. Match any proposed role, workspace ID, provider ID and model ID to the actual selection. Blank proposals leave those decisions to the person preparing the assignment. The preview includes the plan revision, prerequisite keys, acceptance check and practice text. Editing a plan clears its preview. The host checks completed prerequisites again when you choose **Start assignment**. Refresh if a prerequisite changes.

## Capacity and quota

Open **Capacity** to see the lowest valid remaining percentage for each reporting provider on this host. The interval, report time and reset time come from Paseo Usage. Missing details stay unknown. Reports disappear five minutes after collection or at reset, whichever comes first. Refresh the dashboard to request a new reading.

The chooser shows a host quota notice when a linked project is present and Paseo Usage reports zero remaining. A report below one percent can still be positive. Check the original account in Paseo Usage before deciding which work is affected. Team Kit does not infer a task, account or model from a provider limit.

If a fresh host report shows zero remaining during **Prepare handoff**, compare the provider and time with Paseo Usage. Choose **Include quota report** only after confirming which task was interrupted. The optional snapshot records the report time and reset in UTC. An unknown reset stays unknown. **Remove quota snapshot** drops it before review. A saved snapshot describes capacity at the time of the interruption.

Record the last verified revision, checks, unfinished work and next step in the affected task’s handoff. Confirm the previous session and background work have stopped before replacing the writer. Leave uncertain deliveries on hold.

## Board changes and inbox notes

Team Kit checks the reviewed task revision again before moving a task or posting a comment. A stale revision or unapproved proposal blocks the change. Refresh and review the current task before trying again. An uncertain post still requires checking the original history.

The inbox can show the latest short, plain task note. It omits long or multiline notes and filters common path and credential formats. This filter cannot detect every sensitive phrase. Keep private details outside the board.

## Handoff approval

Use **Prepare handoff** to record the goal, writer status, evidence, unfinished work, blockers and next action. Each checkpoint includes the reviewed task revision. Enter the tested Git revision in Evidence separately. Leave **Next owner for approval** blank to post a checkpoint during an interruption. This does not transfer work.

To record a successor, inspect the task and files, verify the previous writer has stopped, then enter the next owner and choose **Review handoff**. Team Kit checks that every linked session reports closed with zero background work. Missing session details, open sessions and pending deliveries keep the transfer on hold. Check independent sessions separately in Paseo.

Review the exact comment and task revision. Confirm that independent writers have stopped before choosing **Approve and record handoff**. The host checks linked writers again. Approval records a board comment only. It never grants permissions, changes a session or starts a worker. If delivery is uncertain, check the original task history before taking another action.


Each approval preview receives a one-use submission ID valid for five minutes. The host checks task revision, checkout, thread membership, background work and pending starts. An unresolved post leaves a local receipt even if the screen closes. A matching original comment includes the submission ID. If the receipt remains uncertain, ask the host operator to reconcile the original task history. Never retry by changing the wording.

## Review evidence

Open a task and choose **Review evidence** to prepare a local readiness report. Team Kit reads the workspace’s committed Git revision and linked session metadata. It does not inspect the uncommitted changes or establish authorship from the Git history. Check the working tree separately.

Select the writer and a separate reviewer. The reviewer must have a reviewer role and an explicit read-only mode on the host. A role label alone grants no permission or assurance. Unavailable modes, missing model names, missing checks, unpaired findings, unresolved issues and mismatched commits hold the report.

Enter the full tested commit, change summary, checks, evidence reference, review results, remaining limits and rollback plan. Keep sensitive paths and links out of the report. **Check evidence** refreshes the host data before showing selectable text. Edits invalidate the result. The preview is a snapshot and cannot establish that the checkout stays unchanged after the check.

Closing the task clears the draft. Checking evidence alone posts nothing.

### Record a release decision

Include the batch goal, supported scope, maintenance owner and next check. Use **Preview release decision** to read the proposed comment. Keep the report short enough for the decision and submission ID to fit within 2,000 characters. Confirm the reviewed commit, findings, rollback plan and remaining limits. Cancel if any are uncertain.

Only an authorized person should choose **Approve scope and post decision**. This adds a comment to the original Tasks card. It does not deploy code. The host checks the submitted evidence, revision and reviewer again. A preview expires after five minutes. Changing the evidence requires another review. The operator attests to independence and authority. The plugin cannot establish those facts from the session model.

If confirmation is lost, inspect the original task history. A missing match keeps the decision on hold across restarts. Do not delete local receipts. Keep maintenance updates on the same task and reference the tested commit in follow-up notes.

## Recover a pending start

A lost reply blocks a second start for that task in every workspace, including a different checkout. A free checkout alone does not clear the hold.

1. Check the original workspace, session identity, task history and current files. The short session ID helps locate the thread. Verify the full identity in Paseo.
2. If Tasks already lists that session, choose **Verify pending link**, select the original thread and choose **Confirm link**. The host checks the existing link without making a new attachment.
3. If the session exists and the link is missing, use **Link an existing session** only after matching the original session and task. Confirm the link and refresh Tasks. Linking sends no prompt.
4. If the session is missing, closed, in another workspace or inconsistent with the task history, leave the hold in place. Ask the host operator to reconcile the original records. Never delete a receipt or start a replacement to test delivery.

An acknowledged link resolves delivery only. Check session status and background work separately before any transfer.

### When an ownership change is on hold

An approval applies once to the exact handoff text, next owner and task revision. Edit the draft and review it again if any detail changes. An in-progress or uncertain transfer blocks a new assignment, use of that task as a completed prerequisite and release review. Inspect the original thread and compare the full posted comment including its submission ID. A missing thread link or a board status change cannot clear the hold.

## Managed execution

Use **Plan work** to prepare an ordered list of up to 50 steps. Link each step to a distinct Ready task with no existing session. Set the workspace ID, role, provider and model explicitly. Use one workspace for the whole plan. A reviewer step must depend on the work it reviews and use a different recognized provider family from each direct prerequisite. The reviewer brief requests read-only work. Verify actual provider permissions before treating a review as independent.

**Confirm plan** saves a local revision without starting anything. Review the workspace directory, ordered task list and each **Review prompt**. A later prompt shows prerequisites as they must appear at dispatch. Only **Approve and run revision** authorizes the listed sessions and their provider costs. Keep automatic starts off on the Tasks board.

Team Kit checks the active run every 15 seconds. By default it waits for Done, a closed session and no background work before starting another step. An idle session still owns the checkout. Review the evidence and close the session in Paseo when finished.

**Provider limits** apply to the entire plan before the first start. Only Codex Second can signal completion. Codex, Codex Original, Codex Tractor and Claude require supervised completion even in a mixed plan. These are eligibility limits. Fresh quota, matching identity and background inventory checks still apply. Use native Paseo for other providers. Grok also has individual Team Kit starts disabled because the live test could not verify background work.

If a draft has duplicate step numbers, choose **Repair step numbers**. All copies of the ambiguous number get new numbers. Recheck the details, clear missing or self dependencies and choose the intended prerequisites before confirming. Adding a step cannot resolve a missing reference by accident.

Choose **Enable worker handoff** before reviewing prompts to let the next approved step start when the worker finishes. The final reply must end with a specific evidence line and the exact task, revision and step signal in its prompt. The host checks the task revision, original session, provider, model, queue, permissions and background activity. The reply is self-reported. Review the evidence independently. Cards stay open and sessions stay idle. Avoid resuming earlier sessions while the queue is active. After the plan, review and close those sessions before reusing the checkout. If a worker omits the signal, use the normal Done and closed-session process.

If Paseo cannot verify background work, the checkout stays reserved. Check the original session and the host’s background work inventory. Keep the queue stopped if the provider cannot supply the inventory. An idle label alone cannot clear the hold.

A fresh report must show more than 10% remaining in every provider window. At or below that reserve Team Kit checks again every minute. Missing, ambiguous or stale reports require investigation and **Resume approved run**. Team Kit does not switch accounts or retry an uncertain launch.

**Pause** and **Stop queue** prevent future dispatches. They leave current sessions and starts already in progress alone. Changing a draft does not change an approved run. Stop the queue before changing scope. Restarting the plugin expires approval. Check linked sessions and delivery receipts before approving any remaining steps as a new plan. Approval never covers release, publishing or destructive operations.

## Daily use and fallback

1. Open the project's own workspace. Read its instructions, Tasks card and latest handover. Check existing threads and the checkout owner before assigning anything. Use a known free checkout. Leave automatic board starts off.
2. Confirm the goal, allowed files, checks, reviewer, provider, model and budget. Review exact prompts before a bounded approval. A plan lives only in the open screen. Save the approved scope and decisions on the card.
3. If Team Kit is unavailable, inspect the native Tasks card and Paseo session links. Stop future queue starts if possible and establish that no dispatch is in flight. Keep uncertain deliveries on hold. Never duplicate a launch or clear a receipt to get past a hold. With a verified free workspace and separate authorization, use the native session directly and record the result on the card.
4. Before accepting work, inspect the actual diff and test evidence. Record unresolved risks and the next action. Verify closure and zero background work before reuse. A status change alone leaves agents untouched.
5. When replacing a lead, establish that the previous writer has stopped. Read the target-project procedure, local instructions, checkpoint, task history and current Git state. Verify every active owner and receipt. Resume only the remaining approved work. Keep private evidence outside Git. Use the [evaluation table](INTERNAL-PLAN.md) after each approved project.
