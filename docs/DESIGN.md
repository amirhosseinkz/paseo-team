# Team Kit production UX audit and design specification

- **Status:** Target design for production implementation
- **Audit date:** 2026-12-28
- **Scope:** Team Kit dashboard on the active Paseo host
- **Evidence:** Static source review, not a runtime usability study

## 1. Product decision

Team Kit must open on a cross-project agent operations view. The first screen must answer three questions without requiring a project selection.

1. Which agents need a response
2. What every visible agent is doing
3. Where to open the original thread, task, or workspace

The primary destinations are **Agents**, **Tasks**, and **Projects**. The office is an optional visualization inside a workspace, never a required navigation step and never the default way to find work.

The active host remains the boundary. Cross-project means all eligible, non-background workspaces with a project on that host. This matches the eligibility rule in `client/Projects.tsx:18-28` and avoids implying cross-host control that the current screen does not provide.

### Product principles

- Lead with actionable agent state, not project cards or decorative summaries
- Open original Paseo threads for agent intervention rather than recreating a chat client
- Preserve task creation, preview, and start safeguards already in source
- Keep project and workspace context visible whenever an action can change data
- Keep live data visible during refresh and explain its freshness
- Use plain labels that name the destination or action
- Treat the office as progressive enhancement

### Non-goals for the first release

- No global bulk start, stop, archive, or delete controls
- No automatic assignment from board status changes
- No start without the existing task version check and user preview
- No duplicate task timeline or agent conversation inside the agent list
- No requirement to render the office on mobile
- No exposure of rejected session titles, credentials, private evidence, or arbitrary paths

## 2. Current experience audit

### Baseline

**Source-based usability score: 6/10.** The dashboard has useful safeguards and several accessible primitives, but the main operational workflow is fragmented. This score is a heuristic baseline, not a substitute for user testing. Release acceptance requires all P0 and P1 items below to pass, followed by moderated workflow testing.

### What must be preserved

- Original-thread navigation already has descriptive accessible names and hints in `client/Sessions.tsx:64-73`
- Project entries expose project, workspace, and branch context in `client/Projects.tsx:86-94`
- Task assignment requires a fresh task version check before launch in `client/Assignment.tsx:117-150`
- Lost or uncertain launch delivery explicitly prevents an uncertain repeat in `client/Assignment.tsx:152-181`
- Note posting checks for an existing matching comment and handles uncertain delivery in `client/Team.tsx:469-525`
- Drafts survive reconnect handling in `client/Team.tsx:342-358`
- Session titles are sanitized before visual or accessibility use in `client/activity.ts:107-125`
- Several existing controls already expose selected, expanded, and disabled state, for example `client/Projects.tsx:389-407` and `client/Team.tsx:75-99`

### Prioritized findings

Priority describes release order. P0 blocks the new core workflow, P1 materially impairs completion or trust, and P2 reduces clarity, efficiency, or polish.

