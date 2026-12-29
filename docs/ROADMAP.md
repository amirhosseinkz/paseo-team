# Team Kit production roadmap and agent backlog

## Start here

- [PROGRESS.md](PROGRESS.md) records verified delivery on main. M1 shipped in `067a0bb` and M2 shipped in `0eef59a`. Verified delivery is not production acceptance. Outstanding M1 and M2 hardening is tracked in M9.A6 and release approval in M10.
- [VISION.md](VISION.md) defines the target product scope.
- [AUDIT.md](AUDIT.md) records production findings and release gates.
- [../README.md](../README.md) covers install and operating guidance.

## Status and purpose

Team Kit helps a person manage agents across every linked Paseo project, from a stated goal through supervised delivery and maintenance. Paseo owns projects, workspaces, agent sessions, permissions and execution. Tasks owns project boards. Team Kit coordinates cross-project visibility, planning, ownership records, evidence and deliberate actions.

This document is a target production roadmap and an executable agent backlog. Verified delivery is tracked in [PROGRESS.md](PROGRESS.md). Capabilities beyond verified batches are goals until their milestone acceptance and proof are complete. This roadmap makes no delivery-date estimate and no claim about unverified host behavior.

## Production rules

- A person previews and approves either an individual start or a bounded managed plan. Plan approval covers only the listed assignments. Handoffs and shipping require separate decisions. Keep board-wide auto-start off.
- Every item keeps exact host, project, workspace, task, thread and revision identity. Native opening uses the original identity.
- Every active task records one writer. A reviewer inspects in a separate context. Board status changes do not stop sessions.
- A finished agent turn is not proof of a result. Completion and shipping require evidence tied to the revision that was checked.
- Prompts, credentials, raw transcripts, private evidence and private paths stay out of shared views, board comments, fixtures, screenshots, logs and telemetry.
- Offline and stale states are explicit. Uncertain deliveries stay on hold until a person resolves them.
- Every core action is available with keyboard, screen reader and reduced motion, and without office graphics.
- Capacity, usage and cost appear only from supported host reports. Unknown values remain visible as unknown.

## Roles

- **Lead coordinator** sequences milestones, resolves dependencies, confirms scope and accepts proof.
- **Product and UX designer** defines flows, copy, information architecture and accessible interaction specifications.
- **Dashboard engineer** builds client views, state, identity keys, offline behavior and accessibility behavior.
- **Host integration engineer** builds Paseo and Tasks adapters, session and board contracts, host path checks and host-reported capacity data.
- **Test and verification engineer** builds unit, contract, browser and live-host scenarios plus regression fixtures.
- **Accessibility reviewer** checks keyboard use, focus, screen-reader behavior, contrast, reduced motion and non-graphic parity.
- **Security and privacy reviewer** checks data inventory, redaction, least privilege and leakage risks.
- **Supervisor reviewer** performs independent read-only review of agent output, with model diversity preferred where available and useful.
- **Release maintainer** owns packaging, compatibility, upgrade and rollback, release records and maintenance follow-through.
- **Human operator** makes permission, start, handoff and ship decisions.

## Parallel tracks

| Track | Purpose | Typical roles |
| --- | --- | --- |
| A. Host and contracts | Paseo and Tasks integration, identity, ownership, path checks, capacity, evidence and recovery contracts | Host integration engineer, Dashboard engineer |
| B. Experience | Project picker, office, task map, inbox, onboarding, planning, review and accessible client views | Product and UX designer, Dashboard engineer |
| C. Assurance | Unit, contract, browser and live-host verification, privacy checks and accessibility checks | Test and verification engineer, Accessibility reviewer, Security and privacy reviewer |
| D. Delivery | Help content, operating guides, packaging, upgrade and rollback, release records and maintenance | Product and UX designer, Release maintainer |

Track A changes to shared contracts include consumer updates and tests in the same backlog item. Track B work follows the accessibility standards established in M4. Track C proof is required before acceptance. Track D documents only behavior that passed proof.

## Milestone map

| Milestone | Status | Target outcome | Depends on | Active tracks |
| --- | --- | --- | --- | --- |
| M1 | Verified delivery at `067a0bb`, hardening in M9.A6 | Existing project selection, live activity, workspace switching and optional office are exact and host-safe for delivery. Production acceptance remains in M9. | None | A, B, C, D |
| M2 | Verified delivery at `0eef59a`, hardening in M9.A6 | Task map and structured handoff draft are correct, accessible and safe under task change, lost replies and blocked boards. Production acceptance remains in M9. | M1 | A, B, C, D |
| M3 | Verified in synthetic browser tests | Read-only current-host cross-project permission and error inbox opens exact affected threads without writes or starts. Quota, cross-host and ownership enhancements are separate. | M1, M2 | A, B, C, D |
| M4 | In progress | First-run onboarding and accessible design make the core workflow usable without graphics across supported clients | M1 | B, C, D |
| M5 | Local fixtures verified through `55adeba`. Live checks pending | Ownership and checkout isolation prevent conflicting writers, duplicate Team Kit starts and unauthorized writes | M2 | A, B, C, D |
| M6 | Local fixtures verified through `55adeba`. Live checks pending | Planning and reusable team practices turn goals into editable plans and prompt-ready practices without automatic starts | M2, M5 | A, B, C, D |
| M7 | Local fixtures verified through `55adeba`. Live checks pending | Capacity and recovery show reported limits and preserve work through offline, quota and uncertain delivery states | M2, M3, M5, M6 | A, B, C, D |
| M8 | In progress | Evidence, independent supervisor review, shipping approval and maintenance follow-through complete the delivery loop | M2, M5, M6, M7 | A, B, C, D |
| M9 | Production verification | Live reliability, privacy, accessibility and recovery plus M1 and M2 hardening are verified on supported real hosts and clients | M1 through M8 | A, B, C, D |
| M10 | Release and maintenance | Versioned release, upgrade and rollback, release records and maintenance keep proven behavior dependable | M9 | A, B, C, D |

M4 runs alongside M2 through M8 and sets standards those milestones must satisfy. M3 starts immediately after M2 in parallel with M4 and M5 and does not wait for M5. M6 starts after M5. M8 contract design can begin after M6, while M8 acceptance waits for M7. M9 starts after M8 acceptance. M10 starts after M9 acceptance.

## Agent backlog execution contract

- Select one backlog item whose dependencies are complete and name its owner role.
- Read the milestone outcome, scope, acceptance criteria and related contracts before changing files.
- Keep changes inside the item scope and update shared contract consumers, tests and docs with the same item.
- Keep board-wide automatic starts off. Do not start real sessions, write real boards or send real messages during development unless a human has approved a supervised test setup.
- Add automated proof with the change. Browser fixtures record the complete action payload, including host and agent identity for native opening.
- Record the command or scenario, environment, expected result, observed result and reviewer. Live proof uses redacted data and approved synthetic screenshots.
- Mark blocked or unverified work as blocked or unverified. A finished agent turn is not acceptance.
- Complete an item only after an independent reviewer checks the proof against the acceptance criteria.

