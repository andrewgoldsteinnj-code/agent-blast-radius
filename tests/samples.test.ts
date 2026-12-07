import assert from "node:assert/strict";
import { test } from "node:test";

import { SAMPLES, sampleFromHash } from "../src/samples.ts";

test("a sample link picks that sample, counting from 1", () => {
  assert.equal(sampleFromHash("#sample=1", SAMPLES.length), 0);
  assert.equal(sampleFromHash("#sample=6", SAMPLES.length), 5);
  assert.equal(sampleFromHash(`#sample=${SAMPLES.length}`, SAMPLES.length), SAMPLES.length - 1);
});

test("anything else opens the first sample", () => {
  for (const h of ["", "#", "#sample=0", `#sample=${SAMPLES.length + 1}`, "#sample=-1", "#sample=abc", "#sample=1x", "#other=2", "#sample=1234", "sample=2"]) {
    assert.equal(sampleFromHash(h, SAMPLES.length), 0, h);
  }
});

test("a link can only choose a built-in sample, never carry a config", () => {
  assert.equal(sampleFromHash('#sample=2{"agents":[]}', SAMPLES.length), 0);
});