| ID | Priority | Finding and source evidence | Required correction |
|---|---|---|---|
| UX-01 | P0 | **There is no cross-project agent list or direct attention queue.** Project filters reduce workspace entries rather than producing actionable agents in `client/Projects.tsx:251-261`. Pressing an entry only enters that workspace in `client/Projects.tsx:86-94`. | Make Agents the default screen. Aggregate eligible agents across projects, show the reason for attention, and link directly to the original thread. |
| UX-02 | P0 | **Attention meaning changes between views.** Project and Mission Control counts use error or permission directly in `client/Projects.tsx:43-50` and `client/Control.tsx:242-247`. The shared activity projection replaces states older than five minutes with unknown and prioritizes stale copy over permission in `client/activity.ts:51-64` and `client/activity.ts:87-103`. A project can say attention is needed while its session row only says stale. | Define one attention model. Permission and error remain visible as the primary reason, with staleness as separate freshness metadata. Use the same selector for counts, rows, filters, and office cards. |
| UX-03 | P0 | **Mobile buries the primary task and agent lists below operational modules.** Office and Mission Control render before the mobile Tasks and Agents switch in `client/Team.tsx:1229-1256` and `client/Team.tsx:1286-1310`. The New task action is also in that lower row. | Use persistent top-level navigation. Put agent results and the contextual primary action before optional modules. Remove the office from the required mobile path. |
| UX-04 | P1 | **Navigation language does not match the object or destination.** The entry heading says Choose a project, standalone entries can represent one workspace, and the action says Enter office in `client/Projects.tsx:308-316` and `client/Projects.tsx:129-170`. | Use Projects for the directory, Open workspace for workspace entries, and Open thread for agents. Reserve Office for the optional visualization. |
| UX-05 | P1 | **Agent assignment is a long field of wrapped chips followed by a raw preview.** Role, provider, and model groups share one generic button builder in `client/Assignment.tsx:185-216` and `client/Assignment.tsx:219-275`. The preview then combines identity, directory, prompt, and start controls in `client/Assignment.tsx:283-302`. | Use a short stepped flow with labeled radio groups or selects, a persistent task summary, and a dedicated review screen. Keep Start assignment available only after preview. |
| UX-06 | P1 | **Task form labels disappear into placeholders.** The shared field uses the hint as both placeholder and accessibility label in `client/Team.tsx:563-592`. New task title and goal use that field in `client/Team.tsx:595-625`. | Add persistent visible labels, optional helper text, inline errors, and a linked error summary after failed submission. Placeholder text may show an example but must not carry the field name. |
| UX-07 | P1 | **Loading, empty, and failed states can be indistinguishable.** Capacity clears reports before each request and maps rejection to the same empty array in `client/Control.tsx:217-228`, then renders one unavailable message in `client/Control.tsx:280-290`. | Model loading, loaded-empty, refreshing, partial, and error states separately. Retain verified data during refresh and offer Retry after failure. |
| UX-08 | P1 | **The shared Mission Control action omits accessibility state.** `client/Control.tsx:24-37` visually disables actions but does not expose disabled state. Tabs at `client/Control.tsx:266-278` do not expose selected or expanded state. Link disclosure and candidate selection have the same gap at `client/Control.tsx:93-125`. | Route all controls through a shared primitive that supports accessible name, role, disabled, selected, pressed, and expanded states. |
| UX-09 | P2 | **Visual tokens are fragmented across components.** Separate local palettes appear in `client/Team.tsx:32-58`, `client/Overview.tsx:7-13`, `client/TaskMap.tsx:5-10`, and `client/Office.tsx:93-96`. Type sizes and radii also vary by local constants. | Introduce semantic theme tokens and shared type, spacing, radius, icon, and control primitives. Components consume theme values rather than defining local brand colors. |
| UX-10 | P2 | **Long and frequently updating lists need stronger mobile behavior.** Tasks render with a direct map in `client/Team.tsx:1024-1063`, sessions refresh relative time every ten seconds in `client/Sessions.tsx:169-176`, and the office pages agents in groups of four in `client/Office.tsx:536-549`. | Virtualize large collections where the host supports it, preserve focus and scroll position, and avoid live row reordering while a user reads or interacts. |
| UX-11 | P2 | **The office costs attention before providing value.** It defaults to expanded in `client/Office.tsx:509-516`, presents room controls before the repeated card list in `client/Office.tsx:580-630`, and requires floor paging after four agents in `client/Office.tsx:633-645`. | Default to a compact list with the office collapsed. Persist the preference per workspace. Keep a complete semantic list whenever the room is shown. |

## 3. Information architecture and navigation

### Global frame

The plugin keeps its existing Paseo entry points from `index.client.tsx:57-73`. Inside Team Kit, use this order.

1. **Agents** as the default cross-project operational view
2. **Tasks** for project and workspace task work
3. **Projects** for project and workspace discovery

The workspace office appears under the workspace context as **Office**, beside a compact agent list. It is absent from global navigation.

### Global header

The header contains, in reading order.

- Team Kit wordmark or text label
- Active host name and online state
- Global agent search shortcut on wide layouts
- **New task** as the single primary creation action

On compact screens, the host label moves below the title and New task remains a labeled button. Do not use an unlabeled plus icon.

### Navigation behavior

- Agents requires no selected project
- Tasks uses the last selected project and workspace when available
- Tasks without context opens an accessible project and workspace picker, not a blank panel
- Projects lists project groups and workspaces without forcing entry into an office
- **Open workspace** enters the selected workspace Tasks view
- **Open thread** calls the existing native agent navigation
- Breadcrumbs appear only in contextual views, using `Project / Workspace / Task`
- Back returns to the actual previous view with search, filters, sort, focus, and scroll restored
- Existing `workspaceId` deep links continue to resolve as they do in `client/Team.tsx:103-140`
- Invalid deep links show the unavailable explanation and a working Projects action
- A project switch never silently discards a task, assignment, note, or handoff draft

### Context and draft safety

Bind a draft to host, project, workspace, and task key. Display that binding above the form. Switching away with content opens a confirmation sheet with **Keep editing**, **Save draft and switch**, and **Discard and switch**. If durable draft storage is unavailable, omit Save draft and switch rather than implying persistence.

## 4. Cross-project Agents screen

### Content order

1. Page title and one-line scope statement
2. Compact operational status strip
3. Search and filters
4. Attention results
5. All other visible agents
6. Pagination or incremental loading controls

Avoid a large marketing-style hero. The status strip is a row of compact filter buttons with icon, text, and count.

### Status model

Use one shared selector for every agent count and row.

