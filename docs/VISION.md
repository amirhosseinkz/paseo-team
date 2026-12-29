# Team Kit · Product vision and scope

This document describes the target state of Team Kit. It is a statement of intended product scope. Capabilities here are goals unless explicitly stated otherwise.

## Why this exists

Paseo runs agent sessions in projects and workspaces, and Tasks holds the project board. People who use several projects at once have to hold a lot in their head. Which work matters most? Who is writing what, in which workspace? Where is a decision needed? What proof says a result is ready to keep?

Team Kit is the layer that answers those questions across every project. It helps a person manage and use agents together, from a first assignment to a supervised multi-project workflow, while keeping the native Paseo session, the project board and the workspace checkout in charge. The virtual office is one optional view of this product. All of it works without graphics.

## Who it is for

A first-time user has one project and wants to try one task with one agent. They need a short path from a goal to a previewed assignment, with clear guidance on where the session lives and how to follow it.

An experienced user runs several projects with parallel agents, reviewers and handoffs. They need a cross-project view, dependable ownership, capacity and cost signals where the host reports them, and a way to supervise work without becoming a bottleneck.

Both groups get the same safety model. An agent never starts automatically. A person confirms the plan and the start. A finished agent turn never counts as a completed result without evidence.

## Target experience

### Everyday cross-project management

Work is ranked across linked projects and assigned to a workspace that can do it. A project can hold several workspaces, and a new workspace is added when a separate context is needed. Separate contexts can share a checkout, so actual paths are compared before two agents write at the same time.

A cross-project attention inbox gathers permission requests, stalled work, quota exhaustion and delivery checks in one place. Each item points to its project, workspace, task and native session and opens Paseo for the decision. The inbox never resolves an item on its own.

Planning starts from goals and dependencies. For a goal, an agent proposes tasks, their order, the skills each needs and the acceptance check that will close it. The plan is shown for a person to confirm or edit. Reported quota and availability are checked, and cost is shown only where the host reports it. Unknowns stay visible rather than being filled in.

### Permissions and ownership

Paseo owns projects, workspaces, agent sessions, permissions and execution. Tasks owns the project board. Team Kit connects these surfaces without taking over any of them.

Every task records one writer with its host, project, workspace and thread. Opening a session preserves that identity. A reviewer can inspect changes without taking the writer's checkout. If two agents could write the same work, the conflict is shown before either starts. A person with board access can read the record, but a writable board and a deliberate start are needed to create an assignment. A board status change does not stop a session, and native session controls stay the place to pause or resume work.

The roster groups confirmed identities and keeps simultaneous runs distinct, even from the same provider. Unlinked or stale activity is marked as such.

### Matching agents and models to work

Assignment matches the work to an agent's demonstrated capability, available quota and usable checkout. Roles such as discover, design, build, verify, launch and maintain guide the agent through instructions and do not enforce permissions. The preview shows the provider, model, workspace, directory and full prompt before a start, and charges may apply. Model and seat choices stay reviewable. Usage and capacity are reported at the lowest supported level and are never presented as forecasts.

### Parallel work

Independent tasks run at the same time in separate workspaces, with workspaces in one project sharing a board for dependency and ownership resolution. Separate contexts do not guarantee separate checkouts. Shared paths are flagged for a person before parallel writing begins. Automatic starts and automatic refill remain off, and a retry after an uncertain launch never creates a second worker.

### Agent supervisors with human control

Supervision stays with people. Permission requests and stalled work surface in the attention inbox, and every decision opens Paseo. Approval is tied to the exact action and the exact task revision.

When a writer runs out of quota, its session keeps the last verified checkpoint. Team Kit reports the reset time when available, names unfinished work and prepares a handoff for a person to approve. It confirms the previous writer has stopped before another takes over, and uncertain deliveries stay on hold. A handoff records the goal in the writer's own words, the previous writer's state, the exact revision and checks verified, blockers, and the next owner with a first action. It is a comment on the task and never a transfer of control.

