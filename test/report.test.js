import assert from "node:assert/strict";
import test from "node:test";
import { formatMarkdownFromJson, formatTextReport, footerLine } from "../lib/report.js";
import { summarize } from "../lib/score.js";

test("text report includes score table and footer with url param", () => {
  const checks = [
    { id: "https", group: "headers", label: "HTTPS", status: "pass", detail: "HTTP 200" },
    { id: "env", group: "exposure", label: "/.env", status: "pass", detail: "HTTP 404" },
  ];
  const summary = summarize(checks);
  const text = formatTextReport("demo.com", checks, summary);
  assert.match(text, /Score: \d+\/100/);
  assert.match(text, /PASS/);
  assert.ok(text.includes(footerLine("demo.com")));
  assert.match(text, /audit\.yatsiv\.com\/\?url=demo\.com/);
});

test("markdown from json keeps marker for idempotent PR comments", () => {
  const md = formatMarkdownFromJson({
    domain: "demo.com",
    score: 88,
    summary: { pass: 2, warn: 1, fail: 0, info: 0, criticalFails: 0 },
    checks: [
      { id: "https", group: "headers", label: "HTTPS", status: "pass", detail: "HTTP 200" },
    ],
  });
  assert.match(md, /<!-- isitcooked-pre-launch -->/);
  assert.match(md, /Score: 88\/100/);
  assert.match(md, /locally on the Actions runner/);
});
