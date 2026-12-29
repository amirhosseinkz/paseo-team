// Run from the checkout root. Only execute revisions you have reviewed.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const commit = ref => git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}");
const baseline = commit(process.argv[2] || "v1.0.0");
const candidate = commit("HEAD");
assert.notEqual(baseline, candidate);
const root = fs.mkdtempSync(path.join(os.tmpdir(), "team-kit-rehearsal-"));
const active = path.join(root, "active");
const home = path.join(root, "home");
fs.mkdirSync(home);
const testEnv = { ...process.env, HOME: home, NO_COLOR: "1" };
const results = [];

function prepare(name, revision) {
  const folder = path.join(root, name);
  fs.mkdirSync(folder);
  const archive = path.join(root, name + ".tar");
  execFileSync("git", ["archive", "--format=tar", "-o", archive, revision]);
  execFileSync("tar", ["-xf", archive, "-C", folder]);
  const manifest = JSON.parse(fs.readFileSync(path.join(folder, "paseo-plugin.json")));
  assert.equal(manifest.id, "team-kit");
  for (const file of ["index.client.tsx", "index.server.ts", "package-lock.json"])
    assert.ok(fs.statSync(path.join(folder, file)).isFile());
  execFileSync("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--prefer-offline"], {
    cwd: folder, stdio: "inherit",
  });
  return folder;
}

function verify(stage, revision) {
  const archived = git("ls-tree", "-r", "--name-only", revision).split("\n");
  function inventory(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
      if (dir === active && entry.name === "node_modules") return [];
      const file = path.join(dir, entry.name);
      return entry.isDirectory() ? inventory(file) : [path.relative(active, file)];
    });
  }
  assert.deepEqual(inventory(active).sort(), [...archived].sort());
  for (const file of archived) {
    const bytes = fs.readFileSync(path.join(active, file));
    assert.ok(bytes.equals(execFileSync("git", ["show", revision + ":" + file], {
      maxBuffer: 32 * 1024 * 1024,
    })), "Revision mismatch at " + file);
  }
  execFileSync("npm", ["run", "typecheck"], { cwd: active, env: testEnv, stdio: "inherit" });
  const output = execFileSync("npm", ["test"], { cwd: active, encoding: "utf8",
    env: testEnv });
  const passed = Number(output.match(/\bpass (\d+)/)?.[1]);
  assert.ok(passed > 0 && /\bfail 0\b/.test(output), "Missing passing test summary");
  execFileSync(process.execPath, [path.join(__dirname, "rehearse-state.cjs"), root, stage],
    { cwd: active, env: testEnv, stdio: "inherit" });
  if (stage === "upgrade") {
    const manifest = JSON.parse(fs.readFileSync(path.join(active, "paseo-plugin.json")));
    const pkg = JSON.parse(fs.readFileSync(path.join(active, "package.json")));
    assert.equal(pkg.name, manifest.id);
    assert.equal(manifest.requirements.paseo, ">=" + pkg.devDependencies["@getpaseo/plugin"]);
    const [archive] = JSON.parse(execFileSync("npm", [
      "pack", "--ignore-scripts", "--offline", "--cache", path.join(root, "cache"), "--json", "--pack-destination", root,
    ], { cwd: active, env: testEnv, encoding: "utf8" }));
    const expected = archived.filter(name =>
      /^(client|shared|server)\/[a-zA-Z0-9_-]+\.tsx?$/.test(name) ||
      ["package.json", "paseo-plugin.json", "index.client.tsx", "index.server.ts", "README.md", "OVERVIEW.md"].includes(name));
    assert.deepEqual(archive.files.map(f => f.path).sort(), expected.sort());
    const unpacked = path.join(root, "unpacked");
    fs.mkdirSync(unpacked);
    execFileSync("tar", ["-xzf", path.join(root, archive.filename), "-C", unpacked]);
    for (const name of expected)
      assert.ok(fs.readFileSync(path.join(unpacked, "package", name)).equals(
        fs.readFileSync(path.join(active, name))), "Packaged content mismatch at " + name);
    console.log(expected.length, "package files verified against source", manifest.requirements.paseo);
  }
  results.push({ stage, revision, passed });
  console.log(stage, revision, passed, "tests passed");
}

try {
  const previous = prepare("previous", baseline);
  const next = prepare("candidate", candidate);
  fs.renameSync(previous, active);
  verify("baseline", baseline);
  fs.renameSync(active, previous);
  fs.renameSync(next, active);
  verify("upgrade", candidate);
  fs.renameSync(active, next);
  fs.renameSync(previous, active);
  verify("rollback", baseline);
  assert.equal(results[0].passed, results[2].passed);
  console.log("Isolated rehearsal complete. No live plugin, board or session changes.");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