## Definition of production acceptance

Verified delivery is recorded in [PROGRESS.md](PROGRESS.md) after a batch passes its checks on main. Production acceptance is separate. It requires all acceptance scenarios and proof, no unresolved high-severity privacy, access, ownership, duplicate-worker or data-loss defect, documentation that matches observed behavior and a lead coordinator decision. M9 owns production verification and the M1 and M2 hardening record. M10 owns release approval. Known limits remain visible in the release plan.

---

## M1. Existing project selection, live activity, switching and office

**Delivery status.** Verified delivery on main at `067a0bb` (`067a0bb9a70e90c1673b49c14f18544b40a047eb`). The shipped batch passed picker, sibling workspace switching, host boundary, live activity filter and office checks. This counts as verified delivery. Production acceptance remains in M9 and release approval in M10.

**Target outcome.** A person can see every eligible linked project and workspace across supported hosts, read accurate live activity, switch workspace while preserving project and host identity and use the optional office with the same actions as the list. Stale or foreign activity is excluded or clearly marked. Native thread opening uses the original host, project, workspace, task and agent identity. Filtering, switching, task opening and native opening start no session and write no board.

**Depends on.** None.

**Roles.** Lead coordinator, Dashboard engineer, Host integration engineer, Test and verification engineer, Accessibility reviewer, Product and UX designer.

**Parallel tracks.**
- Track A defines the eligible workspace catalog, host identity and shared stale-activity rule.
- Track B builds picker, filters, workspace switching, office and list action parity.
- Track C adds cross-host collision, stale timestamp, host migration, offline and full native-open payload scenarios.
- Track D records baseline behavior, supported limits and help copy.

**Verified scope.**
- Eligible workspaces include linked projects on supported hosts and exclude background, archiving, archived and projectless entries.
- Search covers project, workspace and branch. The active filter survives clearing the search. Filter counts match the visible eligible scope.
- Live activity is keyed by host and agent. Closed, background and foreign-host sessions never enter local rows. Activity at or beyond the shared staleness threshold is marked stale or unknown.
- Workspace switching keeps the shared project board and changes session scope to the exact workspace. An unavailable shortcut returns to the picker.
- The office is optional. Animation is opt-in, reduced motion is respected and status never depends on motion alone. Every office action has a list or compact equivalent.
- Native opening carries the original identity and never falls back to the currently selected workspace.

**Out of scope.** Cross-project attention inbox, ownership conflict checks, planning, recovery automation and automatic starts.

**Outstanding production hardening.** Tracked in M9.A6. It includes complete native-open payload assertions with negative host and agent controls, stale and foreign activity regression proof, audit gate dispositions that touch M1 and M2, a rehearsed operator decision path for pending receipts keyed per task across all workspaces and release-tree test confirmation. No open M1 implementation item remains for verified delivery.

**Agent backlog.** No open M1 implementation item remains for verified delivery. Outstanding hardening is executable under M9.A6.

**Production acceptance.**
- Every eligible workspace appears once with exact host, project and workspace identity.
- Foreign-host, background, closed and stale activity never appears as current local live activity.
- Search, filters, switching, task opening and native opening start no session and write no board.
- Office actions have non-graphic parity and respect reduced motion.

**Proof package.** Shipped batch proof is recorded in [PROGRESS.md](PROGRESS.md). Production proof under M9 includes:
- Unit and contract tests for eligibility, identity and staleness.
- Browser scenarios for cross-host collision, stale activity, host migration, workspace switching, unavailable shortcut, full native-open payload and reduced motion.
- Recorded desktop and mobile walkthrough with synthetic data and reviewer sign-off.

---

## M2. Task map and handoff draft

**Delivery status.** Verified delivery on main at `0eef59a` (`0eef59a8f95ac4b3f05165eab9b925ba8e317809`). The shipped batch passed map, stale draft, blocked write and lost reply checks. This counts as verified delivery. Production acceptance remains in M9 and release approval in M10.

**Target outcome.** A person can inspect task relationships on a task map and prepare, review, edit, reload and post a structured handoff draft without changing task status or sessions. Map and handoff logic run in the standard Node test suite. Drafts remain safe across task changes, lost replies, read-only boards and proposals awaiting approval.

**Depends on.** M1.

**Roles.** Dashboard engineer, Host integration engineer, Test and verification engineer, Product and UX designer, Accessibility reviewer.

**Parallel tracks.**
- Track A defines task revision checks and comment delivery checks.
- Track B builds map interactions and the handoff draft, review, edit and reload flow.
- Track C adds pure map tests, browser interaction tests and zero-write blocked-board scenarios.
- Track D updates help text and operating guidance.

**Verified scope.**
- The map groups tasks by parent, expands and collapses branches, counts progress over visible and collapsed descendants and flags missing parents, self-links and cycles without changing source relationships.
- Opening a task from the map leaves status and sessions unchanged.
- A handoff draft records the goal in the writer's own words, previous writer state, exact revision, verified checks, blockers, next owner and first action. Unknown fields remain explicitly unknown.
- The draft stays bound to its task. The exact comment is reviewed before posting. The full note fits the documented character limit. The credential helper flags common patterns and remains a helper.
- Read-only boards and proposals block posting. Posting requires an explicit action and leaves task status and sessions unchanged.
- If the task changes while a draft is open, the draft reloads the same task, keeps answers and clears the prior review. A lost reply is checked against recent comments before retry. A matching note prevents a second copy. A missing match is reported as unconfirmed and leaves the delivery on hold.

**Out of scope.** Handoff takeover approval, quota-triggered handoff, supervisor review and shipping decisions.

**Outstanding production hardening.** Tracked in M9.A6. It includes a pure task map module that Node tests load without a browser runtime import, parsed timestamp comparison for mixed-precision ISO values, complete native-open payload assertions, stale and foreign activity regression proof, audit finding dispositions, a rehearsed operator decision path for pending receipts keyed per task across all workspaces and release-tree test confirmation. No open M2 implementation item remains for verified delivery.

**Agent backlog.** No open M2 implementation item remains for verified delivery. Outstanding hardening is executable under M9.A6.

**Production acceptance.**
- The map represents parent and descendant relationships and flags invalid links without modifying them. Opening a task leaves status and sessions unchanged.
- Handoff posting requires review, respects read-only and proposal guards and never changes status or sessions.
- A task change requires reload and new review. Lost reply checks never duplicate a comment and never treat a missing match as failure proof.
- Map and handoff logic are covered by standard Node tests and browser scenarios.

**Proof package.** Shipped batch proof is recorded in [PROGRESS.md](PROGRESS.md). Production proof under M9 includes:
- Node test output for map graph logic and timestamp ordering.
- Browser scenarios for map interaction, handoff lifecycle, task change, blocked boards and lost replies.
- Zero-write and zero-start assertions plus documentation review.

