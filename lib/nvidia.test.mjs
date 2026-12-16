// Run: node --test lib/nvidia.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseJson, str } from "./nvidia.js";

test("parseJson finds the JSON however the model wraps it", () => {
  assert.deepEqual(parseJson('{"a":1}'), { a: 1 });
  assert.deepEqual(parseJson('Sure!\n```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJson('Use {braces} like this: {"a":{"b":2}}'), { a: { b: 2 } });
  assert.equal(parseJson("no json here"), null);
  assert.equal(parseJson('{"a": 1'), null);
  assert.equal(parseJson(""), null);
});

test("str only keeps strings, trimmed and capped", () => {
  assert.equal(str("  hi  ", 10), "hi");
  assert.equal(str("abcdef", 3), "abc");
  assert.equal(str(["a"], 10), "");
  assert.equal(str(null, 10), "");
});
