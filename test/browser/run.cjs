// Uses synthetic data and bundles all host API calls against a local mock.
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const path = require("node:path");
const mock = path.join(__dirname, "mock.jsx");
const aliases = Object.fromEntries(
  [
    "@getpaseo/plugin",
    "@getpaseo/plugin/client",
    "@getpaseo/plugin/client/ui",
  ].map((name) => [name, mock]),
);
const script = buildSync({
  entryPoints: [path.join(__dirname, "mount.jsx")],
  nodePaths: (process.env.NODE_PATH || "")
    .split(path.delimiter)
    .filter(Boolean),
  bundle: true,
  platform: "browser",
  write: false,
  jsx: "automatic",
  alias: {
    ...aliases,
    "react-native": path.dirname(
      require.resolve("react-native-web/package.json"),
    ),
    react: path.dirname(require.resolve("react/package.json")),
  },
  define: { "process.env.NODE_ENV": '"production"', __DEV__: "false" },
}).outputFiles[0].text;
const assert = require("node:assert/strict");
async function preview(page, width, name, anchor) {
  if (!process.env.TEAM_PREVIEW || ![320, 390, 1024, 1180].includes(width)) return;
  await anchor.evaluate((el) => {
    el.scrollIntoView({ block: "center" });
  });
  await page.screenshot({
    path: path.join(process.env.TEAM_PREVIEW, name + "-" + width + ".png"),
    animations: "disabled",
  });
}

