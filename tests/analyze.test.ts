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
    agents: [{ id: "a", label: "a", servers: ["s"] }],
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
    return [s.agents[0].id, a.trifecta, a.score, a.band, a.cuts[0]?.leg ?? null];
  });
  assert.deepEqual(results, [
    ["inbox_assistant", true, 75, "critical", "egress"],
    ["pr_reviewer", true, 75, "critical", "egress"],
    ["docs_helper", false, 2, "low", null],
    ["researcher", false, 5, "low", null],
    ["researcher", false, 20, "low", null],
    ["triage_bot", true, 72, "high", "egress"],
    ["researcher", false, 27, "medium", null],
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

/**
 * Two agents on separate servers. "reader" reads the untrusted source and can
 * write a shared store; "worker" reads that store, private data, and can send out.
 */
function chainConfig(): AgentConfig {
  return {
    name: "chain",
    description: "chain",
    agents: [
      { id: "reader", label: "reader", servers: ["s1"] },
      { id: "worker", label: "worker", servers: ["s2"] },
    ],
    credentials: [],
    servers: [
      { id: "s1", label: "s1", transport: "stdio" },
      { id: "s2", label: "s2", transport: "stdio" },
    ],
    tools: [
      { id: "read_mail", label: "read_mail", server: "s1", reads: ["mail"], writes: [] },
      { id: "file_note", label: "file_note", server: "s1", reads: [], writes: ["notes"] },
      { id: "read_notes", label: "read_notes", server: "s2", reads: ["notes"], writes: [] },
      { id: "read_db", label: "read_db", server: "s2", reads: ["db"], writes: [] },
      { id: "send", label: "send", server: "s2", reads: [], writes: ["out"] },
    ],
    resources: [
      { id: "mail", label: "mail", kind: "untrusted_source" },
      { id: "notes", label: "notes", kind: "data", sensitivity: "internal" },
      { id: "db", label: "db", kind: "data", sensitivity: "private" },
      { id: "out", label: "out", kind: "external" },
    ],
  };
}

test("untrusted text passed through a shared store completes the trifecta in the second agent", () => {
  const a = analyze(chainConfig());
  assert.equal(a.trifecta, true);
  assert.deepEqual(a.agents.map((x) => [x.agent, x.trifecta, x.taintedReads]), [
    ["reader", false, []],
    ["worker", true, ["notes"]],
  ]);
  assert.deepEqual(a.tainted, ["notes"]);
  assert.deepEqual(a.findings.find((f) => f.rule === "CHAINED_INPUT")!.subjects, ["notes"]);
  assert.deepEqual(a.agents[1].legs.untrusted_input, [{ tool: "read_notes", resource: "notes", mode: "read" }]);
});

test("a shared store is not tainted when the agent writing it never sees untrusted input", () => {
  const cfg = chainConfig();
  cfg.tools = cfg.tools.filter((t) => t.id !== "read_mail");
  const a = analyze(cfg);
  assert.equal(a.trifecta, false);
  assert.deepEqual(a.tainted, []);
  assert.ok(!a.findings.some((f) => f.rule === "CHAINED_INPUT"));
});

test("legs split across agents with nothing shared are not a trifecta", () => {
  const cfg = chainConfig();
  cfg.tools = cfg.tools.filter((t) => t.id !== "read_notes");
  cfg.tools.find((t) => t.id === "read_mail")!.reads.push("db"); // reader: untrusted + private, no way out
  const a = analyze(cfg);
  assert.equal(a.trifecta, false);
  assert.deepEqual(a.agents.map((x) => x.trifecta), [false, false]);
});

test("one agent writing a store it reads itself is not a chain", () => {
  const cfg = trifectaConfig();
  cfg.resources.push({ id: "scratch", label: "scratch", kind: "data", sensitivity: "internal" });
  cfg.tools.push({ id: "scratch_rw", label: "scratch_rw", server: "s", reads: ["scratch"], writes: ["scratch"] });
  const a = analyze(cfg);
  assert.deepEqual(a.tainted, []);
  assert.ok(!a.findings.some((f) => f.rule === "CHAINED_INPUT"));
});

test("chains of any length are followed", () => {
  const cfg = chainConfig();
  // reader -> notes -> middle -> handoff -> worker
  cfg.agents.splice(1, 0, { id: "middle", label: "middle", servers: ["s3"] });
  cfg.servers.push({ id: "s3", label: "s3", transport: "stdio" });
  cfg.resources.push({ id: "handoff", label: "handoff", kind: "data", sensitivity: "internal" });
  cfg.tools.push({ id: "relay", label: "relay", server: "s3", reads: ["notes"], writes: ["handoff"] });
  cfg.tools.find((t) => t.id === "read_notes")!.reads = ["handoff"];
  const a = analyze(cfg);
  assert.deepEqual(a.agents.map((x) => [x.agent, x.trifecta, x.taintedReads]), [
    ["reader", false, []],
    ["middle", false, ["notes"]],
    ["worker", true, ["handoff"]],
  ]);
  assert.deepEqual(a.tainted.sort(), ["handoff", "notes"]);
});

test("a server shared by two agents gives both of them its tools", () => {
  const cfg = chainConfig();
  cfg.agents[0].servers.push("s2"); // reader now also reaches read_db and send
  const a = analyze(cfg);
  assert.equal(a.agents[0].trifecta, true);
  assert.deepEqual(a.findings.find((f) => f.rule === "TRIFECTA")!.message.includes("reader, worker"), true);
});

test("with several agents in a trifecta, each cut removes that leg from all of them", () => {
  const cfg = chainConfig();
  cfg.agents[0].servers.push("s2");
  const before = analyze(cfg);
  const input = before.cuts.find((c) => c.leg === "untrusted_input")!;
  assert.deepEqual(input.edges.map((e) => e.tool).sort(), ["read_mail", "read_notes"]);
  for (const cut of before.cuts) {
    const after = analyze(applyCut(cfg, cut.edges));
    assert.equal(after.trifecta, false, cut.leg);
  }
});

test("the chain sample: neither agent alone has a trifecta, the chain does", () => {
  const chain = SAMPLES.find((s) => s.agents.length > 1)!;
  for (const agent of chain.agents) {
    // Each agent on its own, with the shared queue as plain internal data.
    const alone: AgentConfig = {
      ...chain,
      agents: [agent],
      servers: chain.servers.filter((s) => agent.servers.includes(s.id)),
      tools: chain.tools.filter((t) => agent.servers.includes(t.server)),
    };
    assert.equal(analyze(alone).trifecta, false, agent.id);
  }
  const a = analyze(chain);
  assert.deepEqual(a.agents.filter((x) => x.trifecta).map((x) => x.agent), ["refunds_agent"]);
  assert.deepEqual(a.tainted, ["ticket_queue"]);
});

// The two-agent lab sample must match the lab's Cedar policy (main at 2f25ad6):
// researcher gets search_docs and read_doc, writer gets publish, nothing else
// reaches the tool server. The handoff tools are demo code, not lab tools.
test("Identity Lab, both agents: matches the policy and flags RT-01's path", () => {
  const lab = SAMPLES.find((s) => s.name.startsWith("Identity Lab, researcher and writer"))!;
  const gateTools = (agent: string) => {
    const servers = lab.agents.find((a) => a.id === agent)!.servers.filter((s) => s.startsWith("lab_gate_"));
    return lab.tools.filter((t) => servers.includes(t.server)).map((t) => t.id).sort();
  };
  assert.deepEqual(gateTools("researcher"), ["read_doc", "search_docs"]);
  assert.deepEqual(gateTools("writer"), ["publish"]);

  const a = analyze(lab);
  assert.equal(a.trifecta, false); // the lab holds no private data
  assert.deepEqual(a.tainted, ["handoff"]);
  const writer = a.agents.find((x) => x.agent === "writer")!;
  assert.deepEqual(writer.taintedReads, ["handoff"]);
  assert.deepEqual(a.findings.find((f) => f.rule === "UNTRUSTED_TO_EGRESS")!.subjects, ["take_handoff", "publish"]);
  // The researcher alone can't send anything out: the allowlist removes publish.
  assert.deepEqual(a.agents.find((x) => x.agent === "researcher")!.legs.egress, []);
});