---

## M3. Current-host cross-project attention inbox

**Target outcome.** One read-only attention inbox shows permission requests and errors across all eligible linked projects on the current host. Every item shows exact host, project, workspace, agent and thread context and opens Paseo for a human decision. Inbox contents are independent of project search or workspace selection. Team Kit never resolves an item, writes a board or starts a session from the inbox. Cross-host aggregation, quota events and ownership status are separate later enhancements.

**Depends on.** M1, M2. M3 can ship immediately after M2 without waiting for M5.

**Roles.** Dashboard engineer, Host integration engineer, Test and verification engineer, Product and UX designer, Accessibility reviewer, Security and privacy reviewer.

**Parallel tracks.**
- Track A defines current-host attention events, deduplication and host reachability.
- Track B builds the inbox, grouping, filters, identity display and native open action.
- Track C adds foreign-host exclusion, stale aging, duplicate events, offline, project scope, search independence and full payload scenarios.
- Track D writes privacy and decision guidance.

**Scoped work.**
- Inbox scope is the unfiltered set of eligible linked projects and workspaces on the current host. Project filters may narrow the display, while total counts and source coverage remain accurate.
- Sources are permission requests and agent errors. Foreign-host, background, archived, closed, removed and projectless sessions are excluded.
- Live state is keyed by host, project, workspace and agent. Shared staleness rules apply. Duplicate events collapse by stable event identity.
- Offline state or an unreachable host does not leave stale live items presented as current. Reconnect refreshes items and removes resolved, removed or stale entries.
- Each item displays its reason, host, project, workspace, agent, task and thread context, last activity and stale or unknown marker. Missing thread information is shown as unavailable.
- Native opening passes the original host and agent identity and uses the item's own project, workspace and task context where the API supports it. It never falls back to the currently selected workspace.
- The inbox has no approve, resolve, retry, start or dismiss-as-resolved action. Decision guidance points to Paseo. Board comments are read-only context.

**Out of scope.** Cross-host aggregation is a later enhancement only if host APIs support it. Quota-exhaustion attention is M7 scope. Ownership and checkout conflict status is M5 scope. Automated handoff, automated scheduling and permission decisions inside Team Kit are out of scope.

**Agent backlog.**

- **M3.A1 Current-host attention event contract and aggregation** — Owner: Host integration engineer.
  - Work: Define a normalized event with source, reason, timestamp, host, project, workspace, agent, task, thread, task revision, deduplication key and host reachability. Accept permission and error events only from eligible linked projects on the current host.
  - Done when: Identical workspace or agent identifiers on different projects remain distinct, duplicate events collapse, stale events age according to source rules and foreign-host, background and projectless events are excluded.
  - Proof: Contract tests for identity, project scoping, deduplication, staleness and exclusion plus synthetic permission and error fixtures.

- **M3.A2 Inbox state and offline behavior** — Owner: Dashboard engineer.
  - Work: Key subscriptions and records by host, project, workspace and agent. Handle project scope, workspace removal, closed or background sessions, offline state, reconnect, stale removal and duplicate delivery.
  - Done when: Removed and background sessions disappear, reconnect refreshes without duplicates, offline state never presents stale live attention as current and another host never enters the current host inbox.
  - Proof: Browser scenarios for project scope, removed session, duplicate events, offline, reconnect and stale removal.

- **M3.A3 Cross-project inbox view and identity display** — Owner: Product and UX designer with Dashboard engineer.
  - Work: Build the inbox separate from workspace search. Group by project. Show reason, location, task and thread context and stale markers. Provide display filters without hiding items from total coverage.
  - Done when: An active project search never hides inbox items, every item shows its full identity and no resolve or start controls exist.
  - Proof: Browser scenario with a search term that matches no inbox project while all inbox items remain visible, a two-project scenario with overlapping names, accessibility review and zero-write assertions.

- **M3.A4 Native thread opening with exact identity** — Owner: Dashboard engineer.
  - Work: Open the original native thread with its original host, project, workspace and agent identity. Show unavailable state when thread identity is missing. Keep project, workspace and task context in the action payload where supported.
  - Done when: An item opens the exact affected thread, missing identity never falls back to the current selection and navigation triggers zero starts and zero writes.
  - Proof: Browser fixture records the full payload, a negative control with a swapped host or agent fails and navigation triggers zero starts and zero writes.

- **M3.A5 Inbox proof and privacy copy** — Owner: Test and verification engineer with Security and privacy reviewer.
  - Work: Add regression scenarios for permission and error items across projects, overlapping names, stale timestamps, duplicate events, removed and background sessions, offline, reconnect and zero writes. Verify items contain no prompts, transcripts or private paths. Write decision guidance that points to Paseo.
  - Done when: All scenarios pass, privacy review finds no shared-view leak and copy makes the human decision location clear.
  - Proof: Test summary, privacy review and synthetic screenshots.

**Acceptance.**
- Inbox includes every permission request and error from eligible linked projects on the current host and excludes foreign-host, background, archived, closed, removed and projectless scope.
- Search, workspace selection and office state do not change inbox contents.
- Native opening uses exact original identity and never starts a session or writes a board.
- Stale or offline items are marked or hidden and cannot remain actionable as current.
- No item can be resolved inside Team Kit.

**Proof package.**
- Contract tests for event identity, deduplication, staleness and current-host scope.
- Browser scenarios for foreign-host exclusion, project scope, overlapping names, duplicate events, removed sessions, offline, reconnect and full native-open payload.
- Negative controls, accessibility review and privacy review.

---

## M4. Onboarding and accessible design

**Target outcome.** A first-time user reaches a previewed assignment and understands where the session lives and how to follow it. Every core action works with keyboard, screen reader and reduced motion, without office graphics and across supported desktop and mobile widths. Onboarding reflects verified host, board and task state and starts nothing.

**Depends on.** M1. Runs alongside M2 through M8.

**Roles.** Product and UX designer, Accessibility reviewer, Dashboard engineer, Test and verification engineer, Security and privacy reviewer.

**Parallel tracks.**
- Track B builds onboarding, accessible primitives and non-graphic parity.
- Track C adds keyboard, focus, screen-reader, reduced-motion and width scenarios.
- Track D writes help topics, privacy guidance and operating instructions.
- Track A exposes the host and board state onboarding needs without adding new write paths.

**Scoped work.**
- The first-run path explains host and project readiness, board linking, workspace choice, task creation or selection, assignment preview, manual start, native thread location, linking an existing thread, offline behavior and privacy expectations.
- Onboarding may be skipped and resumed. Completion reflects verified host, board and task state. Local clicks alone do not mark a step complete.
- Shared controls cover buttons, links, dialogs and forms with accessible names, descriptions, focus visibility, focus trap and restore, keyboard activation and status announcements.
- Contrast, touch targets, reading order and responsive layouts cover supported desktop and mobile widths.
- Office and list views share actions. Reduced motion removes nonessential animation. Status is never communicated by motion alone.
- Error and empty states explain unavailable workspace, missing or read-only board, offline host, blocked start, stale activity and uncertain delivery with a safe next step.
- Help and privacy text match actual behavior and warn that people with host access can read board data.

