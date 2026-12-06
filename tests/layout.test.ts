import { test } from "node:test";
import assert from "node:assert/strict";

import { BOX_H, BOX_W, layout } from "../src/layout.ts";
import { SAMPLES } from "../src/samples.ts";

test("every agent, server, tool and resource gets exactly one box", () => {
  for (const s of SAMPLES) {
    const l = layout(s);
    const ids = [...s.agents.map((x) => x.id), ...s.servers.map((x) => x.id), ...s.tools.map((x) => x.id), ...s.resources.map((x) => x.id)];
    assert.deepEqual([...l.boxes.keys()].sort(), ids.sort());
  }
});

test("boxes stay inside the canvas and never overlap", () => {
  for (const s of SAMPLES) {
    const l = layout(s);
    const boxes = [...l.boxes.values()];
    for (const b of boxes) {
      assert.ok(b.x >= 0 && b.y >= 0 && b.x + BOX_W <= l.width && b.y + BOX_H <= l.height, `${b.id} in bounds`);
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        const apart = a.x + BOX_W <= b.x || b.x + BOX_W <= a.x || a.y + BOX_H <= b.y || b.y + BOX_H <= a.y;
        assert.ok(apart, `${a.id} and ${b.id} overlap`);
      }
    }
  }
});

test("links connect the agent to its servers and each server to its tools", () => {
  const s = SAMPLES[0];
  const l = layout(s);
  assert.equal(l.links.length, s.servers.length + s.tools.length);
  assert.ok(l.links.some(([a, b]) => a === "inbox_assistant" && b === "mail_server"));
  assert.ok(l.links.some(([a, b]) => a === "mail_server" && b === "send_email"));
});

test("a server box names its credential and how long it lives", () => {
  const box = layout(SAMPLES[0]).boxes.get("crm_server")!;
  assert.equal(box.detail, "CRM API key (never expires)");
});

test("each agent links only to its own servers", () => {
  const s = SAMPLES.find((x) => x.agents.length > 1)!;
  const l = layout(s);
  const agentLinks = l.links.filter(([a]) => s.agents.some((x) => x.id === a));
  assert.deepEqual(agentLinks, s.agents.flatMap((a) => a.servers.map((srv) => [a.id, srv])));
  assert.ok(!agentLinks.some(([a, b]) => a === "triage_bot" && b === "billing_server"));
});
