import { test } from "node:test";
import assert from "node:assert/strict";

import { ConfigError, MAX_INPUT_BYTES, parseConfig, validateConfig } from "../src/model.ts";
import { SAMPLES } from "../src/samples.ts";

const base = () => structuredClone(SAMPLES[0]) as unknown as Record<string, any>;

function rejects(mutate: (c: Record<string, any>) => void, pattern: RegExp) {
  const cfg = base();
  mutate(cfg);
  assert.throws(() => validateConfig(cfg), (e: unknown) => e instanceof ConfigError && pattern.test(e.message));
}

test("every sample is a valid config", () => {
  for (const s of SAMPLES) assert.deepEqual(parseConfig(JSON.stringify(s)), s);
});

test("bad JSON and non-objects are refused", () => {
  assert.throws(() => parseConfig("{"), /not valid JSON/);
  assert.throws(() => parseConfig("[]"), /must be a JSON object/);
  assert.throws(() => parseConfig("null"), /must be a JSON object/);
});

test("oversized input is refused before parsing", () => {
  assert.throws(() => parseConfig(" ".repeat(MAX_INPUT_BYTES + 1)), /larger than/);
});

test("duplicate ids are refused, across kinds too", () => {
  rejects((c) => c.tools.push({ ...c.tools[0] }), /duplicate id "read_inbox"/);
  rejects((c) => (c.tools[0].id = "customer_records"), /duplicate id/);
  rejects((c) => (c.tools[0].id = "inbox_assistant"), /duplicate id/);
});

test("dangling references are refused", () => {
  rejects((c) => (c.tools[0].server = "nope"), /unknown server "nope"/);
  rejects((c) => c.tools[0].reads.push("nope"), /unknown resource "nope"/);
  rejects((c) => c.tools[0].writes.push("nope"), /unknown resource "nope"/);
  rejects((c) => (c.servers[0].credential = "nope"), /unknown credential "nope"/);
});

test("direction rules: external is write-only, untrusted sources are read-only", () => {
  rejects((c) => c.tools[0].reads.push("outbound_email"), /can only be written to/);
  rejects((c) => c.tools[0].writes.push("inbound_email"), /can only be read from/);
});

test("ids must be plain lowercase identifiers", () => {
  // Blocks ids such as "__proto__" and markup in ids.
  for (const bad of ["__proto__", "<img>", "A", "1x", "", "x".repeat(49)]) {
    rejects((c) => (c.tools[0].id = bad), /must be|non-empty/);
  }
});

test("enums are checked", () => {
  rejects((c) => (c.resources[0].kind = "file"), /"kind" must be one of/);
  rejects((c) => (c.resources[2].sensitivity = "secret"), /"sensitivity" must be one of/);
  rejects((c) => delete c.resources[2].sensitivity, /"sensitivity" must be one of/);
  rejects((c) => (c.resources[0].sensitivity = "private"), /only applies to kind "data"/);
  rejects((c) => (c.credentials[0].expires = "soon"), /"expires" must be one of/);
  rejects((c) => (c.servers[0].transport = "sse"), /"transport" must be one of/);
});

test("labels are length-limited and lists are size-limited", () => {
  rejects((c) => (c.tools[0].label = "x".repeat(121)), /longer than 120/);
  rejects((c) => (c.tools = Array.from({ length: 201 }, (_, i) => ({ ...c.tools[0], id: `t${i}` }))), /more than 200/);
});

test("labels may contain markup characters; they are data, escaped by the page", () => {
  const cfg = base();
  cfg.tools[0].label = '<script>alert("x")</script>';
  assert.equal(validateConfig(cfg).tools[0].label, '<script>alert("x")</script>');
});

test("the v0.1 single-agent shorthand still loads, connected to every server", () => {
  const cfg = base();
  const [agent] = cfg.agents;
  delete cfg.agents;
  cfg.agent = { id: agent.id, label: agent.label };
  assert.deepEqual(validateConfig(cfg).agents, [{ id: "inbox_assistant", label: "Inbox assistant", servers: ["mail_server", "crm_server"] }]);
});

test("agents are checked", () => {
  rejects((c) => (c.agent = { id: "x", label: "x" }), /not both/);
  rejects((c) => delete c.agents, /"agents" must be a list/);
  rejects((c) => (c.agents = []), /at least one agent/);
  rejects((c) => c.agents[0].servers.push("nope"), /unknown server "nope"/);
  rejects((c) => c.agents[0].servers.push("mail_server"), /lists a server twice/);
  rejects((c) => c.agents[0].servers.pop(), /server "crm_server" is not connected to any agent/);
  rejects((c) => c.agents.push({ id: "mail_server", label: "x", servers: [] }), /duplicate id "mail_server"/);
});