**Out of scope.** New assignment capabilities, ownership conflict resolution, planning and shipping approval.

**Agent backlog.**

- **M4.A1 First-run onboarding flow** — Owner: Product and UX designer with Dashboard engineer.
  - Work: Build a skippable and resumable path from host readiness through workspace selection, task creation or selection, preview and first native thread open. Reflect verified state and keep starts manual.
  - Done when: A new user reaches preview and explicit start without a hidden step and no step starts a session or writes a board on its own.
  - Proof: Browser walkthrough from an empty synthetic state with zero-start and zero-write assertions plus reviewer checklist.

- **M4.A2 Accessible primitives and focus model** — Owner: Dashboard engineer with Accessibility reviewer.
  - Work: Build shared accessible controls, dialogs, forms and status announcements with focus order, focus trap and focus restore for current and new views.
  - Done when: Core M1 and M2 actions work keyboard-only and pass a screen-reader smoke check with no lost focus, and M3 inbox controls meet the same bar as M3 ships.
  - Proof: Keyboard script, accessibility scan and reviewer notes.

- **M4.A3 Motion and non-graphic parity** — Owner: Product and UX designer with Dashboard engineer.
  - Work: Confirm office and list parity, opt-in animation, reduced-motion behavior and status text that does not depend on motion.
  - Done when: Every office action exists in the compact or list view, reduced motion removes nonessential motion and no action requires graphics.
  - Proof: Reduced-motion browser scenario, parity matrix and accessibility sign-off.

- **M4.A4 Responsive layout and error-state coverage** — Owner: Dashboard engineer with Test and verification engineer.
  - Work: Cover supported desktop and mobile widths plus empty, loading, offline, read-only, unavailable and error states. Check long names and focus behavior.
  - Done when: Primary actions remain visible and reachable at supported widths and every error state offers a safe next step.
  - Proof: Browser runs at supported widths with synthetic screenshots and focus checks.

- **M4.A5 Help, privacy notice and permission guidance** — Owner: Product and UX designer with Security and privacy reviewer.
  - Work: Write help topics for onboarding, workspace choice, preview, permissions, native decisions, offline behavior and private data handling.
  - Done when: Labels and documentation match, users know where secrets and private evidence belong and permission decisions point to Paseo.
  - Proof: Documentation review, label and link check and privacy review.

**Acceptance.**
- A first-time user reaches preview and can explain where the session runs before choosing start.
- Core actions are keyboard and screen-reader usable, reduced motion works, no action requires graphics and supported mobile widths remain usable.
- Onboarding completion reflects verified host, board and task state and starts nothing.
- Help and privacy text match observed behavior.

**Proof package.**
- Onboarding browser walkthrough with synthetic empty state.
- Keyboard, screen-reader, reduced-motion and width matrix.
- Accessibility scan, synthetic screenshots and documentation review.

---

## M5. Ownership and checkout isolation

**Target outcome.** Every active task records one writer with host, project, workspace, thread and task revision. Shared or unknown checkout paths are detected before parallel writing. Reviewers inspect without taking the writer checkout. Start receipts are keyed per task across all workspaces. Uncertain starts stay on hold and cannot create a second Team Kit worker. Board writes and starts require a writable board and a deliberate action.

**Depends on.** M2.

**Roles.** Host integration engineer, Dashboard engineer, Product and UX designer, Test and verification engineer, Security and privacy reviewer.

**Parallel tracks.**
- Track A defines ownership, path comparison, approval references and start receipts.
- Track B builds owner and reviewer display, conflict preview and safe resolution choices.
- Track C adds shared-path, duplicate-start, retry, read-only and proposal scenarios.
- Track D documents writer, reviewer and recovery operations.

**Scoped work.**
- The ownership record stores task key, board and project, task revision, writer role, host, workspace, thread, reviewer identity and state. Simultaneous runs remain distinct even on the same provider.
- One active writer is allowed per task. A reviewer uses a separate context and does not take the writer checkout.
- Before parallel writing, compare host-reported checkout paths. Same path or unknown path blocks parallel start until a person chooses a separate workspace, sequences work or records an explicit resolution. Path comparison never guesses an unreported path.
- Start requests use a pending receipt keyed per task across all workspaces. A double click, retry or interrupted response in any workspace cannot create a second Team Kit worker until attachment is confirmed or the uncertain delivery is resolved by a person.
- A matching thread can be linked to clear an uncertain start. An unresolved delivery stays on hold. Team Kit documents that it cannot prevent independent launches outside the plugin.
- Board writes require a writable board and an explicit user action. Proposals awaiting approval and read-only boards remain read-only on both client and server paths.
- A board status change never stops a session. Native Paseo controls remain the place to pause, resume or stop work. Team Kit never grants permissions. Any recorded approval references the exact action and task revision.
- Shared views show allowed ownership metadata and exclude private prompts, credentials and raw transcripts.

**Out of scope.** Automatic conflict resolution, automatic scheduling, permission decisions inside Team Kit and automatic worker replacement.

**Agent backlog.**

- **M5.A1 Ownership and assignment record** — Owner: Host integration engineer with Dashboard engineer.
  - Work: Define and validate the ownership record, one-writer rule, reviewer identity, task revision, stale and unlinked markers and allowed shared metadata.
  - Done when: A second active writer is rejected before start, same-provider simultaneous runs remain distinct and a board status change sends no stop call.
  - Proof: Contract tests for ownership validation and conflict plus a browser scenario showing owner and reviewer with zero stop calls.

- **M5.A2 Checkout path comparison and conflict preview** — Owner: Host integration engineer.
  - Work: Compare host-reported checkout paths for the current writer and a candidate assignment. Handle same workspace, different workspaces sharing a path, separate paths and unknown paths. Show the conflict in preview with safe choices.
  - Done when: A shared or unknown path blocks parallel start until a person resolves it and separate paths pass.
  - Proof: Unit tests for all path cases and a browser conflict scenario with zero starts.

- **M5.A3 Start receipt and uncertain-launch guard** — Owner: Host integration engineer with Test and verification engineer.
  - Work: Keep a pending receipt keyed per task across all workspaces, block duplicate Team Kit starts until attachment is confirmed, support explicit linking of an existing thread and keep uncertain deliveries on hold.
  - Done when: Double clicks, retries and interrupted responses in any workspace create at most one Team Kit worker and unresolved deliveries stay held.
  - Proof: Integration and browser scenarios for double click, lost response, retry, cross-workspace retry, matching thread link and zero second starts.

