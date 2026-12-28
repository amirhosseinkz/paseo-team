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
  if (!process.env.TEAM_PREVIEW || ![390, 1180].includes(width)) return;
  await anchor.evaluate((el) => {
    document.activeElement.blur();
    el.scrollIntoView({ block: "center" });
  });
  await page.screenshot({
    path: path.join(process.env.TEAM_PREVIEW, name + "-" + width + ".png"),
    animations: "disabled",
  });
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
  async function guarded() {
    for (const target of [
      "Close",
      "New task",
      "Project workspaces",
      width < 870 ? "Switch" : "Switch workspace",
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
  await prepare.click();
  const review = button("Review handoff");
  assert(await review.isDisabled());
  assert(await button("Close").isDisabled());
  assert.equal(await button("Post").count(), 0);
  const fields = [
    [/Summarize the task goal/, "Check task links"],
    [/Who was writing/, "Unconfirmed"],
    [/Which revision/, "Pending inspection"],
    [/What remains unknown/, "Waiting for confirmation"],
    [/Who should do what/, "Check the original thread"],
  ];
  for (const [label, value] of fields) await page.getByLabel(label).fill(value);
  const evidence = page.getByLabel(/Which revision/);
  for (const example of [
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
  const body = [
    "DEMO-2 · Handoff",
    "Goal: Check task links",
    "Previous writer: Unconfirmed",
    "Evidence: No checks yet",
    "Blockers: Waiting for confirmation",
    "Next step: Check the original thread",
  ].join("\n");
  const draft = page.getByText(body, { exact: true });
  await draft.waitFor();
  await preview(page, width, "handoff", draft);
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
    await draft.waitFor();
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
  await button("Enter Studio / Main / main").click();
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
    name: "Enter Studio / Main / main",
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
  const main = button("Enter Studio / Main / main");
  const beta = button("Enter Studio / Staging / beta");
  const personal = button("Enter Personal / Personal");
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
    await single.getByLabel("Enter Studio / Main / main").click();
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
    for (const width of [320, 390, 1024, 1180]) {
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
      assert.equal(await p.getByText("Team office").count(), 0);
      await p.getByLabel("Search projects").fill("beta");
      await p.getByLabel("Enter Studio / Staging / beta").waitFor();
      await click("Clear search");
      await p.getByText("2 workspaces").click();
      if (process.env.TEAM_PREVIEW)
        await p.screenshot({
          path: process.env.TEAM_PREVIEW + "/picker" + width + ".png",
        });
      await click("Enter Studio / Main / main");
      await click("New task");
      await click("Launch");
      await p.getByText(/Anyone with board access/).waitFor();
      await p.getByLabel("Task title").fill("Prepare release");
      assert.match(
        await p
          .getByLabel("Goal, constraints and what counts as done")
          .inputValue(),
        /rollback/,
      );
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
      await click("Animate");
      await click("Pause motion");
      await click("Compact view");
      await click("Show room");
      await click("Capacity");
      await p.getByText(/12% left/).waitFor();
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
      await click("Reviewer");
      await click("demo");
      await click("Model M");
      await click("Preview assignment");
      assert.equal(await p.evaluate(() => window.started), 0);
      if (width === 320) {
        await click("Link an existing session");
        await click("Board adapter · 3");
        await click("Confirm link");
        await p.getByText("Open original thread").waitFor();
        assert.equal(await p.getByText("Start assignment").count(), 0);
      } else {
        await click("Start assignment");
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
  } finally {
    await browser.close();
  }
})();