For supervised work, each batch receives an independent review from a supervisor agent. A different model is used where it adds a useful second perspective, but no particular provider mix is required. The supervisor reads the current files and the batch goals, makes no changes, and sends findings to the writer with concrete locations, severity and a suggested fix. The writer addresses findings in its own checkout. The supervisor then verifies the result against the same goals and reports per batch what passes, what changed and what remains unverified. A batch is not called complete on a finished turn alone.

### Evidence, shipping and maintenance

Review compares the goal with the diff, test results, screenshots, the revision they cover and unresolved issues. The decision and its evidence stay with the task. Launch drafts a readiness review and a rollback plan, and a person approves the ship. A release records the supported scope and what was actually checked. Maintenance carries the same loop forward so fixes and follow-ups keep their history across workspaces.

## Practical scenario

A goal spans two projects, a TV app project and a sign-in service project. An agent proposes an implementation task and a remote-control navigation test in the app project, plus a service change in the sign-in project.

The person sees proposed agents, capabilities, dependency order, available capacity and expected cost where reported, and previews each assignment before starting it. Implementation runs in an app workspace. The service change is given a separate context in the sign-in project, but its path is checked and found to share the app checkout, so it waits for a separate checkout before running in parallel. A reviewer inspects the change in a sibling workspace. A permission request appears in the attention inbox and the person decides in Paseo.

If an agent runs out of quota, its checkpoint is kept, the unfinished work is named and a handoff is prepared for approval. No one takes over until the previous writer is confirmed stopped. An independent supervisor agent reviews each batch, sends findings to the writer, then verifies and reports per batch. At review, each change is checked against its own revision and the shared goal. The ship is approved with a readiness review and rollback plan. Later maintenance on sign-in continues in the same task history across both projects.

## Complete product scope

- Project and workspace selection, including search by project, workspace and branch, and switching between workspaces that share a board.
- Goal intake through editable briefs and a plan that lists tasks, dependencies, required skills, acceptance checks, capacity and reported cost.
- Assignment preview and deliberate manual start for a chosen provider, model, workspace, directory and prompt.
- Session roster with confirmed identities, distinct simultaneous runs, task links and native thread links, plus explicit linking of an existing thread.
- Task board inspector with status changes, recent comments, notes and structured handoff drafts.
- Task map with parent grouping, branch expand and collapse, progress over descendants and task opening that leaves status and sessions unchanged.
- Cross-project attention inbox for permission requests, stalled work, quota exhaustion and delivery checks.
- Handoff preparation, review, edit, reload on task change, and lost-reply checking against recent comments.
- Independent supervisor-agent batch review, with findings, fixes, verification and per-batch reporting.
- Evidence review that connects the goal to diffs, tests, screenshots, revisions and open issues.
- Launch readiness review, rollback plan, release record and maintenance follow-through.
- Capacity and usage views sourced from supported host reports, with clear uncertainty.
- An optional virtual office view with readable controls, reduced motion and a compact list that provides the same actions without graphics.

## Non-goals

- Replacing the native Paseo session, Tasks board or workspace checkout.
- Starting agents automatically, refilling queues automatically or enforcing permissions through roles.
- Treating a model's capability claim, a quota estimate or a finished turn as proof of a result.
- Transferring control through a handoff, or taking over a task from a writer who has not stopped.
- Reading private prompts, credentials or raw transcripts into shared board views.
- Building a general project management system, a billing system or a fork of the Tasks plugin.
- Supporting free navigation in the office or making motion a signal of progress.

## Differentiated value

Team Kit keeps a person in control while removing the overhead of coordinating agents across projects. Ownership and conflicts are visible before work begins. Plans and previews make starts deliberate. An attention inbox reduces the need to watch many sessions. Checkpoints and reviewed handoffs carry work through quota limits without losing context. Supervisor agents bring an independent review to each batch, and evidence ties decisions to exact revisions. The same practices work for a first assignment and for a supervised multi-project release.

