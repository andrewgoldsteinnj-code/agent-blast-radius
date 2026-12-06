// Checks the repo settings that the secure template depends on, so a later
// change can't quietly undo them (same checks as the Identity Lab's
// tests/test_repo_hygiene.py, ported to Node).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const workflows = readdirSync(new URL("../.github/workflows/", import.meta.url)).filter((f) => /\.ya?ml$/.test(f));

test("every action is pinned to a full commit SHA", () => {
  for (const wf of workflows) {
    for (const line of read(`.github/workflows/${wf}`).split("\n")) {
      const m = line.match(/uses:\s*([^\s#]+)/);
      if (!m) continue;
      assert.match(m[1], /@[0-9a-f]{40}$/, `${wf}: ${m[1]}`);
    }
  }
});

test("CI runs the shared appsec-pipeline on the lockfile (D8)", () => {
  const ci = read(".github/workflows/ci.yml");
  assert.match(ci, /uses: andrewgoldsteinnj-code\/appsec-pipeline\/\.github\/workflows\/appsec\.yml@[0-9a-f]{40}\b/);
  assert.match(ci, /osv-lockfiles: "package-lock\.json"/);
  for (const off of ["secret-scan: false", "dependency-scan: false", "sast: false"]) {
    assert.ok(!ci.includes(off), `CI turns off a scan: ${off}`);
  }
});

test("every workflow's token is read-only", () => {
  for (const wf of workflows) {
    const text = read(`.github/workflows/${wf}`);
    assert.match(text, /^permissions:\n\s+contents: read\s*$/m, wf);
    assert.doesNotMatch(text, /:\s*write\b/, wf);
  }
});

test("CODEOWNERS covers the workflows, the tests and the threat model", () => {
  const owners = read(".github/CODEOWNERS");
  for (const path of ["/.github/", "/tests/", "/THREAT_MODEL.md"]) assert.ok(owners.includes(path), path);
});

test("Dependabot watches npm and Actions", () => {
  const cfg = read(".github/dependabot.yml");
  assert.match(cfg, /package-ecosystem: "npm"/);
  assert.match(cfg, /package-ecosystem: "github-actions"/);
});

test("dev dependencies are pinned to exact versions and the lockfile agrees", () => {
  const pkg = JSON.parse(read("package.json"));
  const lock = JSON.parse(read("package-lock.json"));
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), [], "no runtime dependencies");
  for (const [name, version] of Object.entries(pkg.devDependencies ?? {})) {
    assert.match(String(version), /^\d+\.\d+\.\d+$/, `${name} must be an exact version`);
    assert.equal(lock.packages[`node_modules/${name}`]?.version, version, `${name} lockfile version`);
  }
});

test("the page forbids network calls and third-party scripts", () => {
  const html = read("site/index.html");
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /script-src 'self'/);
  assert.doesNotMatch(html, /https?:\/\//);
});
