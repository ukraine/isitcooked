import assert from "node:assert/strict";
import test from "node:test";
import { normalizeDomain } from "../bin/isitcooked.js";

test("normalizes https URLs and strips www", () => {
  assert.deepEqual(normalizeDomain("https://www.MyApp.com/path?x=1"), {
    ok: true,
    domain: "myapp.com",
  });
});

test("rejects reserved / example hosts", () => {
  assert.equal(normalizeDomain("foo.example").ok, false);
  assert.equal(normalizeDomain("localhost").ok, false);
});

test("rejects bare labels and IPs", () => {
  assert.equal(normalizeDomain("notadomain").ok, false);
  assert.equal(normalizeDomain("1.2.3.4").ok, false);
});