| Display state | Rule and presentation |
|---|---|
| Permission needed | `attentionReason` is permission. Highest priority. Amber icon and explicit text. Keep visible even when activity is stale. |
| Error | Agent status is error. Red icon and explicit text. Keep visible even when activity is stale. |
| Running | Current agent status is running and activity is fresh. Show provider and current task when available. |
| Starting | Current status is initializing. Use a non-animated or gently pulsing indicator that respects reduced motion. |
| Idle | Current status is idle and fresh. Include a useful idle reason when available. |
| Stale | Last activity is at least five minutes old. Show last known state plus Stale, without erasing permission or error. |
| Unknown | State or timestamp cannot be verified. Explain what is unknown rather than presenting it as idle. |
| Offline | Host is offline. Show last known data with an offline banner and disable live actions that require the host. |

Default sort is attention priority, then running and starting, then most recent activity. A user-selected sort remains stable until changed.

### Live update behavior

- Update status text and counts in place
- Do not move a focused, pressed, or visible row to a new sort position during interaction
- When updated data would change order, show a non-blocking **Sort with latest activity** button
- Never announce ten-second clock ticks through a live region
- Announce a newly arrived permission or error once with a concise polite message
- Provide exact timestamp in the accessibility label and expanded details
- Label all counts as global or filtered, for example **3 need attention across 8 projects**

### Search and filters

Search matches sanitized agent title, task key, project, workspace, and branch. Do not search or display rejected raw titles.

Filters include status, project, workspace, provider, and task linkage. Project and workspace selectors show counts and support typeahead on wide screens. On mobile they open a single filter sheet with **Apply filters** and **Reset**.

The result summary says, for example, **12 of 38 agents**. Clearing search does not reset other filters. Reset clears the complete filter set and preserves sort.

### Agent row anatomy

Every row includes the following, with no nested interactive elements.

- State icon and explicit state label
- Sanitized session title or safe role fallback
- Provider
- Project and workspace, including branch when present
- Linked task key and sanitized task title when verified
- Relative last activity and freshness
- **Open thread** button
- Optional **Open task** and **Open workspace** links as siblings

The row container is not itself a Pressable when it contains other actions. This avoids nested controls and gives keyboard and screen-reader users predictable stops.

On mobile, Open thread is full width only when it is the primary action in an attention card. Otherwise actions form a wrapped row with adequate target spacing.

## 5. Primary workflows

### A. Respond to attention across projects

1. Open Team Kit and land on Agents
2. Review the attention summary, already filtered to permission and error if any exist
3. Identify the agent, project, workspace, task, reason, and freshness in one card or row
4. Activate Open thread
5. Respond in the original Paseo thread
6. Return to the same filtered agent position and updated state

No project selection or office visit is required. If the thread cannot open, keep the row in place and show an inline error with Retry and Open workspace.

### B. Find and inspect any agent

1. Open Agents
2. Search by task key or project, or combine status and workspace filters
3. Review current state and last activity
4. Open the original thread, linked task, or workspace through separate labeled actions

Opening a task first loads its latest detail. Opening a workspace preserves the agent filter for the return trip.

### C. Create a task and start an assignment

1. Activate New task from any Team Kit view
2. Confirm or choose project and workspace
3. Enter a persistent Title field and Goal field
4. Save the task with the clear reassurance that saving does not start an agent
5. Choose role, provider, and model from labeled controls
6. Activate Preview assignment
7. Review task key, exact task revision, workspace, directory, role, provider, model, and full prompt
8. Activate Start assignment once
9. Open the linked original thread or return to the task with confirmed linkage

Provider discovery remains a separate recoverable state. Refresh providers does not silently erase an existing preview without warning.

If creation or start delivery is uncertain, block another attempt and present Check existing sessions and Refresh task. Never replace uncertainty with a generic failure toast.

### D. Review work and post a handoff

1. Open the linked task from Agents or Tasks
2. Read current details and linked sessions
3. Reload when the stale revision indicator appears
4. Add an evidence note or open Prepare handoff
5. Complete Goal, Previous writer, Evidence, Blockers, and Next step with visible labels
6. Review the fully formatted comment before posting
7. Post once and retain an inline receipt

Task status remains separate from agent pause and resume, matching the current explanation in `client/Team.tsx:804-819`.

### E. Switch project or workspace

1. Activate the visible project or workspace context
2. Search or browse recent entries
3. Review running and attention counts using the shared status model
4. Activate Open workspace
5. Arrive at Tasks for that workspace with its agent list available in the same shell

## 6. Onboarding and empty states

Use contextual guidance, not a blocking tour. Returning users never see the first-run checklist after dismissing it.

### No agents on the host

**Heading:** No agents yet

**Body:** Create a task in a project workspace, then preview and start its assignment.

**Primary action:** Create task

**Secondary action:** Browse projects

Below the actions, show a dismissible three-step checklist.

1. Choose a project and workspace
2. Create and save a task
3. Preview the assignment and open the new thread

### No eligible workspaces

**Heading:** No project workspaces on this host

**Body:** Open a project workspace in Paseo. It will appear here automatically.

**Action:** Refresh workspaces