- **M5.A4 Read-only and proposal write guards** — Owner: Dashboard engineer with Test and verification engineer.
  - Work: Enforce writable board and deliberate action for every mutation and start on client and server paths. Keep proposals read-only and explain blocked actions.
  - Done when: Blocked states reject mutations and starts with no optimistic success claim.
  - Proof: Browser and contract scenarios assert zero writes and zero starts under read-only and proposal states.

- **M5.A5 Ownership operations and privacy review** — Owner: Product and UX designer with Security and privacy reviewer.
  - Work: Document writer and reviewer flow, conflict resolution choices, approval reference rules and shared-view metadata limits.
  - Done when: Documentation matches behavior, reviewer workflow avoids the writer checkout and privacy review finds no private data in shared views.
  - Proof: Documentation review, privacy review and browser walkthrough.

**Acceptance.**
- Every active task has one writer identity and a separate reviewer context.
- Shared or unknown checkout paths prevent parallel writing until a person resolves the conflict.
- A pending start receipt is keyed per task across all workspaces, Team Kit start and retry cannot create a second worker in any workspace and uncertain deliveries stay held.
- Board status changes never stop sessions and read-only or proposal states block writes and starts.
- Approvals reference the exact action and task revision.

**Proof package.**
- Contract tests for ownership, path comparison, write guards, approvals and cross-workspace receipt scope.
- Browser scenarios for shared paths, duplicate starts, retries, cross-workspace retry, thread linking, read-only boards and proposals.
- Privacy review and operating guide review.

---

## M6. Planning and reusable team practices

**Target outcome.** A person starts from a goal and receives an editable plan with tasks, dependencies, required skills, acceptance checks and visible unknowns. Reusable role and workspace practices guide prompts across projects without enforcing permissions or starting work. Capacity, quota and cost remain M7 scope.

**Depends on.** M2, M5.

**Roles.** Product and UX designer, Host integration engineer, Dashboard engineer, Test and verification engineer, Accessibility reviewer.

**Parallel tracks.**
- Track A defines plan, dependency and practice contracts.
- Track B builds goal intake, plan editing, confirmation and preview integration.
- Track C adds cycle, missing acceptance, unknown value, prompt snapshot and zero-start tests.
- Track D documents role playbooks and reusable workspace practices.

**Scoped work.**
- A person can write or edit a goal brief. A plan may be entered by a person or drafted by an explicitly previewed and manually started planning agent. No planning step starts a worker silently.
- The plan lists tasks, dependencies, required skills, acceptance checks, proposed role, proposed provider, model, workspace and unknown values.
- Validation flags cycles, missing dependencies, missing acceptance checks and missing owners.
- A person can edit and confirm a plan. Confirmation records a plan revision and starts no session and writes no board.
- Dependency order is visible in preview. Editing or confirming a plan grants no permission to run it. Manual start is the default. Managed execution requires a separate preview and explicit approval.
- Reusable role practices cover discover, design, build, verify, launch and maintain with expected outcomes, checks, handoff expectations and stop conditions. Roles guide instructions and do not enforce permissions.
- Workspace practices include one main workspace per project, adding a workspace for separate context, comparing checkout paths before parallel writing, one writer per task, separate reviewer context, manual or managed assignment preview, checkpoint handoff, privacy, evidence and non-graphic parity.
- Practices are reusable across projects, editable per project and visible in the assignment prompt preview.

**Out of scope.** Capacity, quota and cost display are M7 scope. Unbounded scheduling, automatic role selection and permission enforcement through roles are out of scope.

**Agent backlog.**

- **M6.A1 Plan schema and validation** — Owner: Host integration engineer.
  - Work: Define the goal and plan schema with tasks, dependencies, skills, acceptance checks, proposed roles and agents, workspace choices and unknown values. Validate invalid plans.
  - Done when: Cycles, missing dependencies, missing acceptance checks and missing owners are flagged and an invalid plan cannot be confirmed.
  - Proof: Unit tests for cycle, missing dependency, missing acceptance, unknown values and invalid plans plus contract snapshots.

- **M6.A2 Plan authoring and confirmation view** — Owner: Product and UX designer with Dashboard engineer.
  - Work: Build editable goal brief and plan views showing order, dependencies, skills, acceptance checks and unknowns. Add confirm and edit actions.
  - Done when: A person can edit and confirm a plan revision with zero starts and zero board writes.
  - Proof: Browser scenario for create, edit and confirm with accessible labels and zero-start assertions.

- **M6.A3 Plan-to-preview assignment handoff** — Owner: Dashboard engineer.
  - Work: Connect a plan task to the existing assignment preview with provider, model, workspace, directory, full prompt, role practice, dependency state, acceptance check and ownership conflict state.
  - Done when: Preview matches the confirmed plan revision and practice text, unresolved fields remain visible and only an explicit start action requests a session.
  - Proof: Browser scenario for plan edit, preview refresh and manual start, plus zero-start checks before start.

- **M6.A4 Reusable role and workspace practice library** — Owner: Product and UX designer with Dashboard engineer.
  - Work: Add versioned practice sets for the six roles and workspace operating practices. Allow project-level selection and editing and show the exact instructions in prompt preview.
  - Done when: Practices are reusable across projects, prompt preview shows the selected version and copy states that roles do not grant permissions.
  - Proof: Unit and browser tests for practice selection and prompt text plus documentation review.

- **M6.A5 Planning proof and limits** — Owner: Test and verification engineer.
  - Work: Add scenarios for plan editing, cycle detection, unknown values, no automatic starts, practice reuse and permission boundary copy.
  - Done when: All scenarios pass and documentation states that automatic scheduling, role selection and refill remain off.
  - Proof: Test summary and documentation review.

**Acceptance.**
- A goal produces an editable plan with tasks, dependencies, skills, acceptance checks and visible unknowns.
- Confirming a plan or practice starts no session and writes no board.
- Every assignment must appear in the approved preview. Test manual start and opt-in managed execution separately. Changed scope, pending receipts, conflicting writers and stop requests must prevent further dispatch.
- Practices are reusable across projects, visible in prompt preview and do not enforce permissions.

**Proof package.**
- Plan validation unit tests and practice prompt snapshots.
- Browser scenarios for plan authoring, editing, confirmation and preview with zero-start assertions.
- Documentation review of role and workspace practices.

---

## M7. Capacity and recovery

**Target outcome.** Capacity, quota and recovery states show only supported host reports without forecasts. Cross-host views appear only where supported host APIs provide them. When quota runs out, the host goes offline or a delivery is uncertain, work keeps its last verified checkpoint, names unfinished work, prepares a handoff for approval and waits for a person to confirm the previous writer stopped before any new owner starts.

**Depends on.** M2, M3, M5, M6.

**Roles.** Host integration engineer, Dashboard engineer, Product and UX designer, Test and verification engineer, Security and privacy reviewer.

**Parallel tracks.**
- Track A defines capacity, quota, checkpoint and recovery-state contracts.
- Track B builds capacity display, quota attention items, offline and reconnect states and takeover guard UI.
- Track C adds offline, reconnect, duplicate event, quota, lost reply and duplicate-start scenarios.
- Track D writes the recovery runbook and operator guidance.

