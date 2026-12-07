import { test } from "node:test";
import assert from "node:assert/strict";

import { importMcpConfig } from "../src/importer.ts";
import { ConfigError, MAX_INPUT_BYTES, validateConfig } from "../src/model.ts";
import { analyze } from "../src/analyze.ts";

const SECRET_VALUE = "ghp_SUPERSECRETVALUE123";

const desktop = JSON.stringify({
  mcpServers: {
    "GitHub Server": { command: "npx", args: ["-y", "gh-mcp", "--token", SECRET_VALUE], env: { GITHUB_TOKEN: SECRET_VALUE, LOG_LEVEL: "debug" } },
    filesystem: { command: "node", args: ["fs.js", "/home/me/private"] },
    remote: { url: `https://example.test/mcp?key=${SECRET_VALUE}`, headers: { Authorization: `Bearer ${SECRET_VALUE}` } },
  },
});

test("a Claude Desktop style config becomes a valid draft", () => {
  const { config, notes } = importMcpConfig(desktop);
  assert.deepEqual(validateConfig(JSON.parse(JSON.stringify(config))), config);
  assert.equal(config.servers.length, 3);
  assert.deepEqual(config.servers.map((s) => s.transport), ["stdio", "stdio", "http"]);
  assert.equal(config.agents[0].servers.length, 3);
  assert.match(notes[0], /draft/i);
});

test("no secret value, argument, path or URL is copied into the output", () => {
  const { config, notes } = importMcpConfig(desktop);
  const out = JSON.stringify({ config, notes });
  for (const leak of [SECRET_VALUE, "/home/me/private", "example.test", "gh-mcp", "debug"]) {
    assert.ok(!out.includes(leak), `leaked ${leak}`);
  }
});

test("secret-looking setting names give a cautious credential, others do not", () => {
  const { config } = importMcpConfig(desktop);
  assert.equal(config.credentials.length, 2);
  assert.ok(config.credentials.every((c) => c.expires === "never" && c.scopes.length === 0));
  assert.equal(config.servers.find((s) => s.label === "filesystem")?.credential, undefined);
});

test("VS Code style 'servers' key works, and ids are made safe and unique", () => {
  const { config } = importMcpConfig(JSON.stringify({ servers: { "A B!": { command: "x" }, "a-b": { command: "y" }, "9lives": { command: "z" } } }));
  const ids = config.servers.map((s) => s.id);
  assert.equal(new Set(ids).size, 3);
  for (const id of ids) assert.match(id, /^[a-z][a-z0-9_-]{0,47}$/);
  validateConfig(JSON.parse(JSON.stringify(config)));
});

test("a draft with no tool resources has no leg or trifecta finding, and says its score is not meaningful", () => {
  const { config, notes } = importMcpConfig(desktop);
  const a = analyze(config);
  assert.ok(!a.findings.some((f) => f.rule === "TRIFECTA"));
  assert.match(notes[0], /not meaningful/);
});

test("bad input is refused", () => {
  assert.throws(() => importMcpConfig("{"), ConfigError);
  assert.throws(() => importMcpConfig("[]"), /mcpServers/);
  assert.throws(() => importMcpConfig('{"mcpServers":{}}'), /no MCP servers/);
  assert.throws(() => importMcpConfig('{"mcpServers":{"a":1}}'), /not an object/);
  assert.throws(() => importMcpConfig(" ".repeat(MAX_INPUT_BYTES + 1)), /larger than/);
  const many = Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`s${i}`, { command: "x" }]));
  assert.throws(() => importMcpConfig(JSON.stringify({ mcpServers: many })), /more than 50/);
});