## Measurable outcomes

- Time from a stated goal to a reviewed plan, and from a confirmed plan to a previewed start.
- Share of assignments started only after an explicit preview and a person's confirmation.
- Number of parallel writers with conflicting paths detected before writing begins.
- Share of permission requests and stalled sessions surfaced in the attention inbox and resolved in Paseo.
- Share of handoffs prepared with a verified checkpoint and a confirmed stopped writer, and share of uncertain deliveries left on hold.
- Share of batches with an independent supervisor review, findings delivered to the writer and a per-batch verification report. A different model is used for review where it improves the result, without requiring provider diversity.
- Share of shipped results with evidence tied to the exact revision, plus a readiness review and rollback plan.
- Rate of offline and reconnect recoveries that complete without duplicate workers or lost drafts.
- Time to first useful assignment for a new user and task completion rate for an experienced user.

### Proposed usability targets

- First assignment: a new user reaches a previewed assignment for one task within five minutes of opening Team Kit, with no prior configuration beyond a linked board.
- Blocked project detection: a person spots which project needs attention within ten seconds of opening the cross-project attention inbox, from a visible signal that names the project and the reason.
- Keyboard completion: a person can select a project, open a task, prepare and post a handoff, and start a previewed assignment using only the keyboard, with a visible focus order and no pointer-only step.
- No unintended starts or duplicates: zero agents started without an explicit preview and confirmation, and zero duplicate workers or duplicate notes after retries, reconnects or delivery uncertainty.

### Repeatable test method

Run the same scripted scenario on each release, at narrow and wide viewports and with keyboard input only. Use synthetic projects and a local host mock so no real task or provider is touched. For the first-assignment target, time a participant from opening Team Kit to a previewed assignment and record the median over at least five runs. For blocked-project detection, place a known blocked item in the inbox, show the view for a fixed interval, and measure correct identification and time. For keyboard completion, complete the full handoff and start path with the mouse unavailable and record any step that cannot be finished. For starts and duplicates, repeat retries, offline and reconnect cycles, double clicks and lost replies, then assert the recorded writes contain exactly one intended start and one intended note. Treat a missed target as a defect to triage, not as a result to reinterpret after the fact. Report the raw measurements alongside the pass or fail for each target.

## Reusable practices for a Paseo workspace

- Keep one main workspace per project and add another only when a separate context is needed.
- Compare actual checkout paths before two agents write in parallel.
- Record one writer per task and keep reviewers in separate contexts.
- Preview provider, model, workspace, directory and prompt before every start.
- Leave starts manual and uncertain deliveries on hold.
- Preserve the last verified checkpoint and name unfinished work at a quota limit.
- Confirm the previous writer has stopped before a handoff is accepted.
- Keep credentials, private prompts and raw transcripts outside shared views.
- Attach evidence to the revision it covers and decide shipping from that evidence.
- Provide every action without graphics and verify with reduced motion.

## Privacy and offline recovery

Prompts, credentials and raw transcripts stay outside shared board views. The credential check in a handoff is a helper, not a guarantee, and people remain responsible for what they post. Only supported host reports feed capacity and usage views, and account-specific limits are reported there with their uncertainty rather than treated as exact balances.

When the host is offline, the board view stops showing stale live data and keeps an open draft bound to its task. On reconnect, the task is refreshed, changed goals are shown and the previous review is cleared so the person can check the new version. A lost delivery is checked against recent comments before anything is sent again, and a matching note prevents a second copy. A missing match is reported as unconfirmed rather than treated as proof of failure. A retry never silently creates a second worker, and unresolved deliveries stay on hold until a person confirms them.

## Target state boundary

The target state is complete when a person can manage agents across multiple Paseo projects from first assignment through supervised shipping and maintenance, with visible ownership, deliberate starts, independent supervisor review, evidence tied to revisions and dependable recovery when the host or a delivery is uncertain. Until then, each capability is described here as a goal and is adopted only after verification on real hosts with real supervised work.