**Scoped work.**
- Capacity and usage come only from supported host reports. Show the lowest supported remaining value, provider, model, report time, interval and source. Missing or stale reports show unknown. Cross-host aggregation appears only where supported host reports exist, and unsupported hosts show unknown or are excluded rather than inferred. Account-specific limits point to the native usage surface.
- No forecast, inferred limit or estimated cost appears. Cost appears only where the host reports it. Provider, model and seat choices stay reviewable.
- Quota exhaustion from the host publishes one attention event to the current-host M3 inbox, shows the reset time when available and names unfinished work.
- The last verified checkpoint records the task revision, checks verified, blockers and unfinished work. It is attached to task history without transferring session control.
- A handoff for takeover uses the M2 draft. A person approves it. The new owner is recorded only after host state or operator evidence confirms the previous writer stopped. An active writer or unknown stop state keeps the handoff on hold.
- Offline and reconnect behavior hides or marks stale live data, keeps an open draft bound to its task, refreshes on reconnect, shows changed goals and clears the prior review.
- Lost replies use recent-comment checks. A matching note prevents a second copy. A missing match stays unconfirmed. Uncertain deliveries remain on hold.
- Duplicate events and stale subscriptions do not create duplicate rows, duplicate handoffs or second workers. Automatic refill remains off.

**Out of scope.** Provider billing, account limit changes, automatic takeover, automatic retries and automatic handoff acceptance.

**Agent backlog.**

- **M7.A1 Capacity and usage adapter** — Owner: Host integration engineer.
  - Work: Normalize supported host reports into provider, model, remaining value, reset time, report time, interval and source. Display the lowest supported remaining value and unknown states. Reject inferred and forecast values. Mark unsupported cross-host values unknown rather than inferred.
  - Done when: Reported values appear with source and time, missing or stale reports show unknown, unsupported cross-host values remain unknown, account-specific limits point to native usage and no forecast is generated.
  - Proof: Contract tests for reported, missing, stale, mixed-interval and unsupported cross-host data plus browser snapshot review.

- **M7.A2 Quota exhaustion and checkpoint record** — Owner: Host integration engineer with Dashboard engineer.
  - Work: Detect quota exhaustion from the host signal, record reset time when present, attach the last verified checkpoint and unfinished work to the task revision and publish one current-host M3 attention event.
  - Done when: The quota item appears once in the inbox, checkpoint data is tied to the revision, missing reset shows unknown and no automatic handoff or start occurs.
  - Proof: Contract and browser scenarios with quota fixture, duplicate event and inbox assertion.

- **M7.A3 Recovery state and offline draft binding** — Owner: Dashboard engineer.
  - Work: Handle host offline, reconnect, stale subscriptions, duplicate events, task changes during a draft and uncertain delivery. Keep drafts bound to their task and refresh on reconnect.
  - Done when: Stale live data is hidden or marked, drafts stay bound, changed tasks show the new goal, prior review is cleared and no duplicate rows or workers appear.
  - Proof: Browser scenarios for offline, reconnect, task change, duplicate event and stale subscription.

- **M7.A4 Handoff takeover guard** — Owner: Dashboard engineer with Host integration engineer.
  - Work: Require human approval and confirmed previous writer stop before recording a new owner. Keep active or unknown stop states and uncertain deliveries on hold.
  - Done when: No takeover occurs while the writer is active or stop state is unknown and a confirmed stopped writer with an approved handoff records the next owner and first action without changing sessions.
  - Proof: Contract and browser scenarios for active writer, unknown stop state, confirmed stop and zero starts.

- **M7.A5 Recovery tests and runbook** — Owner: Test and verification engineer with Product and UX designer.
  - Work: Cover offline, reconnect, duplicate events, quota exhaustion, interrupted start, lost reply, double click and second-worker prevention. Document operator recovery steps and hold states.
  - Done when: All scenarios pass and the runbook matches visible states and actions.
  - Proof: Test summary, redacted scenario records and documentation review.

**Acceptance.**
- Capacity and usage show only supported reports with source, time and interval, unknown values remain visible and no forecast appears.
- Quota exhaustion appears in the inbox with checkpoint, unfinished work and reset time when available.
- Offline and reconnect never present stale live data as current, drafts remain bound and changed tasks clear the prior review.
- No takeover or new Team Kit start occurs while the previous writer stop or delivery is unconfirmed.

**Proof package.**
- Capacity and quota adapter contract tests.
- Browser scenarios for offline, reconnect, duplicate events, stale subscriptions, quota inbox and takeover guard.
- Recovery runbook review and redacted scenario evidence.

---

## M8. Evidence and shipping

**Target outcome.** Each supervised batch receives independent review from a supervisor who did not write the batch. Model diversity is preferred where available and useful, and same-model review is allowed when the reviewer is independent. Findings go to the writer with concrete locations, severity and suggested fixes. The supervisor verifies the result and reports per batch what passes, what changed and what remains unverified. Evidence ties goals to diffs, tests, screenshots, revisions and open issues. A person approves shipping from a readiness review and rollback plan. Release records and maintenance follow-through preserve task history.

**Depends on.** M2, M5, M6, M7.

**Roles.** Product and UX designer, Host integration engineer, Dashboard engineer, Supervisor reviewer, Test and verification engineer, Security and privacy reviewer, Human operator.

**Parallel tracks.**
- Track A defines supervisor review, evidence bundle, approval and release record contracts.
- Track B builds review findings, evidence review, readiness and rollback views and maintenance links.
- Track C adds reviewer independence, model-diversity recording, read-only supervisor, revision mismatch, approval gate and privacy scenarios.
- Track D writes review, shipping and maintenance guidance.

**Scoped work.**
- Each supervised batch records batch goals, writer model, supervisor model, reviewer independence, findings, writer fixes, verification result and changed or unverified items.
- The supervisor is independent of the writer: a separate reviewer session that did not author the batch. The supervisor reads current files and batch goals and makes no changes. Model diversity is preferred where available and useful. Same-model review is allowed when the reviewer is independent and the model choice is recorded.
- Findings include concrete location, severity and suggested fix. The writer addresses them in the writer checkout. The supervisor verifies against the same goals. A batch is not marked verified from a finished turn alone.
- Evidence bundles include goal, diff summary, test results, screenshots where relevant, the exact revision covered and unresolved issues. Evidence with a mismatched revision cannot support a ready decision.
- Evidence and review history stay with the task. Prompts, credentials, raw transcripts and private paths stay out of shared evidence.
- Launch readiness review and rollback plan are drafted from current evidence and unresolved issues. A person approves the ship for a specific task revision and evidence bundle. A revision change invalidates the prior approval.
- Team Kit records the ship decision, supported scope, checks actually performed and rollback reference. Deployment execution stays with the host or release tooling.
- Release records list proven scope, known limits and checks performed. Maintenance follow-ups stay linked to the same task history across workspaces.