Do not present an inert project card or suggest that Team Kit created anything.

### Board not connected

**Heading:** Connect Tasks to this project

**Body:** Link exactly one Tasks board. Team Kit keeps boards with automatic starts read-only.

**Actions:** Refresh board and Open project workspace

Preserve the current read-only explanations from `client/Team.tsx:1258-1270`.

### No selectable provider or model

**Heading:** No selectable models

**Body:** Check provider availability for this workspace in Paseo, then refresh.

**Action:** Refresh providers

Keep task drafts intact while provider discovery is unavailable.

### First successful assignment

Use an inline confirmation with the agent name, task key, and Open thread. Do not launch confetti, autoplay the office, or repeat onboarding.

## 7. Concrete screen wireframes

These wireframes define hierarchy and behavior, not fixed pixel drawings.

### Wide Agents screen

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Team Kit   Local host · Online                    [ + New task ]              │
│ [ Agents ] [ Tasks ] [ Projects ]                                             │
├──────────────────────────────────────────────────────────────────────────────┤
│ Agents                                                       Last update 10:42 │
│ All project workspaces on Local host                        [ Refresh ]       │
│                                                                              │
│ [ Needs attention 3 ] [ Running 8 ] [ Idle 12 ] [ Stale 2 ] [ All 38 ]       │
│                                                                              │
│ [ Search agent, task, project or workspace                              ]     │
│ [ Project: All ▾ ] [ Workspace: All ▾ ] [ Provider: All ▾ ] [ Reset ]        │
│ 38 agents · Attention first                                                  │
│                                                                              │
│ NEEDS ATTENTION                                                              │
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ ! Permission needed   Review mobile audit                                │ │
│ │   TEAM-2 · Update TaskMap and Control                                    │ │
│ │   Paseo Team / Dashboard · main                                          │ │
│ │   Kimi · Last activity 2 min ago                         [ Open thread ] │ │
│ │                                                   [ Task ] [ Workspace ] │ │
│ ├──────────────────────────────────────────────────────────────────────────┤ │
│ │ ! Error   Validate board reconnect                                       │ │
│ │   TEAM-8 · Refresh failure                                               │ │
│ │   Client App / Mobile · release                                          │ │
│ │   Codex · Last activity 4 min ago                        [ Open thread ] │ │
│ │                                                   [ Task ] [ Workspace ] │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│ ALL OTHER AGENTS                                                             │
│ Agent              State     Project / workspace      Task       Activity   │
│ Design review      Running   Paseo Team / Dashboard   TEAM-4     1 min      │
│ Provider audit     Idle      Client App / API         Unlinked   8 min      │
└──────────────────────────────────────────────────────────────────────────────┘
```

The wide table keeps each row to one primary thread action. Task and workspace links may sit under the context text to avoid an excessively wide action column.

### Compact Agents screen at 320 to 430 pixels

```text
┌────────────────────────────────────┐
│ Team Kit               [ New task ] │
│ Local host · Online                 │
│ [ Agents ] [ Tasks ] [ Projects ]   │
├────────────────────────────────────┤
│ Agents                     Refresh  │
│ All projects on Local host          │
│ [ Attention 3 ] [ Running 8 ]       │
│ [ Idle 12 ] [ All 38 ]              │
│ [ Search agents, tasks or projects ]│
│ [ Filters ]      [ Attention first ]│
│ 38 agents                           │
│                                    │
│ ┌────────────────────────────────┐ │
│ │ ! PERMISSION NEEDED            │ │
│ │ Review mobile audit            │ │
│ │ TEAM-2 · Update TaskMap        │ │
│ │ Paseo Team / Dashboard         │ │
│ │ main · Kimi                    │ │
│ │ Active 2 min ago               │ │
│ │ [ Open thread                ] │ │
│ │ [ Open task ] [ Workspace ]    │ │
│ └────────────────────────────────┘ │
│                                    │
│ ┌────────────────────────────────┐ │
│ │ ! ERROR                        │ │
│ │ Validate board reconnect       │ │
│ │ TEAM-8 · Refresh failure       │ │
│ │ Client App / Mobile · Codex    │ │
│ │ Last activity 4 min ago        │ │
│ │ [ Open thread                ] │ │
│ │ [ Open task ] [ Workspace ]    │ │
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
```

The navigation may remain sticky below the host header. It must not collide with Paseo navigation or device safe areas. Cards stack without horizontal scrolling.

### Assignment preview

```text
┌──────────────────────────────────────────────────────────────┐
│ ← Edit assignment          Preview assignment                 │
├──────────────────────────────────────────────────────────────┤
│ TEAM-12 · Reconnect mobile session list                       │
│ Paseo Team / Dashboard · main                                 │
│ Task revision 2026-12-28 10:42 UTC                            │
│                                                              │
│ Role       Builder                                            │
│ Provider   Kimi                                               │
│ Model      Selected production model                          │
│ Directory  /verified/workspace/path                           │
│                                                              │
│ Assignment prompt                                             │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ Full selectable prompt with preserved line breaks        │ │
│ │ No truncation in the accessibility tree                  │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ Starting creates and links one session and requests           │
│ In progress. Provider charges may apply.                      │
│                                                              │
│ [ Cancel ]                        [ Start assignment ]        │
└──────────────────────────────────────────────────────────────┘
```

On mobile, metadata becomes a definition list and the bottom actions stack with Start assignment first in reading order. While starting, the button label changes to Starting session and all duplicate start paths remain locked. An uncertain result replaces the start area with recovery instructions rather than a retry button.

### First-run empty Agents screen

```text
┌──────────────────────────────────────────────┐
│ Team Kit                         [ New task ] │
│ [ Agents ] [ Tasks ] [ Projects ]             │
├──────────────────────────────────────────────┤
│ Agents                                       │
│ No agents yet                                │
│ Create a task in a project workspace, then    │
│ preview and start its assignment.             │
│                                              │
│ [ Create task ] [ Browse projects ]           │
│                                              │
│ Getting started                         Dismiss│
│ 1  Choose a project and workspace             │
│ 2  Create and save a task                     │
│ 3  Preview and open the new thread            │
└──────────────────────────────────────────────┘
```

## 8. Tasks and assignment design

### Tasks screen

- Keep project and workspace context above the list
- Combine search, status, and stage filters in one toolbar
- Show result count and active filters together
- Replace the large completion hero with a compact board summary
- Preserve status chart filtering as an optional visualization, with text counts and selected state
- Use full titles where space permits and an accessible task detail action
- Show loading skeletons only on initial load, not every refresh
- Keep the existing 100-task limit explicit and provide a route to Tasks for the full board

### Task detail order

1. Breadcrumb and task key
2. Title, status, stage, and freshness
3. Description
4. Linked sessions and original-thread actions
5. Assignment or link-existing-session flow
6. Status and stage controls
7. Evidence and handoff
8. Comments

Do not put Move task before linked sessions and assignment. This order follows the user's need to understand and continue existing work before changing state.

### Role, provider, and model controls

Use radio groups for short role lists. Use searchable selects when provider or model choices exceed seven items. Each group has a persistent label and one selected value. Changing any assignment input invalidates the preview and explains **Review the updated assignment before starting**.

### Link an existing session

Use a disclosure named **Link an existing session** with expanded state. Session choices expose selected state and include project, workspace, task label, and current state. Confirm link remains disabled until a choice exists. On failure, retain the choice and show the recovery action. On success, collapse the disclosure and announce the new link once.

### Review and handoff

Keep all five current handoff fields. Show character limits before the limit is reached and inline field errors after Review handoff. A credential warning appears beside the affected content and in the error summary. Never send rejected content to an RPC.

## 9. Visual design system

### Direction

Use a restrained operations-console aesthetic with dense information, clear grouping, and generous target sizes. Prefer flat surfaces, thin dividers, short labels, and one accent for primary actions. Avoid decorative gradients, glass effects, oversized numerals, and card nesting.

### Typography

Use the Paseo theme and platform system font by default. Do not add a webfont dependency for this redesign. Use a monospace variant only for task keys, branch names, directories, and identifiers.

| Token | Size and line height | Weight | Use |
|---|---|---|---|
| Display | 30/36 | 700 | Page title on wide screens |
| Title | 26/32 | 700 | Page title on compact screens |
| Section | 18/26 | 650 | Major sections and task detail title |
| Body | 16/24 | 400 | Forms, descriptions, and primary mobile content |
| Row | 14/20 | 500 | Dense wide table content |
| Meta | 13/18 | 400 or 500 | Context, time, and supporting details |
| Label | 14/20 | 600 | Buttons and visible form labels |
| Key | 12/18 | 600 | Task keys and short identifiers |

Use tabular numerals for counts and times. Support system text scaling without fixed-height text containers. Never reduce metadata below 12 pixels to make a row fit.

### Semantic color tokens

The exact values below are starting tokens. Each themed pair must pass the acceptance measurements in both themes before release.

| Token | Light | Dark | Use |
|---|---|---|---|
| Canvas | `#F6F8FB` | `#0D1624` | Screen background |
| Surface | `#FFFFFF` | `#132236` | Cards, sheets, and inputs |
| Surface raised | `#EDF2F7` | `#1B2E45` | Selected rows and grouped content |
| Text primary | `#172338` | `#EDF4FC` | Primary content |
| Text secondary | `#526175` | `#B0C0D2` | Supporting content |
| Border | `#CBD5E1` | `#3B536D` | Dividers and passive boundaries |
| Border strong | `#8492A6` | `#66819D` | Input and control boundaries |
| Accent | `#0D6E5F` | `#65DFC0` | Primary actions and active context |
| On accent | `#FFFFFF` | `#102238` | Content on accent fill |
| Focus | `#175CD3` | `#8AB4FF` | Focus indicator |
| Danger | `#B42318` | `#FDA29B` | Errors |
| Warning | `#8A4B0F` | `#FFD078` | Permission and warning |
| Success | `#067647` | `#75E0B8` | Running and confirmed success |
| Info | `#175CD3` | `#79BFFF` | Starting and informational state |