const violations = [];
async function audit(page, screen) {
  if (!process.env.TEAM_AXE) return;
  if (!(await page.evaluate(() => !!window.axe)))
    await page.addScriptTag({ content: require("axe-core").source });
  const errors = await page.evaluate(async () => {
    const report = await window.axe.run(document.querySelector("#root"), {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return report.violations.map(rule => [
      rule.id, rule.nodes.length,
      rule.nodes.map(n => [n.html.slice(0, 100), n.failureSummary]),
    ]);
  });
  if (errors.length) {
    console.error(screen, JSON.stringify(errors));
    violations.push(screen);
  }
}

// Measure opaque focused controls in the rendered theme, including the
// inner edge of the focus ring which automated text scans do not cover.
async function checkContrast(locator) {
  const colors = await locator.evaluate(node => {
    const style = getComputedStyle(node);
    const label = node.querySelector("[dir]") ?? node;
    return [style.backgroundColor, style.borderTopColor, getComputedStyle(label).color];
  });
  const light = colors.map(value => {
    assert.match(value, /^rgb\(/);
    const [r, g, b] = value.match(/\d+/g).map(n => {
      const x = Number(n) / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  });
  const ratio = i => (Math.max(light[0], light[i]) + 0.05) / (Math.min(light[0], light[i]) + 0.05);
  assert.ok(ratio(1) >= 3, "Focus contrast " + ratio(1) + " for " + colors);
  assert.ok(ratio(2) >= 4.5, "Text contrast " + ratio(2) + " for " + colors);
}

async function checkAccessibleButton(page, name, state) {
  const session = await page.context().newCDPSession(page);
  try {
    const {nodes} = await session.send("Accessibility.getFullAXTree");
    const buttons = nodes.filter(n => !n.ignored && n.role.value === "button" && n.name?.value === name);
    assert.equal(buttons.length, 1, name);
    if (state) assert.ok(buttons[0].properties.some(p =>
      p.name === state && String(p.value.value) === "true"), name + " " + state);
  } finally { await session.detach(); }
}

async function checkManaged(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  page.setDefaultTimeout(4000);
  await page.setContent('<style>body{margin:0}#root{display:flex;flex-direction:column;height:100vh}</style><div id="root"></div>');
  await page.evaluate(w => { window.mode = w === 320 || w === 1024 ? "dark" : "light"; window.reads = 0; }, width);
  await page.addScriptTag({ content: script });
  const button = name => page.getByRole("button", { name, exact: true }).first();
  await page.getByText("2 workspaces").click();
  await button(/Main.*main.*Enter office/).click();
  await button("Plan work").click();
  for (const [label, value] of Object.entries({
    "Plan goal": "Inspect the demo", "Task title": "New assignment", Owner: "Tester",
    "Acceptance check": "Demo loads", "Board task key": "DEMO-4",
    Workspace: "w", Provider: "codex-second", Model: "m", "Proposed role": "tester",
  })) await page.getByLabel(label, { exact: true }).fill(value);
  await button("Confirm plan").click();
  const approve = button(/Approve and run revision 1/);
  await approve.waitFor();
  await button("Execution rules").click();
  await page.getByText(/Restarting the plugin ends approval/).waitFor();
  await button("Hide execution rules").click();
  assert.deepEqual(await page.evaluate(() => window.runActions ?? []), []);
  await button("Review prompt DEMO-4").click();
  await page.getByText(/Acceptance check · Demo loads/).waitFor();
  await button("Hide prompt DEMO-4").click();
  await button("Enable worker handoff").click();
  await button("Review prompt DEMO-4").click();
  await page.getByText(/TEAM HANDOFF DEMO-4 revision 1 step 1/).waitFor();
  await button("Hide prompt DEMO-4").click();
  await preview(page, width, "managed", approve);
  await checkAccessibleButton(page, "Disable worker handoff", "pressed");
  await audit(page, "managed " + width);
  await approve.press("Enter");
  assert.equal(await page.evaluate(() => window.scope.workerHandoff), true);
  await button("Pause").click();
  await button("Resume approved run").waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await button("Resume approved run").click();
  await button("Pause").waitFor();
  await button("Stop queue").click();
  await page.getByText(/Revision 1 · stopped/).waitFor();
  assert.deepEqual(await page.evaluate(() => [window.runActions, window.scope.tasks.map(t => t.key), window.started]),
    [["approve", "pause", "resume", "stop"], ["DEMO-4"], 0]);
  await button("Edit plan").click();
  await page.getByLabel("Provider", {exact:true}).fill("grok");
  await button("Confirm plan").click();
  await page.getByText("Manual only", {exact:true}).waitFor();
  await page.getByText(/requires manual execution in native Paseo/).waitFor();
  assert.equal(await button(/Approve and run revision/).count(),0);
  assert.equal(await button("Enable worker handoff").count(),0);
  await page.close();
}
async function checkPlan(page, width) {
  const button = name => page.getByRole("button", { name, exact: true }).first();
  const fill = (name, value) => page.getByLabel(name, { exact: true }).fill(value);
  const expectFocus = async locator => {
    assert.ok(await locator.evaluate(node => node === document.activeElement), "Expected keyboard focus on " + locator);
  };
  const changes = () => page.evaluate(() => [window.started, window.writes]);
  const before = await changes();
  await button("Plan work").press("Enter");
  await button("Confirm plan").click();
  await page.getByText(/Step 1 needs an owner/).waitFor();
  await expectFocus(page.getByLabel("Plan goal"));
  await checkContrast(page.getByLabel("Plan goal"));
  await audit(page, "incomplete plan " + width);
  await fill("Plan goal", "Ready the demo");
  await fill("Project instructions", "Run the fixture suite.");
  await fill("Task title", "Prepare the fixture");
  await fill("Owner", "Builder");
  await fill("Acceptance check", "Fixture loads");
  await fill("Board task key", "DEMO-3");
  await button("Add step").press("Enter");
  await expectFocus(page.getByLabel("Task title"));
  await button("Step 1").press("Enter");
  await button("Confirm plan").press("Enter");
  await expectFocus(page.getByLabel("Task title"));
  await fill("Task title", "Review the fixture");
  await fill("Owner", "Reviewer");
  await fill("Acceptance check", "All checks pass");
  await fill("Board task key", "DEMO-4");
  await fill("Proposed role", "reviewer");
  await fill("Provider", "demo");
  await fill("Workspace", "w");
  await fill("Model", "m");
  await button("Use Verify").click();
  assert.match(await page.getByLabel("Practice instructions").inputValue(), /Review the intended revision/);
  await fill("Practice instructions", "Compare the fixture and recorded result.");
  await button("After step 1").click();
  await button("Step 1").click();
  await button("After step 2").click();
  await button("Confirm plan").click();
  await page.getByText(/Dependency cycle/).waitFor();
  await button("After step 2").click();
  await button("Go to step 2").press("Enter");
  await expectFocus(page.getByLabel("Task title"));
  assert.equal(await page.getByLabel("Task title", { exact: true }).inputValue(), "Review the fixture");
  await button("Confirm plan").click();
  await page.getByText("Confirmed revision 1").waitFor();
  await page.getByText(/Unknown · .*provider/).first().waitFor();
  await page.getByText("After step 1", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await preview(page, width, "plan", page.getByText("Dependency order", { exact: true }));
  await audit(page, "plan " + width);
  await expectFocus(button("Edit plan"));
  await page.keyboard.press("Enter");
  await expectFocus(page.getByLabel("Plan goal"));
  await page.getByText("Unconfirmed changes").waitFor();
  await button("Add step").press("Enter");
  await button("Remove step 3").press("Enter");
  await expectFocus(page.getByLabel("Task title"));
  assert.equal(await page.getByLabel("Task title").inputValue(), "Prepare the fixture");
  await fill("Plan goal", "Revised demo");
  await button("Confirm plan").click();
  await page.getByText("Confirmed revision 2").waitFor();
  await button("Hide plan").click();
  await button("Switch workspace").click();
  await page.getByLabel("Search projects").fill("beta");
  await button(/Staging.*beta.*Enter office/).click();
  await button("Plan work").click();
  assert.equal(await page.getByLabel("Plan goal").inputValue(), "");
  assert.equal(await page.getByLabel("Project instructions").inputValue(), "");
  await button("Use last project instructions").click();
  assert.equal(await page.getByLabel("Project instructions").inputValue(), "Run the fixture suite.");
  await fill("Project instructions", "Separate draft");
  await button("Switch workspace").click();
  await page.getByLabel("Search projects").fill("main");
  await button(/Main.*main.*Enter office/).click();
  await button("Plan work").click();
  await page.getByText("Revised demo", { exact: true }).waitFor();
  await button("Hide plan").click();
  assert.deepEqual(await changes(), before);
}

async function checkMap(page, width) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const expand = button("Expand DEMO-1");
  const child = button("Open DEMO-4, New assignment, Ready");
  const nested = button("Open DEMO-3, Mobile checks, Done");
  await expand.waitFor();
  // Progress includes the completed grandchild even with both branches closed.
  await page
    .getByLabel("Task map", { exact: true })
    .getByText("1 of 4 done", { exact: true })
    .waitFor();
  assert.equal(await button("Collapse DEMO-1").count(), 0);
  assert(await button("Collapse all").isDisabled());
  assert.equal(await child.count(), 0);
  await expand.click();
  await child.waitFor();
  await page
    .getByLabel("Task map", { exact: true })
    .getByText("1 of 2 done", { exact: true })
    .waitFor();
  await button("Collapse DEMO-1").waitFor();
  assert.equal(await expand.count(), 0);
  assert.equal(await nested.count(), 0);
  await button("Expand DEMO-2").click();
  await nested.waitFor();
  assert(await button("Expand all").isDisabled());
  await button("Collapse DEMO-1").click();
  assert.equal(await nested.count(), 0);
  await button("Expand all").click();
  await nested.waitFor();
  await button("Collapse all").click();
  assert.equal(await child.count(), 0);
  await expand.click();
  await preview(page, width, "map", button("Collapse DEMO-1"));
  await checkAccessibleButton(page, "Collapse DEMO-1", "expanded");
  await audit(page, "map " + width);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    width,
  );
  await child.click();
  await page.getByText("DEMO-4 / Ready", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.started), 0);
}

async function checkHandoff(page, width) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const input = page.getByLabel("Result, checks and next step");
  const prepare = button("Prepare handoff");
  const previousWrites = await page.evaluate(() => window.writes);
  {
    await button("Review evidence").click();
    await button("Builder · aa123456").click();
    assert(await button("Unverified · cc123456 · mode unverified").isDisabled());
    await button("Reviewer · bb123456").click();
    for (const [label, value] of [
      ["Batch goal", "Improve keyboard access"], ["Supported release scope", "Desktop"],
      ["Maintenance owner and follow-up", "Team to verify mobile"],
      ["Finding, severity and location", "Moderate focus issue in editor"],
      ["Suggested fix and resolution", "Restored focus"],
      ["Tested commit", "a".repeat(40)], ["Change summary", "Fix focus"],
      ["Checks and results", "Tests passed"], ["Evidence reference", "Fixture 9"],
      ["Independent recheck", "Verified"], ["Unverified scope", "Native"],
      ["Rollback plan", "Restore previous version"],
    ]) await page.getByLabel(label, { exact: true }).fill(value);
    await button("Reviewer did not author changes").click();
    await button("All findings resolved and rechecked").click();
    await button("Check evidence").click();
    await page.getByText(/No deployment authorized/).waitFor();
    await preview(page, width, "evidence", page.getByText(/No deployment authorized/));
    await audit(page, "evidence " + width);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const approve = button("Approve scope and post decision");
    assert.equal(await approve.count(), 0);
    await button("Preview release decision").click();
    await approve.waitFor();
    await button("Cancel decision").click();
    assert.equal(await approve.count(), 0);
    await button("Preview release decision").click();
    await approve.waitFor();
    await input.fill("Draft note");
    await page.getByText(/Review paused/).waitFor();
    await input.fill("");
    assert.equal(await approve.count(), 0);
    assert.equal(await page.getByText(/No deployment authorized/).count(), 0);
    assert.equal(await page.getByLabel("Change summary").inputValue(), "Fix focus");
    await button("Check evidence").click();
    await page.getByText(/Confirm that the reviewer/).waitFor();
    await button("Reviewer did not author changes").click();
    await button("All findings resolved and rechecked").click();
    await button("Check evidence").click();
    await button("Preview release decision").click();
    await approve.waitFor();
    await audit(page, "decision " + width);
    assert.deepEqual(await page.evaluate(() => window.writes), previousWrites);
    if (width === 1180) {
      await approve.click();
      await page.getByText(/Decision recorded in Tasks/).waitFor();
      previousWrites.push("decision");
    } else {
      await page.evaluate(() => { window.reviewCommit = "b"; });
      await approve.click();
      await page.getByText(/Decision unconfirmed/).waitFor();
    }
    assert.equal(await approve.count(), 0);
    await page.evaluate(() => { window.reviewCommit = "b"; });
    await button("Check evidence").click();
    await page.getByText(/Workspace or review context changed/).waitFor();
    assert.equal(await page.getByText(/No deployment authorized/).count(), 0);
    await button("Hide evidence").click();
    assert.deepEqual(await page.evaluate(() => [window.writes, window.started]), [previousWrites, 0]);
  }
  async function guarded() {
    for (const target of [
      "Close",
      "New task",
      "Project workspaces",
      "Switch workspace",
      "Done",
    ]) {
      assert(await button(target).isDisabled(), target);
    }
    assert(
      await page
        .getByRole("button", { name: /Mobile checks.*DEMO-3/ })
        .isDisabled(),
    );
  }
  await input.fill("Keep this note");
  await guarded();
  assert(await prepare.isDisabled());
  assert.equal(await input.inputValue(), "Keep this note");
  await button("Discard draft").click();
  const at = await page.evaluate(() => window.checkpointAt = new Date().toISOString());
  await prepare.click();
  await button("Include quota report 1").click();
  const snapshot = "Quota snapshot · Demo · 0% remaining · Paseo Usage · " + at + " · 18000s window · reset unknown";
  await page.getByText(snapshot, { exact: true }).waitFor();
  await button("Remove quota snapshot").click();
  await button("Include quota report 1").click();
  await page.evaluate(() => { window.checkpointAt = null; });
  const review = button("Review handoff");
  assert(await review.isDisabled());
  assert(await button("Close").isDisabled());
  assert.equal(await button("Post").count(), 0);
  const fields = [
    [/Summarize the task goal/, "Check task links"],
    [/Who was writing/, "Unconfirmed"],
    [/Which revision/, "Pending inspection"],
    [/What still needs/, "Verify the mobile layout"],
    [/What remains unknown/, "Waiting for confirmation"],
    [/Who should do what/, "Check the original thread"],
  ];
  for (const [label, value] of fields) await page.getByLabel(label).fill(value);
  const evidence = page.getByLabel(/Which revision/);
  for (const example of [
    "a".repeat(64),
    "token=synthetic",
    "Authorization: Basic synthetic",
    "access_token=example",
    "github_pat_example",
    "https://demo:example@invalid.example",
    "eyJdemo.payload.signature",
    "-----BEGIN OPENSSH PRIVATE KEY-----",
    "Cookie: sessionid=example",
    "--api-key example",
  ]) {
    await evidence.fill(example);
    await page.getByText(/Remove possible credentials/).waitFor();
    assert(await review.isDisabled());
    assert.equal(await button("Post").count(), 0);
  }
  await evidence.fill("e".repeat(650));
  assert.equal((await evidence.inputValue()).length, 600);
  await evidence.fill("Pending inspection");
  const nextOwner = page.getByLabel("Next owner for approval");
  await nextOwner.fill("Reviewer");
  for (const state of ["open", "pending", "unknown"]) {
    await page.evaluate(value => { window.writerState = value; }, state);
    await review.click();
    await page.getByText(state === "open" ? /background job is still open/ :
      state === "pending" ? /Delivery is uncertain/ : /all linked sessions stopped/).waitFor();
    assert.equal(await button("Approve and record handoff").count(), 0);
  }
  await page.evaluate(() => { window.writerState = "stopped"; });
  await review.click();
  await button("Approve and record handoff").waitFor();
  assert(await button("Approve and record handoff").isDisabled());
  await button("I verified independent writers have stopped").click();
  assert(await button("Approve and record handoff").isEnabled());
  await page.getByText(/Approved next owner · Reviewer/).waitFor();
  assert.deepEqual(await page.evaluate(() => window.writes), previousWrites);
  await button("Edit handoff").click();
  await nextOwner.fill("");
  await review.click();
  await guarded();
  // Reconnect refreshes the board while preserving the open draft.
  await page.evaluate(() => window.toggle(false));
  await page.getByText(/Host offline/).waitFor();
  await page.evaluate(() => {
    window.reviseTask("DEMO-2");
    window.toggle(true);
  });
  const reload = button("Reload updated task");
  await reload.waitFor();
  assert(await button("Post").isDisabled());
  if (width === 1024) {
    await page.evaluate(() => (window.overrideTaskKey = "DEMO-3"));
    await reload.click();
    await page.getByText(/Could not confirm the action/).waitFor();
    await page.getByText(/DEMO-2 · Handoff/).waitFor();
    assert(await button("Post").isDisabled());
    await page.evaluate(() => delete window.overrideTaskKey);
  }
  await reload.click();
  await page
    .getByText("Verify workspace links after reconnect", { exact: true })
    .waitFor();
  assert.equal(await button("Post").count(), 0);
  for (const [label, value] of fields)
    assert.equal(await page.getByLabel(label).inputValue(), value);
  await review.click();
  await button("Edit handoff").click();
  await evidence.fill("No checks yet");
  await review.click();
  const checkpoint = [
    "DEMO-2 · Handoff",
    "Goal: Check task links",
    "Previous writer: Unconfirmed",
    "Evidence: No checks yet",
    "Unfinished work: Verify the mobile layout",
    "Blockers: Waiting for confirmation",
    "Next step: Check the original thread",
    snapshot,
  ].join("\n");
  const expectedBody = async () => checkpoint + "\nTask revision · " +
    await page.evaluate(() => window.taskRevision("DEMO-2"));
  let body = await expectedBody();
  const draft = page.getByText(body, { exact: true });
  await draft.waitFor();
  await preview(page, width, "handoff", draft);
  await audit(page, "handoff " + width);
  if (width === 390) {
    await page.evaluate(() => {
      window.readonly = true;
    });
    await button("Post").click();
    await page.getByText(/Could not confirm the action/).waitFor();
    assert.deepEqual(
      await page.evaluate(() => [window.started, window.writes]),
      [0, previousWrites],
    );
    await button("Refresh").click();
    await page.getByText("Read-only board", { exact: true }).waitFor();
    assert(await review.isDisabled());
    await page.evaluate(() => {
      window.readonly = false;
    });
    await button("Refresh").click();
    await review.click();
    await draft.waitFor();
  }
  if (width === 1180) {
    // Change between the explicit review and the write preflight.
    await page.evaluate(() => window.reviseTask("DEMO-2"));
    await button("Post").click();
    await page.getByText(/Task changed. Check the latest goal/).waitFor();
    assert.equal(await button("Post").count(), 0);
    assert.equal(await evidence.inputValue(), "No checks yet");
    await review.click();
    assert.equal(await draft.count(), 0);
    body = await expectedBody();
    await page.getByText(body, { exact: true }).waitFor();
  }
  assert.equal(await page.evaluate(() => window.postCalls), 0);
  await page.evaluate((w) => {
    window.dropPost = w === 320;
    window.losePost = w === 390;
  }, width);
  await button("Post").evaluate((el) => {
    el.click();
    el.click();
  });
  if (width === 390 || width === 320) {
    await page.getByText(/Delivery unconfirmed/).waitFor();
    await guarded();
    await button("Refresh").click();
    assert.equal(await button("Post").count(), 0);
    await button("Check recent comments").click();
    if (width === 390) await page.getByText(/Matching note found/).waitFor();
    else {
      await page.getByText(/No match in recent comments/).waitFor();
      assert.equal(await button("Post").count(), 0);
      await button("Discard draft").click();
    }
  } else {
    await page.getByText("Note posted.", { exact: true }).waitFor();
    await input.fill(body);
    await button("Add note").click();
    await page.getByText(/Matching note already present/).waitFor();
  }
  await page.getByLabel("Result, checks and next step").waitFor();
  const actual = await page.evaluate(() => [
    window.postCalls,
    window.started,
    window.statusChanges,
    window.comments.map((m) => [m.key, m.body]),
  ]);
  assert.deepEqual(actual, [1, 0, 0, width === 320 ? [] : [["DEMO-2", body]]]);
  assert.deepEqual(await page.evaluate(() => window.writes), [
    ...previousWrites,
    "comment",
  ]);
}

async function checkRestricted(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent('<div id="root"></div>');
  await page.evaluate(() => {
    window.invalidEdges = true;
    window.readonly = true;
  });
  await page.addScriptTag({ content: script });
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.getByText("2 workspaces", { exact: true }).click();
  await button(/Main.*main.*Enter office/).click();
  await page.getByText("Read-only board", { exact: true }).waitFor();
  await button("Task map").click();
  await page.getByText(/Parent DEMO-99 is not on this board/).waitFor();
  await page.getByText(/Parent points at this task/).waitFor();
  await page.getByText(/Link skipped to break a cycle/).waitFor();
  await button("Expand all").click();
  for (let i = 1; i <= 4; i++)
    assert.equal(
      await page
        .getByRole("button", { name: new RegExp("^Open DEMO-" + i + ",") })
        .count(),
      1,
    );
  await button("Open DEMO-2, Thread links, Review").click();
  async function assertBlocked() {
    const input = page.getByLabel("Result, checks and next step");
    await input.waitFor();
    assert.equal(await input.isEditable(), false);
    for (const name of ["Prepare handoff", "Add note", "Done"]) {
      assert(await button(name).isDisabled(), name);
      await button(name).evaluate((el) => el.click());
    }
    assert.equal(await button("Post").count(), 0);
    assert.equal(await button("Review handoff").count(), 0);
    assert.deepEqual(
      await page.evaluate(() => [window.started, window.writes]),
      [0, []],
    );
  }
  await assertBlocked();
  await page.evaluate(() => {
    window.readonly = false;
    window.idea = "DEMO-2";
  });
  await button("Refresh").click();
  await page.getByText(/Proposal awaiting approval/).waitFor();
  await page
    .getByText("Read-only board", { exact: true })
    .waitFor({ state: "hidden" });
  await assertBlocked();
  assert.deepEqual(errors, []);
  await page.close();
}

async function checkInbox(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(3500);
  await page.clock.install();
  await page.setContent(
    '<style>body{margin:0}#root{display:flex;flex-direction:column;height:100vh}</style><div id="root"></div>',
  );
  await page.evaluate(() => {
    window.inboxCase = true;
  });
  await page.addScriptTag({ content: script });
  const inbox = page.getByLabel("Attention", { exact: true });
  const quota = inbox.getByText("Quota exhausted on this host", { exact: true });
  await quota.waitFor();
  assert.equal(await quota.count(), 1);
  await inbox.getByText(/Demo · Paseo Usage.*5h window.*resets/).waitFor();
  const counts = inbox.getByText("2 permissions · 1 error", { exact: true });
  const permission = inbox.getByRole("button", {
    name: /^Open thread · Confirm changes Permission/,
  });
  const failed = inbox.getByRole("button", {
    name: /^Open thread · Check deployment Error/,
  });
  const search = page.getByLabel("Search projects");
  await counts.waitFor();
  await permission.waitFor();
  await failed.waitFor();
  assert.equal(
    await inbox.getByRole("button", { name: /^Open thread/ }).count(),
    3,
  );
  assert.equal(await page.getByText("0 running", { exact: true }).count(), 1);
  assert.doesNotMatch(await inbox.innerText(), /Excluded/);
  // Project groups replace the old Permissions / Errors sections.
  const studioHeading = inbox.getByRole("heading", {
    name: "Studio (project)",
    exact: true,
  });
  const studioOther = inbox.getByRole("heading", {
    name: "Studio (studio-b)",
    exact: true,
  });
  const personalHeading = inbox.getByRole("heading", { name: "Personal", exact: true });
  await studioHeading.waitFor();
  await studioOther.waitFor();
  await personalHeading.waitFor();
  const showPermissions = inbox.getByRole("button", {
    name: "Show permissions",
    exact: true,
  });
  await showPermissions.focus();
  await page.keyboard.press("Enter");
  await personalHeading.waitFor({ state: "hidden" });
  await counts.waitFor();
  const showingPermissions = inbox.getByText("Showing permissions", { exact: true });
  await showingPermissions.waitFor();
  assert.equal(await inbox.getByText("Showing all", { exact: true }).count(), 0);
  assert.equal(await showingPermissions.getAttribute("aria-live"), "polite");
  const showAll = inbox.getByRole("button", { name: "Show all", exact: true });
  await showAll.focus();
  await page.keyboard.press("Enter");
  await personalHeading.waitFor();
  await inbox.getByText("Showing all", { exact: true }).waitFor();
  assert.equal(await inbox.getByText("Showing permissions", { exact: true }).count(), 0);
  const showErrors = inbox.getByRole("button", {
    name: "Show errors",
    exact: true,
  });
  await showAll.focus();
  await page.waitForFunction(() => {
    const width = (label) => {
      const el = document.querySelector(`[aria-label="${label}"]`);
      return el ? getComputedStyle(el).borderTopWidth : "";
    };
    return width("Show all") !== width("Show errors");
  });
  const focusedWidth = await showAll.evaluate(
    (el) => getComputedStyle(el).borderTopWidth,
  );
  const idleWidth = await showErrors.evaluate(
    (el) => getComputedStyle(el).borderTopWidth,
  );
  assert.notEqual(focusedWidth, idleWidth);
  await showErrors.focus();
  await page.waitForFunction((idle) => {
    const el = document.querySelector('[aria-label="Show all"]');
    return !!el && getComputedStyle(el).borderTopWidth === idle;
  }, idleWidth);
  assert.equal(
    await showAll.evaluate((el) => getComputedStyle(el).borderTopWidth),
    idleWidth,
  );
  await page.keyboard.press("Space");
  await inbox.getByText("Showing errors", { exact: true }).waitFor();
  await studioHeading.waitFor({ state: "hidden" });
  await studioOther.waitFor({ state: "hidden" });
  await personalHeading.waitFor();
  await counts.waitFor();
  await showAll.focus();
  await page.keyboard.press("Space");
  await inbox.getByText("Showing all", { exact: true }).waitFor();
  await studioHeading.waitFor();
  await studioOther.waitFor();
  await personalHeading.waitFor();
  const headings = await inbox.getByRole("heading").allInnerTexts();
  const projectAt = headings.indexOf("Studio (project)");
  const otherAt = headings.indexOf("Studio (studio-b)");
  const personalAt = headings.indexOf("Personal");
  assert.ok(projectAt !== -1 && projectAt < otherAt && otherAt < personalAt);
  const studioButton = inbox.getByRole("button", {
    name: "Studio Main 1 permission Open workspace",
    exact: true,
  });
  await studioButton.waitFor();
  const personalButton = inbox.getByRole("button", {
    name: "Personal Main 1 error Open workspace",
    exact: true,
  });
  await studioButton.focus();
  const studioElement = await studioButton.elementHandle();
  await page.waitForFunction(([a,b]) =>
    getComputedStyle(a).borderTopColor !== getComputedStyle(b).borderTopColor,
    [studioElement, await personalButton.elementHandle()]);
  const focusedColor = await studioButton.evaluate(
    (el) => getComputedStyle(el).borderTopColor,
  );
  const idleColor = await personalButton.evaluate(
    (el) => getComputedStyle(el).borderTopColor,
  );
  assert.notEqual(focusedColor, idleColor);
  await personalButton.focus();
  await page.waitForFunction(([el, idle]) =>
    getComputedStyle(el).borderTopColor === idle, [studioElement, idleColor]);
  assert.equal(
    await studioButton.evaluate((el) => getComputedStyle(el).borderTopColor),
    idleColor,
  );
  const openedBefore = await page.evaluate(() => window.opened.length);
  await permission.focus();
  let permissionColor = await permission.evaluate(
    (el) => getComputedStyle(el).borderTopColor,
  );
  let failedColor = await failed.evaluate(
    (el) => getComputedStyle(el).borderTopColor,
  );
  for (let i = 0; permissionColor === failedColor && i < 40; i++) {
    await page.waitForTimeout(50);
    permissionColor = await permission.evaluate(
      (el) => getComputedStyle(el).borderTopColor,
    );
    failedColor = await failed.evaluate(
      (el) => getComputedStyle(el).borderTopColor,
    );
  }
  assert.notEqual(permissionColor, failedColor);
  await failed.focus();
  let restored = await permission.evaluate(
    (el) => getComputedStyle(el).borderTopColor,
  );
  for (let i = 0; restored !== failedColor && i < 40; i++) {
    await page.waitForTimeout(50);
    restored = await permission.evaluate(
      (el) => getComputedStyle(el).borderTopColor,
    );
  }
  assert.equal(restored, failedColor);
  assert.equal(await page.evaluate(() => window.opened.length), openedBefore);
  assert.equal(await page.evaluate(() => window.started), 0);
  const studioName = await studioButton.innerText();
  assert.ok(!studioName.includes("Agent ID"));
  assert.ok(!studioName.includes("Confirm changes"));
  assert.equal(
    await studioButton.getByRole("button", { name: /^Open thread/ }).count(),
    0,
  );
  const studioThread = await permission.elementHandle();
  const insideStudio = await studioButton.evaluate(
    (button, thread) => button.contains(thread),
    studioThread,
  );
  assert.equal(insideStudio, false);
  // Thread link exposes host, provider, role, agent id, task and reason.
  const permissionText = await permission.innerText();
  assert.match(permissionText, /Confirm changes/);
  assert.match(permissionText, /Permission · DEMO-3 · /);
  assert.match(permissionText, /Host: Local · Agent: Kimi · Session · Agent ID: 2/);
  assert.ok(!permissionText.includes("Worker"));
  const note = "Leave this permission for Paseo.";
  await inbox.getByText(note, { exact: true }).waitFor();
  assert.equal(await inbox.getByText(note, { exact: true }).count(), 1);
  assert.equal((await permission.innerText()).includes(note), true);
  assert.equal((await failed.innerText()).includes(note), false);
  assert.deepEqual(
    await page.evaluate(() => [window.started, window.writes]),
    [0, []],
  );
  const failedText = await failed.innerText();
  assert.match(failedText, /Check deployment/);
  assert.match(failedText, /Error · Task unlinked · /);
  assert.match(failedText, /Host: Local · Agent: DeepSeek · Session · Agent ID: 3/);
  const second = inbox.getByRole("button", {
    name: /^Open thread · Grok session Permission/,
  });
  await second.waitFor();
  assert.doesNotMatch(await inbox.innerText(), /\/tmp\/secret-note/);
  const secondText = await second.innerText();
  assert.match(secondText, /Permission · DEMO-5 · /);
  assert.match(secondText, /Host: Local · Agent: Grok · Session · Agent ID: 4/);
  await inbox.getByRole("button", { name: "Show permissions", exact: true }).click();
  await inbox.getByText("Showing permissions", { exact: true }).waitFor();
  await personalHeading.waitFor({ state: "hidden" });
  await failed.waitFor({ state: "detached" });
  await studioHeading.waitFor();
  await counts.waitFor();
  await inbox.getByRole("button", { name: "Show errors", exact: true }).click();
  await inbox.getByText("Showing errors", { exact: true }).waitFor();
  await studioHeading.waitFor({ state: "hidden" });
  await studioOther.waitFor({ state: "hidden" });
  await personalHeading.waitFor();
  await second.waitFor({ state: "detached" });
  await counts.waitFor();
  await inbox
    .getByText("Open the original thread in Paseo to decide. Team Kit does not resolve it.")
    .waitFor();
  await inbox.getByRole("button", { name: "Show all", exact: true }).click();
  await inbox.getByText("Showing all", { exact: true }).waitFor();
  await studioHeading.waitFor();
  await studioOther.waitFor();
  await personalHeading.waitFor();
  const inboxButtons = await inbox.getByRole("button").allInnerTexts();
  for (const forbidden of ["Resolve", "Retry", "Start", "Dismiss"])
    assert.ok(!inboxButtons.some((text) => new RegExp("^" + forbidden + "(\\b|$)").test(text)));
  await preview(page, width, "inbox", counts);
  await checkAccessibleButton(page, "Show all");
  await audit(page, "inbox " + width);
  await search.fill("no matching workspace");
  await counts.waitFor();
  for (const name of [
    "Studio Main 1 permission Open workspace",
    "Personal Main 1 error Open workspace",
  ])
    await inbox
      .getByRole("button", {
        name,
        exact: true,
      })
      .waitFor();
  await studioHeading.waitFor();
  await personalHeading.waitFor();
  await permission.waitFor();
  await failed.waitFor();
  await permission.click();
  await failed.click();
  assert.deepEqual(await page.evaluate(() => window.opened), [
    { serverId: "h", agentId: "2" },
    { serverId: "h", agentId: "3" },
  ]);
  // The same ref must not open a different agent's snapshot.
  await page.evaluate(() => window.updateSession({ id: "wrong" }));
  await permission.waitFor({ state: "detached" });
  await page.evaluate(() => window.updateSession({ id: "2", hostId: "wrong" }));
  await permission.waitFor({ state: "hidden" });
  await inbox.getByText("1 permission · 1 error", { exact: true }).waitFor();
  await page.evaluate(() =>
    window.updateSession({
      hostId: "h",
      status: "idle",
      attentionReason: null,
    }),
  );
  await permission.waitFor({ state: "hidden" });
  await page.evaluate(() =>
    window.updateSession({ attentionReason: "permission" }),
  );
  await counts.waitFor();
  // The old workspace ref stays in the list while the snapshot changes project.
  await search.fill("");
  await page.evaluate(() => {
    window.savedRefs = window.refs;
    window.refs = window.refs.filter((a) => a.id !== "3");
  });
  await search.fill("main");
  await failed.waitFor({ state: "detached" });
  await inbox.getByText("2 permissions · 0 errors", { exact: true }).waitFor();
  await page.evaluate(() => {
    window.refs = window.savedRefs;
  });
  await search.fill("");
  await counts.waitFor();
  const oldLink = await failed.elementHandle();
  await page.evaluate(() => window.moveWorkspace("c"));
  await failed.waitFor({ state: "detached" });
  assert.equal(await oldLink.evaluate((el) => el.isConnected), false);
  await oldLink.evaluate((el) => el.click());
  assert.equal(await page.evaluate(() => window.opened.length), 2);
  await inbox
    .getByRole("button", {
      name: "Personal Main 1 error Open workspace",
    })
    .waitFor({ state: "detached" });
  await inbox.getByText("2 permissions · 0 errors", { exact: true }).waitFor();
  await page.evaluate(() => window.toggle(false));
  await inbox.waitFor({ state: "hidden" });
  await page.evaluate(() => {
    window.moveWorkspace(null);
    window.toggle(true);
  });
  await counts.waitFor();
  await page.evaluate(() => window.updateSession({ status: "running" }));
  await page.getByText("1 running", { exact: true }).waitFor();
  const before = await page.evaluate(() => window.liveSnapshot);
  // No host updates. The older error expires first, then the permission.
  await quota.waitFor();
  await page.clock.fastForward(239000);
  await quota.waitFor({ state: "detached" });
  await inbox.getByText("2 permissions · 0 errors", { exact: true }).waitFor();
  await page.clock.fastForward(62000);
  await inbox.waitFor({ state: "hidden" });
  await page.getByText("0 running", { exact: true }).waitFor();
  await page.getByText("0 need attention", { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.liveSnapshot), before);
  assert.deepEqual(
    await page.evaluate(() => [
      window.started,
      window.writes,
      window.opened.length,
    ]),
    [0, [], 2],
  );
  assert.deepEqual(errors, []);
  await page.close();
}

async function checkLiveCounts(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  page.setDefaultTimeout(3500);
  await page.setContent('<div id="root"></div>');
  await page.evaluate(() => {
    window.liveCase = true;
    window.reads = 0;
  });
  await page.addScriptTag({ content: script });
  const search = page.getByLabel("Search projects");
  await search.fill("main");
  const original = await search.elementHandle();
  const row = page.getByRole("button", {
    name: /Main.*main.*Enter office/,
    exact: true,
  });
  const counts = row.getByText("1 running · 1 need attention", { exact: true });
  await counts.waitFor();
  await page
    .getByText("1 project / 1 workspace · Recent first", { exact: true })
    .waitFor();
  // One session contributes once to each count, even after a second update.
  await page.evaluate(() => window.updateSession({ attentionReason: null }));
  await row.getByText("1 running", { exact: true }).waitFor();
  await page.evaluate(() =>
    window.updateSession({ attentionReason: "permission" }),
  );
  await counts.waitFor();
  await page.evaluate(() =>
    window.updateSession({ status: "idle", attentionReason: null }),
  );
  await counts.waitFor({ state: "hidden" });
  await row.waitFor();
  assert.doesNotMatch(
    await row.innerText(),
    /[1-9]\d* (running|need attention)/,
  );
  for (const name of ["Running", "Needs attention"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await row.waitFor({ state: "hidden" });
  }
  // Reappearing under the active filter also checks subscription continuity.
  await page.evaluate(() =>
    window.updateSession({ status: "running", attentionReason: "permission" }),
  );
  await counts.waitFor();
  assert.ok(
    await original.evaluate((el) => el.isConnected && el.value === "main"),
  );
  assert.equal(await page.evaluate(() => window.started), 0);
  await page.close();
}

async function checkPicker(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setContent(
    '<style>body{margin:0}#root{display:flex;flex-direction:column;height:100vh}</style><div id="root"></div>',
  );
  await page.evaluate(() => {
    window.pickerCase = true;
    window.reads = 0;
  });
  await page.addScriptTag({ content: script });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const search = page.getByLabel("Search projects");
  const main = button(/Main.*main.*Enter office/);
  const beta = button(/Staging.*beta.*Enter office/);
  const personal = button(/Personal.*Enter office/);
  const siblings = button("Project workspaces");
  const fits = async () =>
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  async function active(current) {
    for (const name of ["All", "Running", "Needs attention"]) {
      const control = button(name);
      await control.waitFor();
      const selected = await control.evaluate((el) =>
        ["aria-selected", "aria-pressed"].some(
          (attr) => el.getAttribute(attr) === "true",
        ),
      );
      assert.equal(selected, name === current, name);
    }
    await fits();
  }
  async function results(...expected) {
    for (const entry of [main, beta, personal]) {
      await entry.waitFor({
        state: expected.includes(entry) ? "visible" : "hidden",
      });
    }
  }
  async function office(title, excluded) {
    await siblings.waitFor();
    const agents = button("Agents · 1");
    if (width < 870) await agents.click();
    else await button("Switch workspace").waitFor();
    await page.getByText(title, { exact: true }).first().waitFor();
    for (const other of [excluded, "Private session"]) {
      assert.equal(await page.getByText(other, { exact: true }).count(), 0);
    }
    await fits();
    await preview(page, width, "office", page.getByText(title, { exact: true }).first());
    assert.equal(await page.evaluate(() => window.started), 0);
  }

  await active("All");
  await personal.waitFor();
  await button("Running").click();
  await active("Running");
  await results(beta);
  await search.fill("absent");
  await results();
  await active("Running");
  await button("All").click();
  await active("All");
  await button("Running").click();
  await search.fill("main");
  await results();
  await active("Running");
  await button("Needs attention").click();
  await active("Needs attention");
  assert.equal(await search.inputValue(), "main");
  await results(main);
  await search.fill("beta");
  await results();
  await button("Clear search").click();
  await active("Needs attention");
  await results(main);
  await search.fill("beta");
  await button("All").click();
  await active("All");
  assert.equal(await search.inputValue(), "beta");
  await results(beta);
  await beta.click();
  await office("Beta build", "Main failure");
  const switcher = page.getByRole("button", { name: /^Switch( workspace)?$/ });
  await button("New task").click();
  await button("Cancel").waitFor();
  for (const control of [siblings, switcher])
    assert.ok(await control.isDisabled());
  await button("Cancel").click();
  for (const control of [siblings, switcher])
    assert.ok(await control.isEnabled());
  await siblings.click();
  const target = button("Switch to Main · main, 0 running · 1 needs attention");
  await target.waitFor();
  assert.equal(
    await page.getByRole("button", { name: /^Switch to / }).count(),
    1,
  );
  if (width === 390 && process.env.TEAM_PREVIEW) {
    await page.evaluate(() => document.activeElement.blur());
    await page.screenshot({
      path: path.join(process.env.TEAM_PREVIEW, "switching.png"),
    });
  }
  await fits();
  await target.click();
  await office("Main failure", "Beta build");
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const single = await browser.newPage();
    single.setDefaultTimeout(3500);
    await single.setContent('<div id="root"></div>');
    await single.evaluate(() => {
      window.single = true;
      window.reads = 0;
    });
    await single.addScriptTag({ content: script });
    await single.getByText(/requested workspace is unavailable/).waitFor();
    assert.equal(await single.getByText("Team office").count(), 0);
    await single.getByRole("button", { name: /Main.*main.*Enter office/ }).click();
    await single.getByText("Discover ↗", { exact: true }).click();
    assert.match(
      await single
        .getByLabel("Goal, constraints and what counts as done")
        .inputValue(),
      /smallest experiment/,
    );
    await single.getByText("Cancel", { exact: true }).click();
    assert.equal(await single.evaluate(() => window.started), 0);
    await single.close();
    const blocked = await browser.newPage();
    blocked.setDefaultTimeout(3500);
    await blocked.setContent('<div id="root"></div>');
    await blocked.evaluate(() => {
      window.inboxCase = true;
      window.noNavigation = true;
      window.reads = 0;
    });
    await blocked.addScriptTag({ content: script });
    await blocked
      .getByRole("button", {
        name: /^Thread unavailable · Confirm changes Permission/,
      })
      .waitFor();
    assert.equal(
      await blocked.getByRole("button", { name: /^Thread unavailable/ }).count(),
      3,
    );
    assert.equal(
      await blocked.getByRole("button", { name: /^Open thread/ }).count(),
      0,
    );
    assert.equal(
      await blocked
        .getByRole("button", {
          name: /^Thread unavailable · Confirm changes Permission/,
        })
        .isDisabled(),
      true,
    );
    const blockedThread = blocked.getByRole("button", {
      name: /^Thread unavailable · Confirm changes Permission/,
    });
    await blockedThread.focus().catch(() => {});
    await blocked.keyboard.press("Enter");
    await blocked.keyboard.press("Space");
    assert.equal(await blocked.evaluate(() => window.opened.length), 0);
    assert.equal(await blocked.evaluate(() => window.started), 0);
    await blocked.close();
    const threads = await browser.newPage();
    threads.setDefaultTimeout(3500);
    await threads.setContent('<div id="root"></div>');
    await threads.evaluate(() => {
      window.inboxCase = true;
      window.reads = 0;
    });
    await threads.addScriptTag({ content: script });
    const confirm = threads.getByRole("button", {
      name: /^Open thread · Confirm changes Permission/,
    });
    await confirm.waitFor();
    await threads.getByRole("button", { name: "Show all", exact: true }).focus();
    const activeName = () =>
      threads.evaluate(
        () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.innerText.replace(/\s+/g, " "),
      );
    await threads.keyboard.press("Tab");
    assert.equal(await activeName(), "Show permissions");
    await threads.keyboard.press("Tab");
    assert.equal(await activeName(), "Show errors");
    await threads.keyboard.press("Tab");
    assert.equal(
      await activeName(),
      "Studio Main 1 permission Open workspace",
    );
    assert.equal(await threads.evaluate(() => window.opened.length), 0);
    await confirm.focus();
    await threads.keyboard.press("Enter");
    assert.deepEqual(await threads.evaluate(() => window.opened), [
      { serverId: "h", agentId: "2" },
    ]);
    const deployment = threads.getByRole("button", {
      name: /^Open thread · Check deployment Error/,
    });
    await deployment.focus();
    await threads.keyboard.press("Space");
    assert.deepEqual(await threads.evaluate(() => window.opened), [
      { serverId: "h", agentId: "2" },
      { serverId: "h", agentId: "3" },
    ]);
    assert.equal(await threads.evaluate(() => window.started), 0);
    assert.deepEqual(await threads.evaluate(() => window.writes), []);
    await threads.close();
    console.log("thread-keys OK");
    const byEnter = await browser.newPage();
    byEnter.setDefaultTimeout(3500);
    await byEnter.setContent('<div id="root"></div>');
    await byEnter.evaluate(() => {
      window.inboxCase = true;
      window.reads = 0;
    });
    await byEnter.addScriptTag({ content: script });
    const studio = byEnter.getByRole("button", {
      name: "Studio Main 1 permission Open workspace",
      exact: true,
    });
    await studio.waitFor();
    const before = await byEnter.evaluate(() => [
      window.opened.length,
      window.started,
      window.writes,
    ]);
    await studio.focus();
    await byEnter.keyboard.press("Enter");
    await studio.waitFor({ state: "detached" });
    await byEnter
      .getByText("Main · main · Local   ·   DEMO", { exact: true })
      .waitFor();
    assert.deepEqual(
      await byEnter.evaluate(() => [
        window.opened.length,
        window.started,
        window.writes,
      ]),
      before,
    );
    await byEnter.close();
    const bySpace = await browser.newPage();
    bySpace.setDefaultTimeout(3500);
    await bySpace.setContent('<div id="root"></div>');
    await bySpace.evaluate(() => {
      window.inboxCase = true;
      window.reads = 0;
    });
    await bySpace.addScriptTag({ content: script });
    const personal = bySpace.getByRole("button", {
      name: "Personal Main 1 error Open workspace",
      exact: true,
    });
    await personal.waitFor();
    await personal.focus();
    await bySpace.keyboard.press("Space");
    await personal.waitFor({ state: "detached" });
    await bySpace.getByText("Main · Local   ·   DEMO", { exact: true }).waitFor();
    assert.equal(await bySpace.evaluate(() => window.started), 0);
    assert.deepEqual(await bySpace.evaluate(() => window.writes), []);
    await bySpace.close();
    console.log("workspace-keys OK");
    const firstRun = await browser.newPage();
    firstRun.setDefaultTimeout(3500);
    await firstRun.setContent('<div id="root"></div>');
    await firstRun.addScriptTag({ content: script });
    const notice =
      "Choose a workspace, then select a task to preview an assignment. Start one assignment or approve a linked plan for managed execution.";
    await firstRun.getByText(notice, { exact: true }).waitFor();
    const skip = firstRun.getByRole("button", {
      name: "Skip first run",
      exact: true,
    });
    const border = () =>
      skip.evaluate((el) => getComputedStyle(el).borderTopColor);
    const idle = await border();
    await skip.focus();
    let focused = await border();
    for (let i = 0; focused === idle && i < 40; i++) {
      await firstRun.waitForTimeout(50);
      focused = await border();
    }
    assert.notEqual(focused, idle);
    await skip.blur();
    let restored = await border();
    for (let i = 0; restored !== idle && i < 40; i++) {
      await firstRun.waitForTimeout(50);
      restored = await border();
    }
    assert.equal(restored, idle);
    await firstRun.getByText(notice, { exact: true }).waitFor();
    assert.equal(await firstRun.evaluate(() => window.started), 0);
    await skip.press("Enter");
    await firstRun.getByText(notice, { exact: true }).waitFor({ state: "detached" });
    assert.equal(
      await firstRun
        .getByRole("button", { name: "Skip first run", exact: true })
        .count(),
      0,
    );
    assert.deepEqual(
      await firstRun.evaluate(() => [window.started, window.writes]),
      [0, []],
    );
    const keyButton = (name) => firstRun.getByRole("button", { name, exact: true }).first().press("Enter");
    await keyButton("Getting started");
    await firstRun.getByText(notice, { exact: true }).waitFor();
    await firstRun.getByText(/People with host access/).waitFor();
    await firstRun.evaluate(() => { window.boardAccess = "unlinked"; });
    await firstRun.getByLabel("Search projects").fill("main");
    await keyButton(/Main.*main.*Enter office/);
    await firstRun.getByText("Connect Tasks", { exact: true }).waitFor();
    for (const [access, heading] of [
      ["ambiguous", "Multiple linked boards"],
      [null, "Read-only board"],
    ]) {
      assert.equal(await firstRun.getByText("New task", { exact: true }).count(), 0);
      await firstRun.evaluate(value => {
        window.boardAccess = value;
        window.readonly = !value;
      }, access);
      await keyButton("Refresh");
      await firstRun.getByText(heading, { exact: true }).waitFor();
    }
    await firstRun.evaluate(() => { window.readonly = false; window.single = true; });
    await keyButton("Refresh");
    await firstRun.getByText("How it works", { exact: true }).waitFor();
    await firstRun.evaluate(() => { window.single = false; });
    await keyButton("Refresh");
    await keyButton("Task map");
    await keyButton("Expand DEMO-1");
    await keyButton("Open DEMO-4, New assignment, Ready");
    await keyButton("demo");
    await keyButton("Model M");
    await keyButton("Preview assignment");
    await firstRun.getByRole("button", { name: "Start assignment", exact: true }).waitFor();
    assert.deepEqual(await firstRun.evaluate(() => [window.started, window.writes]), [0, []]);
    const start = firstRun.getByRole("button", { name: "Start assignment", exact: true });
    const ring = await start.evaluate(el => getComputedStyle(el).borderTopColor);
    await start.focus();
    await firstRun.waitForFunction(([el, idle]) =>
      el === document.activeElement && getComputedStyle(el).borderTopColor !== idle,
      [await start.elementHandle(), ring]);
    assert.ok((await start.boundingBox()).height >= 44);
    await checkContrast(start);
    await audit(firstRun, "preview");
    const ax = await firstRun.context().newCDPSession(firstRun);
    const tree = await ax.send("Accessibility.getFullAXTree");
    const starts = tree.nodes.filter(n => !n.ignored && n.role.value === "button" &&
      n.name.value === "Start assignment");
    assert.equal(starts.length, 1);
    assert.ok(starts[0].properties.some(p => p.name === "focused" && p.value.value));
    await ax.detach();
    await firstRun.evaluate(() => { window.pendingStart = window.linked = "3"; });
    await keyButton("Close");
    await keyButton(/New assignment.*DEMO-4/);
    await firstRun.getByText(/blocked across all workspaces/).waitFor();
    assert.equal(await start.count(), 0);
    await keyButton("Verify pending link");
    await keyButton("Board adapter · 3");
    await keyButton("Confirm link");
    await firstRun.getByText(/blocked across all workspaces/).waitFor({ state: "hidden" });
    assert.deepEqual(await firstRun.evaluate(() => [window.started, window.writes, window.linked]), [0, ["attach"], "3"]);
    await firstRun.getByText(/Session · 3 · error · Attached in Tasks/).waitFor();
    await firstRun.evaluate(() => {
      window.liveId = "3";
      window.updateSession({ ...window.refs[3], labels: { task: "DEMO-4", role: "reviewer" } });
    });
    await firstRun.getByText(/reviewer · 3 · error · Attached in Tasks/).waitFor();
    await firstRun.evaluate(() => window.updateSession({
      lastActivityAt: new Date(Date.now() - 310000).toISOString(), labels: { task: "DEMO-4", role: "builder" },
    }));
    await firstRun.getByText(/builder · 3 · unknown · Attached in Tasks/).waitFor();
    await keyButton("Open original thread");
    assert.deepEqual(await firstRun.evaluate(() => window.opened.at(-1)), { serverId: "h", agentId: "3" });
    for (const change of [{ hostId: "wrong" }, { id: "wrong" }, { workspaceId: "b" },
      { labels: { task: "OTHER-1" } }]) {
      await firstRun.evaluate(delta => window.updateSession({ ...window.refs[3], ...delta }), change);
      await firstRun.getByText(/Session changed. Refresh and check Tasks/).waitFor();
      assert.equal(await firstRun.getByRole("button", { name: "Open original thread" }).count(), 0);
      await firstRun.evaluate(() => window.updateSession(window.refs[3]));
      await firstRun.getByText(/Session · 3 · error · Attached in Tasks/).waitFor();
    }
    await firstRun.evaluate(() => {
      window.linked = null;
      window.loseStart = true;
    });
    await keyButton("Close");
    await keyButton(/New assignment.*DEMO-4/);
    await keyButton("demo");
    await keyButton("Model M");
    await keyButton("Preview assignment");
    await start.evaluate(el => { el.click(); el.click(); });
    await firstRun.getByText(/Start blocked or unconfirmed/).waitFor();
    assert.ok(await start.isDisabled());
    await keyButton("Close");
    await keyButton("Switch workspace");
    await firstRun.getByLabel("Search projects").fill("beta");
    await keyButton(/Staging.*beta.*Enter office/);
    await keyButton(/New assignment.*DEMO-4/);
    await firstRun.getByText(/blocked across all workspaces/).waitFor();
    assert.equal(await start.count(), 0);
    assert.equal(await firstRun.getByText("Link an existing session").count(), 0);
    assert.deepEqual(await firstRun.evaluate(() => [window.started, window.writes]), [1, ["attach", "start"]]);
    await firstRun.close();
    console.log("first-run OK");
    for (const width of [320, 390, 1024, 1180]) {
      await checkManaged(browser, width);
      await checkInbox(browser, width);
      await checkRestricted(browser, width);
      await checkLiveCounts(browser, width);
      await checkPicker(browser, width);
      const p = await browser.newPage({ viewport: { width, height: 840 } });
      p.setDefaultTimeout(3000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.setContent(
        '<style>body{margin:0}#root{display:flex;flex-direction:column;height:100vh}</style><div id="root"></div>',
      );
      await p.evaluate((w) => {
        window.reads = 0;
        window.mode = w === 320 || w === 1024 ? "dark" : "light";
      }, width);
      await p.addScriptTag({ content: script });
      const click = async (name) =>
        await p.getByRole("button", { name, exact: true }).first().click();
      await p.getByText("Choose a project").waitFor();
      await audit(p, "chooser " + width);
      assert.equal(await p.getByText("Team office").count(), 0);
      await p.getByLabel("Search projects").fill("beta");
      await p.getByRole("button", { name: /Staging.*beta.*Enter office/ }).waitFor();
      await click("Clear search");
      await p.getByText("2 workspaces").click();
      if (process.env.TEAM_PREVIEW)
        await p.screenshot({
          path: process.env.TEAM_PREVIEW + "/picker" + width + ".png",
        });
      await click(/Main.*main.*Enter office/);
      await audit(p, "dashboard " + width);
      await preview(p, width, "dashboard", p.getByRole("button", { name: "Plan work", exact: true }).first());
      await checkPlan(p, width);
      await click("New task");
      await click("Launch");
      await p.getByText(/Anyone with board access/).waitFor();
      await p.getByLabel("Task title").fill("token=synthetic");
      await p.getByText(/Remove possible credentials before creating/).waitFor();
      assert.ok(await p.getByRole("button", { name: "Create task", exact: true }).isDisabled());
      await p.getByLabel("Task title").fill("Prepare release");
      assert.match(
        await p
          .getByLabel("Goal, constraints and what counts as done")
          .inputValue(),
        /rollback/,
      );
      await audit(p, "new task " + width);
      await preview(p, width, "create", p.getByLabel("Task title"));
      if (width === 390) {
        await p.evaluate(() => (window.lose = true));
        await click("Create task");
        await p.getByText(/may already exist/).waitFor();
        await click("Refresh");
        await p.getByText("Open existing DEMO-5").waitFor();
        assert(
          await p
            .getByRole("button", { name: "Create task", exact: true })
            .isDisabled(),
        );
        await click("Open existing DEMO-5");
        await click("Close");
      } else {
        await click("Cancel");
      }
      assert.equal(await p.evaluate(() => window.started), 0);
      await click("Session usage");
      await p
        .getByText(/120 in/)
        .first()
        .waitFor();
      await click("Rotate ↻");
      await click("Zoom in");
      await click("Fit room");
      if (width === 1180) {
        await click("Animate");
        await p.getByRole("button", { name: "Pause motion", exact: true }).waitFor();
        await p.emulateMedia({ reducedMotion: "reduce" });
        await p.getByRole("button", { name: "Animate", exact: true }).waitFor();
        await click("Animate");
        assert.equal(
          await p.getByRole("button", { name: "Pause motion", exact: true }).count(),
          0,
        );
        assert.equal(
          await p.getByRole("button", { name: "Animate", exact: true }).count(),
          1,
        );
        await p.emulateMedia({ reducedMotion: "no-preference" });
      }
      await click("Animate");
      await click("Pause motion");
      await click("Compact view");
      await click("Show room");
      await click("Capacity");
      await p.getByText(/12% left/).waitFor();
      await p.getByText(/<1% left/).waitFor();
      await p.getByText(/Paseo Usage.*5h window.*reset unknown/).waitFor();
      await click("Review queue");
      await p
        .getByText(/DEMO-2.*Thread links/)
        .first()
        .click();
      await checkHandoff(p, width);
      await click("Close");
      assert(
        await p
          .getByRole("button", { name: "Project workspaces", exact: true })
          .isEnabled(),
      );
      assert(
        await p
          .getByRole("button", { name: /^Switch( workspace)?$/ })
          .isEnabled(),
      );
      await click("Review queue");
      await click("Task map");
      await checkMap(p, width);
      await p.getByText(/Plan revision 2 · step 2/).waitFor();
      await click("demo");
      await click("Model M");
      assert.equal(await p.getByText("Preview assignment", { exact: true }).count(), 0);
      await click("Reviewer");
      if (width === 390) {
        for (const state of ["reserved", "locked", "unknown"]) {
          await p.evaluate(s => { window.checkoutState = s; }, state);
          await click("Preview assignment");
          await p.getByText(state === "reserved" ? /Checkout reserved/ : state === "locked" ? /Reservation in progress/ : /Cannot verify checkout/).waitFor();
          if (state === "reserved")
            await p.getByText(/DEMO-2 · builder · session ab123456.*Delivery unconfirmed/s).waitFor();
          assert.equal(await p.getByText("Start assignment").count(), 0);
          assert.equal(await p.evaluate(() => window.started), 0);
          await click("Cancel");
        }
        await p.evaluate(() => { window.checkoutState = "available"; });
      }
      await click("Preview assignment");
      await p.getByText(/Confirmed plan revision 2 · step 2/).waitFor();
      await p.getByText(/Prerequisites · DEMO-3 done/).waitFor();
      await p.getByText(/Project instructions · Run the fixture suite/).waitFor();
      await p.getByText(/Selected practice v1 · Compare the fixture/).waitFor();
      assert.equal(await p.evaluate(() => window.started), 0);
      if (width === 320) {
        await click("Link an existing session");
        await click("Board adapter · 3");
        await click("Confirm link");
        await p.getByText("Open original thread").waitFor();
        assert.equal(await p.getByText("Start assignment").count(), 0);
      } else {
        assert.equal(await p.evaluate(() => window.started), 0);
        await p
          .getByRole("button", { name: "Start assignment", exact: true })
          .focus();
        await p.keyboard.press(width === 390 ? "Space" : "Enter");
        await p.waitForFunction(
          () =>
            window.started === 1 &&
            window.linked === "new" &&
            window.agent === "new" &&
            window.launch.role === "reviewer" &&
            window.launch.workspaceId === "w",
        );
      }
      await p.evaluate(() => window.toggle(false));
      await p.getByText(/Host offline/).waitFor();
      await p.evaluate(() => window.toggle(true));
      await p.getByText("Team office").waitFor();
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      assert.deepEqual(errors, []);
      await p.close();
      console.log(width, "OK");
    }
    assert.deepEqual(violations, []);
  } finally {
    await browser.close();
  }
})();
