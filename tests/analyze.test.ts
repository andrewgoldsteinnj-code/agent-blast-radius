import { test } from "node:test";
import assert from "node:assert/strict";

import { analyze, applyCut, bandOf, POINTS } from "../src/analyze.ts";
import type { AgentConfig } from "../src/model.ts";
import { SAMPLES } from "../src/samples.ts";

/** A minimal trifecta: one tool per leg. */
function trifectaConfig(): AgentConfig {
  return {
    name: "t",
    description: "t",
    agent: { id: "a", label: "a" },
    credentials: [],
    servers: [{ id: "s", label: "s", transport: "stdio" }],
    tools: [
      { id: "read_mail", label: "read_mail", server: "s", reads: ["mail"], writes: [] },
      { id: "read_db", label: "read_db", server: "s", reads: ["db"], writes: [] },
      { id: "send", label: "send", server: "s", reads: [], writes: ["out"] },
    ],
    resources: [
      { id: "mail", label: "mail", kind: "untrusted_source" },
      { id: "db", label: "db", kind: "data", sensitivity: "private" },
      { id: "out", label: "out", kind: "external" },
    ],
  };
}

test("all three legs make a trifecta", () => {
  const a = analyze(trifectaConfig());
  assert.equal(a.trifecta, true);
  assert.equal(a.findings[0].rule, "TRIFECTA");
  assert.deepEqual(a.findings[0].subjects.sort(), ["read_db", "read_mail", "send"]);
});

test("any two legs are not a trifecta", () => {
  for (const drop of ["read_mail", "read_db", "send"]) {
    const cfg = trifectaConfig();
    cfg.tools = cfg.tools.filter((t) => t.id !== drop);
    assert.equal(analyze(cfg).trifecta, false, `without ${drop}`);
  }
});

test("internal and public data do not count as the private-data leg", () => {
  for (const sensitivity of ["internal", "public"] as const) {
    const cfg = trifectaConfig();
    cfg.resources[1] = { id: "db", label: "db", kind: "data", sensitivity };
    assert.equal(analyze(cfg).trifecta, false, sensitivity);
  }
});

test("writing private data is not egress, and reading it is not untrusted input", () => {
  const cfg = trifectaConfig();
  cfg.tools[2].writes = ["db"]; // the only "write" now goes to a private store, not outside
  const a = analyze(cfg);
  assert.equal(a.trifecta, false);
  assert.ok(a.findings.some((f) => f.rule === "PRIVATE_WRITE"));
});

test("untrusted input plus a way out, without private data, is flagged on its own", () => {
  const cfg = trifectaConfig();
  cfg.tools = cfg.tools.filter((t) => t.id !== "read_db");
  const rules = analyze(cfg).findings.map((f) => f.rule);
  assert.ok(rules.includes("UNTRUSTED_TO_EGRESS"));
  assert.ok(!rules.includes("TRIFECTA"));
});

test("the score is the sum of the findings' points, and every point has a rule", () => {
  const a = analyze(trifectaConfig());
  const expected = POINTS.TRIFECTA + POINTS.UNTRUSTED_INPUT + POINTS.PRIVATE_READ + POINTS.EGRESS;
  assert.equal(a.score, expected);
  assert.equal(a.findings.reduce((s, f) => s + f.points, 0), expected);
});

test("points are counted once per resource, not once per tool", () => {
  const cfg = trifectaConfig();
  cfg.tools.push({ id: "read_db_again", label: "x", server: "s", reads: ["db"], writes: [] });
  const priv = analyze(cfg).findings.find((f) => f.rule === "PRIVATE_READ")!;
  assert.equal(priv.points, POINTS.PRIVATE_READ);
});

test("the score is capped at 100", () => {
  const cfg = trifectaConfig();
  for (let i = 0; i < 30; i++) {
    cfg.resources.push({ id: `p${i}`, label: "p", kind: "data", sensitivity: "private" });
    cfg.tools[1].reads.push(`p${i}`);
  }
  assert.equal(analyze(cfg).score, 100);
});