Status presentation always combines text or icon with color. Tinted status backgrounds use the matching foreground token, not raw white or black by assumption.

### Spacing and shape

Use a four-unit base grid.

| Token | Value | Typical use |
|---|---|---|
| 1 | 4 | Icon and inline text gap |
| 2 | 8 | Compact control gap |
| 3 | 12 | Row internal padding and metadata gap |
| 4 | 16 | Mobile gutter and card padding |
| 5 | 20 | Comfortable control padding |
| 6 | 24 | Section separation and tablet gutter |
| 8 | 32 | Wide gutter and major section separation |
| 10 | 40 | Page-level vertical separation |

- Screen gutter is 16 below 600 pixels, 24 from 600 to 1023, and 32 at 1024 and above
- Maximum content width is 1440 for Agents and 1120 for task reading and forms
- Control radius is 10, card radius is 14, and sheet radius is 18
- Focus indicator is at least 2 units thick with 2 units of visible offset
- Use borders before shadows. A sheet may use one theme-appropriate elevation level
- Interactive hit areas are at least 44 by 44 on iOS and desktop, and 48 by 48 on Android
- Adjacent compact targets have at least 8 units of separation

### Iconography and motion

Use the host-provided consistent vector icon family. Icons are 18 or 20 units with a consistent stroke. Decorative icons are hidden from accessibility. Standalone icon buttons have visible tooltips on hover and accessible names everywhere.