**Out of scope.** Automatic merge, automatic deploy, automatic batch approval, supervisor write access and permission decisions inside Team Kit.

**Agent backlog.**

- **M8.A1 Supervisor review record and independence check** — Owner: Host integration engineer with Supervisor reviewer.
  - Work: Define the batch review record, validate that the supervisor did not write the batch, record writer and supervisor models, and enforce read-only supervisor behavior and per-batch findings, fixes and verification results.
  - Done when: A writer cannot verify its own batch, supervisor review changes no files, each batch report lists passes, changes and unverified items and writer and supervisor models are recorded with model diversity preferred where available.
  - Proof: Contract tests for self-review rejection, read-only guard and model recording plus browser scenario for findings, writer fix and verification.

- **M8.A2 Findings delivery and writer follow-up loop** — Owner: Dashboard engineer.
  - Work: Deliver findings with location, severity and suggested fix to the writer. Track resolution and supervisor recheck. Keep unresolved findings visible.
  - Done when: A writer cannot mark its own batch passed, unresolved findings block verified state and delivery uncertainty follows the M2 and M7 hold rules.
  - Proof: Browser scenario for finding to fix to verification, blocked self-approval and zero automatic starts.

- **M8.A3 Evidence bundle and revision binding** — Owner: Host integration engineer with Dashboard engineer.
  - Work: Attach goal, diff summary, tests, screenshots, revision and open issues. Validate revision against the task and current evidence. Apply privacy checks.
  - Done when: Mismatched revision evidence is flagged and cannot support a ready decision, shared evidence contains no private data and history stays with the task.
  - Proof: Contract and browser tests for revision mismatch, evidence display and privacy checks.

- **M8.A4 Readiness, rollback and ship approval** — Owner: Product and UX designer with Dashboard engineer and Human operator.
  - Work: Draft readiness review and rollback plan from evidence. Require explicit human approval tied to task revision and evidence bundle. Record the decision and supported scope.
  - Done when: No ready or ship record exists without approval, a revision change invalidates approval, the rollback plan is present and no deployment call is made by Team Kit.
  - Proof: Browser scenario for approval gate, revision change invalidation and zero deployment calls.

- **M8.A5 Release record and maintenance follow-through** — Owner: Host integration engineer with Release maintainer.
  - Work: Record release scope, checks performed, known limits, rollback reference and linked follow-up work. Keep maintenance history with the same task across workspaces.
  - Done when: The release record matches evidence, follow-ups retain cross-workspace task history and no unverified claim appears.
  - Proof: Contract and browser scenario for release record and maintenance link plus documentation review.

**Acceptance.**
- Batch verification requires an independent supervisor who did not write the batch, read-only review, addressed findings and a per-batch verification report. Model diversity is preferred and recorded where available.
- Evidence is tied to the revision it covers, mismatched revision blocks a ready decision and privacy is preserved.
- Ship approval requires a person, a readiness review and a rollback plan, and a revision change invalidates approval.
- Release and maintenance history stays with the task across workspaces.

**Proof package.**
- Contract tests for reviewer independence, model recording, evidence revision binding, approval and release records.
- Browser scenarios for findings and fixes, self-approval block, revision mismatch, approval gate and maintenance follow-through.
- Privacy review and documentation review.

---

## M9. Live reliability and privacy verification

**Target outcome.** Production claims are verified on real supported hosts and clients through supervised work across multiple projects and workspaces. Reliability, privacy, accessibility, ownership, recovery and evidence scenarios have recorded pass results. Known limits and remaining defects are explicit.

**Depends on.** M1 through M8.

**Roles.** Lead coordinator, Test and verification engineer, Security and privacy reviewer, Accessibility reviewer, Release maintainer, Host integration engineer, Supervisor reviewer, Human operator.

**Parallel tracks.**
- Track A runs live host and recovery scenarios.
- Track B runs desktop and mobile client checks.
- Track C runs privacy, security and accessibility audits.
- Track D assembles the evidence index and readiness record.

**Scoped work.**
- The environment matrix covers supported Paseo and Tasks versions, macOS and Linux hosts, desktop and mobile clients, online and offline states, read-only and proposal boards and multiple linked projects, hosts and workspaces. Cross-host features are tested only where supported host APIs provide them.
- Live supervised scenarios cover first assignment, project and workspace switching, office and list parity, task map and handoff, current-host cross-project attention inbox with exact identity opening, ownership conflict on a shared path, duplicate start and retry, offline and reconnect, quota exhaustion with checkpoint and handoff, supervisor review, evidence revision mismatch, ship approval and maintenance follow-up.
- Reliability checks cover duplicate events, stale subscriptions, missing permissions, interrupted starts, lost replies, task changes during drafts, host migration and second-worker prevention.
- M1 and M2 hardening under M9.A6 covers native-open payload assertions with negative controls, stale and foreign activity regression proof, pure task map module and parsed timestamp comparison, audit finding dispositions, pending-receipt operator procedure and release-tree test confirmation.
- The privacy audit covers data inventory, least privilege, shared views, board comments, logs, telemetry, fixtures and screenshots. Attempts to leak credentials, prompts, raw transcripts and private paths are recorded. Shared artifacts use synthetic or approved redacted data.
- Accessibility checks cover keyboard, screen reader, reduced motion, non-graphic parity, responsive widths and error states.
- Blocking findings are fixed in their owning milestone and proof is rerun. High-severity privacy, duplicate-worker, ownership or data-loss findings block acceptance.

**Out of scope.** New product capabilities, release packaging and post-release maintenance.

**Agent backlog.**

- **M9.A1 Verification environment and data plan** — Owner: Test and verification engineer with Security and privacy reviewer.
  - Work: Define the supported environment matrix, supervised test projects and boards, synthetic or redacted data rules, cleanup steps and operator responsibilities.
  - Done when: The matrix is approved, test data contains no real secrets or private evidence and every scenario has an owner and expected result.
  - Proof: Approved verification plan and redacted environment inventory.

- **M9.A2 Live reliability and recovery scenarios** — Owner: Test and verification engineer with Host integration engineer and Human operator.
  - Work: Run end-to-end supervised scenarios across projects and workspaces. Cover current-host cross-project inbox with exact identity opening, offline and reconnect, duplicate events, missing permissions, quota exhaustion, interrupted starts, shared path conflicts, double click, lost replies and task changes.
  - Done when: All blocking scenarios pass after fixes, no duplicate workers appear, stale live data is not presented as current, uncertain deliveries stay held and inbox opening triggers zero writes and zero starts.
  - Proof: Redacted scenario records, expected and observed results, defect links and rerun results.