test("only credentials a server uses add points", () => {
  const cfg = trifectaConfig();
  cfg.credentials = [
    { id: "used", label: "u", expires: "never", scopes: [] },
    { id: "unused", label: "n", expires: "never", scopes: [] },
    { id: "long", label: "l", expires: "long", scopes: [] },
  ];
  cfg.servers = [
    { id: "s", label: "s", transport: "stdio", credential: "used" },
    { id: "s2", label: "s2", transport: "http", credential: "long" },
  ];
  const a = analyze(cfg);
  assert.deepEqual(a.findings.find((f) => f.rule === "CREDENTIAL_NEVER_EXPIRES")!.subjects, ["used"]);
  assert.deepEqual(a.findings.find((f) => f.rule === "CREDENTIAL_LONG_LIVED")!.subjects, ["long"]);
});

test("bands", () => {
  assert.equal(bandOf(0), "low");
  assert.equal(bandOf(24), "low");
  assert.equal(bandOf(25), "medium");
  assert.equal(bandOf(50), "high");
  assert.equal(bandOf(75), "critical");
});

test("cut options are ordered by fewest permissions, ties go egress first", () => {
  const cfg = trifectaConfig();
  cfg.resources.push({ id: "db2", label: "db2", kind: "data", sensitivity: "private" });
  cfg.tools[1].reads.push("db2");
  const a = analyze(cfg);
  assert.deepEqual(a.cuts.map((c) => [c.leg, c.edges.length]), [
    ["egress", 1],
    ["untrusted_input", 1],
    ["private_data", 2],
  ]);
});

test("applying any suggested cut breaks the trifecta and lowers the score", () => {
  for (const sample of [trifectaConfig(), ...SAMPLES]) {
    const before = analyze(sample);
    for (const cut of before.cuts) {
      const after = analyze(applyCut(sample, cut.edges));
      assert.equal(after.trifecta, false, `${sample.name}: cutting ${cut.leg}`);
      assert.ok(after.score < before.score, `${sample.name}: cutting ${cut.leg}`);
    }
  }
});

test("applyCut removes only the named permissions and leaves the input alone", () => {
  const cfg = trifectaConfig();
  const snapshot = JSON.stringify(cfg);
  const out = applyCut(cfg, [{ tool: "send", resource: "out", mode: "write" }]);
  assert.equal(JSON.stringify(cfg), snapshot);
  assert.deepEqual(out.tools.find((t) => t.id === "send")!.writes, []);
  assert.deepEqual(out.tools.find((t) => t.id === "read_db")!.reads, ["db"]);
});

test("no trifecta means no cut suggestions", () => {
  const cfg = trifectaConfig();
  cfg.tools.pop();
  assert.deepEqual(analyze(cfg).cuts, []);
});

test("reachable lists only resources some tool touches", () => {
  const cfg = trifectaConfig();
  cfg.resources.push({ id: "unused", label: "u", kind: "data", sensitivity: "private" });
  assert.deepEqual(analyze(cfg).reachable.sort(), ["db", "mail", "out"]);
});

// The samples are what a visitor sees first, so pin their headline results.
test("sample results", () => {
  const results = SAMPLES.map((s) => {
    const a = analyze(s);
    return [s.agent.id, a.trifecta, a.score, a.band, a.cuts[0]?.leg ?? null];
  });
  assert.deepEqual(results, [
    ["inbox_assistant", true, 75, "critical", "egress"],
    ["pr_reviewer", true, 75, "critical", "egress"],
    ["docs_helper", false, 2, "low", null],
    ["researcher", false, 5, "low", null],
    ["researcher", false, 20, "low", null],
  ]);
});

// The lab samples must match the lab's Cedar policy: the enforced researcher has
// only the read tools, and only the hypothetical one can reach publish.
test("Identity Lab samples: the allowlist is what removes the way out", () => {
  const [enforced, open] = SAMPLES.slice(3).map(analyze);
  assert.deepEqual(enforced.findings.map((f) => f.rule), ["UNTRUSTED_INPUT"]);
  assert.deepEqual(enforced.legs.egress, []);
  assert.ok(open.findings.some((f) => f.rule === "UNTRUSTED_TO_EGRESS"));
  assert.deepEqual(SAMPLES[3].tools.map((t) => t.id), ["search_docs", "read_doc"]);
});