Use 120 to 180 millisecond opacity or color transitions for press and disclosure feedback. Do not animate list width, height, or position during live updates. Reduced motion removes pulses, room animation, and nonessential transitions. The existing office motion default of off remains unchanged.

## 10. Component states and recovery

| State | Required behavior |
|---|---|
| Initial loading | Reserve final layout with labeled skeleton rows. Show Loading agents or Loading tasks as accessible text. |
| Refresh with data | Keep current rows visible, show Updating beside the timestamp, and keep verified actions available unless version checks require a lock. |
| Loaded empty | Explain why the list is empty and provide the next valid action. |
| Filtered empty | Show No agents match these filters with Reset filters. Do not imply there are no agents globally. |
| Partial data | Render verified rows and identify the projects or workspaces that failed. Offer Retry failed sources. |
| Host offline | Show a persistent offline banner, last known time, and cached data if available. Disable host-dependent mutations. |
| Request failed | State what failed and how to recover. Preserve search, filters, drafts, and current selection. |
| Action pending | Keep the initiating control visible with a progress label and block duplicates. Do not shift layout. |
| Action succeeded | Show an inline receipt near the action and update the affected row. A toast may supplement but never replace it. |
| Delivery unconfirmed | Show a persistent alert, prohibit another attempt, and offer inspection and refresh actions. |
| Stale task revision | Keep the draft, identify that the task changed, and require Reload updated task before mutation. |
| Read-only board | Explain why writing is unavailable and keep thread and workspace navigation available. |
| Empty office | Render nothing decorative. Show the workspace agent empty state instead. |

Errors use plain language and preserve entered content. Do not clear a form on focus loss, orientation change, backgrounding, reconnect, or provider refresh.

## 11. Accessibility specification

Target WCAG 2.2 AA behavior on every host platform supported by the plugin.

### Semantics

- One page heading per view, with logical section headings below it
- Navigation exposes current selection and a readable destination name
- Buttons use button role, links use link behavior where supported, and tabs follow tab semantics only when implementing the full tab pattern
- Every input has a persistent visible label and accessible description for helper or error text
- Selected, expanded, pressed, busy, and disabled states are exposed when applicable
- Icon-only controls have specific accessible names
- Decorative chart bars, dots, avatars, and room art are hidden when equivalent text exists
- Progress visuals expose value semantics or are hidden beside equivalent text
- Agent status is never conveyed by color alone
- Tables use table semantics on web when implemented as tables, otherwise use consistently labeled list rows

### Announcements

- Use polite live regions for confirmed action receipts and newly arrived attention
- Use alert role for blocking errors and uncertain delivery
- Do not announce background refresh, relative-time ticks, or every count change
- Loading announcements occur once per transition, not on each render
- Filter result counts may be announced after a deliberate Apply action, not on every search keystroke

### Focus

- Focus order matches visual and reading order
- Focus is never hidden by sticky headers, filter sheets, or bottom actions
- Opening a sheet moves focus to its heading or first meaningful control and traps focus inside
- Closing a sheet returns focus to its trigger
- Opening an original Paseo thread and returning restores the originating action where the host permits
- Validation failure focuses an error summary linked to each invalid field
- Content updates never reset focus or scroll to the top