- **M9.A3 Privacy and security audit** — Owner: Security and privacy reviewer.
  - Work: Inspect data flows, shared views, board comments, logs, fixtures and screenshots. Run leakage attempts for credentials, prompts, raw transcripts and private paths.
  - Done when: No unresolved high-severity leak remains, redaction controls are verified and residual risks are documented with owners.
  - Proof: Audit checklist, redacted evidence and reviewer sign-off.

- **M9.A4 Accessibility and client matrix** — Owner: Accessibility reviewer with Test and verification engineer.
  - Work: Verify keyboard, screen reader, reduced motion, non-graphic parity, desktop and mobile widths and error states on supported clients.
  - Done when: Core actions pass on supported clients and widths and remaining issues have owners and documented limits.
  - Proof: Accessibility checklist, scan output, manual notes and synthetic screenshots.

- **M9.A5 Production readiness review** — Owner: Lead coordinator with Release maintainer and Supervisor reviewer.
  - Work: Consolidate proof, compare every claim with observed evidence, list known limits and open defects and record the readiness decision.
  - Done when: Every milestone acceptance has proof, claims match observed scope, known limits are documented in the release plan and blockers have owners.
  - Proof: Signed readiness record with evidence index, open defect list and decision.

- **M9.A6 M1 and M2 production hardening** — Owner: Test and verification engineer with Dashboard engineer and Host integration engineer.
  - Work: Close verified-delivery hardening gaps from the M1 and M2 batches. Add complete native-open payload assertions including host, project, workspace, task context and agent with negative controls. Add stale and foreign activity regression proof. Extract task map graph logic so Node tests load without browser runtime imports and compare parsed timestamps for mixed-precision ISO values. Record dispositions for audit findings F1 through F5. Rehearse an operator procedure for pending receipts keyed per task across all workspaces and confirm the release tree passes typecheck and tests.
  - Done when: Negative host and agent controls fail as expected, stale and foreign activity never appears current, map tests run in the standard Node suite and mixed-precision timestamps order correctly, every audit finding has a disposition and pending-receipt recovery has a rehearsed decision path.
  - Proof: Regression run, negative controls, map test output, audit disposition record and redacted recovery rehearsal notes.

**Acceptance.**
- Real supervised multi-project scenarios pass on the supported environment matrix with recorded proof.
- No unresolved high-severity privacy, duplicate-worker, ownership or data-loss defect remains.
- Accessibility and non-graphic parity are verified on supported desktop and mobile clients.
- M1 and M2 production hardening items under M9.A6 are verified and audit findings have recorded dispositions.
- Every production claim maps to observed evidence and known limits are explicit.

**Proof package.**
- Approved environment matrix and redacted live scenario results.
- Privacy and security audit with sign-off.
- Accessibility checklist and client matrix results.
- M1 and M2 hardening regression output, negative controls, audit disposition record and redacted pending-receipt rehearsal notes.
- Production readiness record with evidence index and known limits.

---

## M10. Release and maintenance

**Target outcome.** Team Kit is released and maintained with proven supported scope, clean install, upgrade and rollback, explicit known limits, compatibility checks and a repeatable maintenance loop. Users can adopt it safely, recover from failed updates and follow fixes through the same task history.

**Depends on.** M9.

**Roles.** Release maintainer, Host integration engineer, Dashboard engineer, Test and verification engineer, Security and privacy reviewer, Product and UX designer, Lead coordinator, Supervisor reviewer.

**Parallel tracks.**
- Track A verifies packaging, compatibility, upgrade and rollback.
- Track B writes release notes, help updates and known limits.
- Track C runs post-release smoke verification.
- Track D runs maintenance intake, triage and regression follow-through.

**Scoped work.**
- The versioned plugin package contains only intended runtime files and matches manifest compatibility requirements for tested Paseo and Tasks versions.
- Installation, upgrade from the previous supported version and rollback are documented and rehearsed. Board links, ownership records, open drafts and pending start receipts remain safe and no duplicate worker appears.
- The release record lists supported scope, checks actually performed, known limits, privacy and accessibility notes and migration notes when a board or contract changes.
- Every release claim maps to M9 proof. Unsupported capabilities remain labeled future work.
- Maintenance handles issue intake, triage, owning milestone, fix, regression proof, patch release and post-release check. Follow-ups stay linked to task history across workspaces.
- Defaults remain manual start, automatic starts off and uncertain deliveries on hold. Error states and support diagnostics use redacted information.

**Out of scope.** New roadmap capabilities, automatic release approval and deployment execution inside Team Kit.

**Agent backlog.**

- **M10.A1 Packaging and compatibility checks** — Owner: Release maintainer with Host integration engineer.
  - Work: Verify package contents, manifest requirements, supported runtime versions, typecheck, test and browser check prerequisites. Exclude development and private files.
  - Done when: The package installs cleanly and the compatibility matrix matches tested versions.
  - Proof: Clean install transcript, package inventory and test output.

- **M10.A2 Upgrade and rollback rehearsal** — Owner: Release maintainer with Test and verification engineer.
  - Work: Rehearse upgrade from the previous supported version and rollback, including board links, ownership records, drafts and pending receipts keyed per task across all workspaces.
  - Done when: Upgrade preserves required state, rollback restores a working version and neither step creates a duplicate worker or loses a draft.
  - Proof: Redacted upgrade and rollback transcript with post-step smoke checks.

- **M10.A3 Release notes, scope and known limits** — Owner: Product and UX designer with Release maintainer and Security and privacy reviewer.
  - Work: Publish release notes with outcomes, supported scope, checks performed, known limits, privacy and accessibility notes and manual-start guidance.
  - Done when: Every claim maps to M9 proof, unsupported capabilities are labeled future work and documentation links are valid.
  - Proof: Release note review and claim-to-evidence checklist.

- **M10.A4 Maintenance and regression loop** — Owner: Release maintainer with Test and verification engineer.
  - Work: Define issue intake, triage, owning milestone, fix proof, regression test addition, patch release and follow-up tracking.
  - Done when: Each reported defect has an owner and state, fixes add regression proof and follow-ups stay linked to task history.
  - Proof: Maintenance record sample, regression test addition and patch release record.

- **M10.A5 Post-release verification and support handoff** — Owner: Lead coordinator with Release maintainer and Supervisor reviewer.
  - Work: Install the released artifact on a supported host and run smoke scenarios for picker, office, inbox, ownership, recovery, evidence and maintenance. Record results and support path.
  - Done when: The released artifact matches the tested build, smoke checks pass, known limits and recovery path are published and support ownership is clear.
  - Proof: Post-release verification record, redacted smoke results and support handoff note.

**Acceptance.**
- Supported install, upgrade and rollback paths work and are documented.
- The release record states proven scope, checks performed and known limits, and claims match M9 evidence.
- Maintenance handles fixes and follow-ups with regression proof and linked task history.
- Defaults keep starts manual, automatic starts off, uncertain deliveries held and private data excluded.

**Proof package.**
- Clean install, upgrade and rollback transcripts.
- Release record and claim-to-evidence checklist.
- Post-release smoke results and maintenance record.