### Text and sensory presentation

- Normal text reaches at least 4.5:1 against its actual composed background
- Large text reaches at least 3:1
- Focus indicators and meaningful control boundaries reach at least 3:1 against adjacent colors
- At 200 percent text scaling, content reflows without clipping or two-dimensional scrolling
- Largest supported Dynamic Type or font scale keeps labels, values, and actions available
- Absolute time, state, and task context remain understandable without hover, motion, shape, or color

## 12. Keyboard and efficient operation

- Tab and Shift plus Tab move through header, navigation, filters, rows, and actions in DOM or accessibility order
- Enter activates links and buttons
- Space activates buttons and toggles
- Arrow keys move within implemented tab lists, radio groups, and selects according to platform convention
- Escape closes the topmost dismissible sheet or menu and returns focus
- Slash focuses agent or task search only when the Team Kit screen is focused and the user is not typing in an editable field
- A visible shortcut hint appears beside search on wide screens
- No custom shortcut overrides Paseo global commands, browser navigation, screen-reader commands, or text editing
- No keyboard shortcut starts, stops, posts, archives, or deletes without the normal visible review flow
- Repeated Tab navigation does not enter decorative office art
- Focus indicators remain visible in pressed, selected, and disabled-adjacent states

## 13. Responsive and mobile specification

### Breakpoints

| Width | Layout |
|---|---|
| Below 600 | Single column cards, compact top navigation, filter sheet, full-width primary action where useful |
| 600 to 1023 | Two-column summary and filters where space allows, list rows rather than a wide table |
| 1024 and above | Full toolbar and agent table, optional contextual side panel only when it does not reduce the main list below 560 pixels |

### Mobile behavior

- Support 320, 375, 390, and 430 pixel widths plus landscape
- No horizontal page scroll
- Cards wrap project, workspace, branch, task, and provider text
- Long identifiers break safely without pushing actions off screen
- Actions remain in reading order when stacked
- Search and filter controls stay clear of the software keyboard
- Sticky navigation and action areas include safe-area insets and matching scroll padding
- Orientation changes preserve draft, selection, filter, focus where possible, and relative scroll position
- Lists use incremental rendering or virtualization without changing accessibility order
- The office defaults to the semantic compact list and can be hidden without losing functionality
- No swipe-only or long-press-only action is required

## 14. Acceptance tests

A release passes only when all P0 and P1 tests pass on the supported web desktop and mobile hosts. Record host, viewport, input method, theme, font scale, and build identifier for each run.

### Cross-project workflow tests

**AT-01 · Default destination**

Given eligible agents in multiple projects, when Team Kit opens without a workspace parameter, then Agents appears first with every eligible visible agent and no project selection is required.

**AT-02 · Attention consistency**

Given one agent with a permission reason and activity older than five minutes, then the global count, agent row, workspace list, and office card all show Permission needed and Stale as separate facts.

**AT-03 · Direct intervention**

Given an attention card, when Open thread is activated, then the original agent on the correct host opens in one action.

**AT-04 · Return context**

Given search, two filters, a selected sort, and a scrolled list, when the user opens and returns from a thread, then all context and the originating row are restored.

**AT-05 · Project scoping**

Given agents with similar titles in different projects, then each row exposes project and workspace before any action and no action targets another workspace.

**AT-06 · Empty versus filtered empty**

Given zero global agents, then the first-run empty state appears. Given agents that do not match filters, then Reset filters appears and the global agent count is not misreported as zero.

**AT-07 · Assignment preview**

Given a saved task and selected role, provider, and model, then Start assignment is unavailable until preview and the preview exposes exact task, workspace, directory, configuration, and full prompt.

**AT-08 · Uncertain start**

Given a lost or unconfirmed launch response, then every duplicate start path stays blocked and the user receives inspection and refresh recovery actions.

**AT-09 · Uncertain note delivery**

Given an unconfirmed comment post, then the draft remains available and the UI requires checking recent comments before any further send.

**AT-10 · Offline recovery**

Given loaded agent data followed by host disconnection, then last known data remains labeled, mutations stop, and reconnect refreshes without clearing drafts.

### Keyboard tests

**KB-01 · Complete forward and backward traversal**

Starting at the Team Kit heading, traverse the full Agents screen with Tab and Shift plus Tab. Every action is reachable once in a logical order and focus remains visible.

**KB-02 · Search shortcut scope**

Slash focuses search only when appropriate. While typing in any field, Slash enters text and does not move focus.

**KB-03 · Filter sheet focus**

Open Filters with Enter, move through all controls, close with Escape, and verify focus returns to Filters. Apply moves focus to the result summary without a page jump.

**KB-04 · Independent row actions**

For one agent, reach Open thread, Open task, and Open workspace as separate stops with distinct accessible names. No row action triggers another action.

**KB-05 · Assignment review**

Complete role, provider, model, preview, edit, and start review without a pointer. Changing a choice invalidates the old preview and moves no unexpected focus.

**KB-06 · Validation recovery**

Submit an incomplete handoff and verify the error summary receives focus, each error links to its field, and all entered content remains.

### Mobile tests

**MB-01 · Narrow reflow**

At 320 pixels with a long project name, branch, task key, and sanitized session title, no horizontal page scroll appears and every action remains reachable.

**MB-02 · Target size**

Measure every interactive target on iOS and Android. Targets meet 44 by 44 or 48 by 48 respectively and adjacent compact targets have adequate separation.

**MB-03 · Primary workflow position**

On a fresh mobile open, the first attention agent and Open thread are reachable before any office, capacity, usage, or task-map content.

**MB-04 · Software keyboard**

Open search, task creation, and handoff fields with the software keyboard visible. The focused label, field, error, and submit action can be scrolled into view without being covered.

**MB-05 · Rotation and backgrounding**

Enter a draft, rotate, background, and restore. Draft, project binding, selected options, and scroll context remain intact.

**MB-06 · Largest text**

At the largest supported text size, navigation labels, state badges, and actions wrap without clipping. No control relies on truncated text as its only label.

**MB-07 · Office independence**

Hide or omit the office and complete attention response, task opening, assignment preview, and handoff without loss of functionality.

### Screen-reader and accessibility tests

**AX-01 · VoiceOver or TalkBack agent row**

Read an attention row from top to bottom. It announces reason, sanitized title, task, project, workspace, provider, freshness, and each action with clear boundaries.

**AX-02 · State semantics**

Inspect selected navigation, expanded disclosures, selected assignment choices, disabled actions, and busy actions. Each announces its role and current state.

**AX-03 · Live update restraint**

Leave the list open through several clock refreshes. No periodic announcement occurs. Introduce one permission request and verify one concise announcement.

**AX-04 · Theme measurements**

Measure all text, focus, control boundary, and status pairs in light and dark themes against their real composed backgrounds. Required ratios pass without relying on opacity-inherited guesses.

**AX-05 · Reduced motion**

Enable reduced motion. No pulsing status, office animation, animated sorting, or nonessential transition remains.

**AX-06 · Chart alternative**

Navigate the task summary without using its visual bars. Every status name, count, selected state, and filter action remains available in text.

**AX-07 · Zoom and reflow**

At 200 percent browser zoom and at supported native text scaling, forms and agent cards reflow without lost content or two-dimensional page scrolling.

### Visual and polish tests

**VP-01 · Token coverage**

No component introduces a local brand hex, ad hoc radius, or unregistered type size. Theme overrides continue to work.

**VP-02 · Stable updates**

Refresh and live updates do not shift row bounds, move a focused action, blank loaded content, or restart skeletons.

**VP-03 · Press feedback**

Every enabled control acknowledges press within 100 milliseconds without changing surrounding layout.

**VP-04 · Copy audit**

Open thread, Open task, Open workspace, Preview assignment, and Start assignment name their exact result. No Enter office label remains outside the office itself.

## 15. Delivery sequence and release gate

### Phase 1 · Operational core

1. Define shared agent status and freshness selectors
2. Build the global Agents destination and direct thread actions
3. Add persistent navigation, return-state preservation, and mobile cards
4. Introduce shared control and state primitives
5. Pass AT-01 through AT-06, KB-01 through KB-04, and MB-01 through MB-03

### Phase 2 · Task workflows

1. Move existing task creation, detail, assignment, linking, and handoff into the shared shell
2. Add visible form labels, stepped assignment preview, and recovery states
3. Preserve all version, duplicate, credential, and uncertain-delivery safeguards
4. Pass AT-07 through AT-10 and all form, keyboard, and mobile tests

### Phase 3 · Visual unification and optional office

1. Apply semantic tokens and shared typography across dashboard components
2. Make the office collapsed and optional with a complete semantic list
3. Unify capacity, usage, task map, and overview states
4. Complete theme, motion, zoom, performance, and polish acceptance

### Production release gate

Release only when all of the following are true.

- No open P0 or P1 audit item
- A user can identify and open any attention thread across projects in at most two deliberate actions from Team Kit launch
- A user can create, preview, and start one assignment without ambiguity about destination or duplication
- All uncertain action states prevent a blind repeat and provide inspection
- All keyboard, mobile, and accessibility acceptance tests pass on supported hosts
- Moderated testing with at least five representative users completes the attention, assignment, and handoff workflows without moderator intervention
- No workflow requires the office
- No raw session title, credential, private evidence, or unverified task data appears in UI, logs, analytics, or accessibility labels

The resulting experience should feel fast because the next action is obvious and stable, not because information or safeguards have been removed.
