import assert from "node:assert/strict";
import test from "node:test";
import { runChecks } from "../lib/checks.js";
import { summarize } from "../lib/score.js";

/**
 * @param {Record<string, { status?: number, body?: string, headers?: Record<string, string>, error?: string }>} map
 */
function mockFetch(map) {
  /** @type {typeof fetch} */
  return async (input) => {
    const url = String(input).split("#")[0];
    const keys = Object.keys(map).sort((a, b) => b.length - a.length);
    const key =
      keys.find((k) => url === k) ||
      keys.find((k) => url.startsWith(k.endsWith("/") ? k : `${k}/`) || url.startsWith(`${k}?`)) ||
      url;
    const entry = map[key] ?? map["*"];
    if (!entry) {
      return new Response("not found", { status: 404, headers: { "content-type": "text/plain" } });
    }
    if (entry.error) throw new Error(entry.error);
    return new Response(entry.body ?? "", {
      status: entry.status ?? 200,
      headers: { "content-type": "text/plain", ...(entry.headers ?? {}) },
      url,
    });
  };
}

test("SPA soft-404 for /.env and /.git/HEAD does not fail", async () => {
  const html = "<!DOCTYPE html><html><head></head><body>app</body></html>";
  const fetchImpl = mockFetch({
    "https://safe.app": {
      status: 200,
      body: `<html><script src="/app.js"></script></html>`,
      headers: {
        "content-type": "text/html",
        "strict-transport-security": "max-age=31536000",
        "content-security-policy": "default-src 'self'",
        "x-frame-options": "SAMEORIGIN",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "permissions-policy": "camera=()",
      },
    },
    "https://safe.app/robots.txt": { status: 200, body: "User-agent: *\nAllow: /\n" },
    "https://safe.app/sitemap.xml": { status: 200, body: "<?xml version='1.0'?><urlset></urlset>" },
    "https://safe.app/llms.txt": { status: 404, body: "missing" },
    "https://safe.app/.env": { status: 200, body: html, headers: { "content-type": "text/html" } },
    "https://safe.app/.git/HEAD": { status: 200, body: html, headers: { "content-type": "text/html" } },
    "https://safe.app/app.js": { status: 200, body: "console.log(1)" },
    "https://safe.app/app.js.map": { status: 404, body: "no" },
  });

  const resolveTxtImpl = async (host) => {
    if (host === "safe.app") return [["v=spf1 include:_spf.google.com ~all"]];
    if (host === "_dmarc.safe.app") return [["v=DMARC1; p=none;"]];
    /** @type {NodeJS.ErrnoException} */
    const err = new Error("ENODATA");
    err.code = "ENODATA";
    throw err;
  };

  const { checks } = await runChecks("safe.app", { fetchImpl, resolveTxtImpl, timeoutMs: 1000 });
  const env = checks.find((c) => c.id === "env");
  const git = checks.find((c) => c.id === "git");
  assert.equal(env?.status, "pass");
  assert.equal(git?.status, "pass");
  assert.match(env?.detail ?? "", /soft-404|not a real/i);
});

test("real /.env and public source map fail critically", async () => {
  const fetchImpl = mockFetch({
    "https://leaky.app": {
      status: 200,
      body: `<html><script src="/main.js"></script></html>`,
      headers: { "content-type": "text/html" },
    },
    "https://leaky.app/robots.txt": { status: 404, body: "" },
    "https://leaky.app/sitemap.xml": { status: 404, body: "" },
    "https://leaky.app/llms.txt": { status: 404, body: "" },
    "https://leaky.app/.env": {
      status: 200,
      body: "DATABASE_URL=postgres://x\nSECRET_KEY=abc\n",
      headers: { "content-type": "text/plain" },
    },
    "https://leaky.app/.git/HEAD": {
      status: 200,
      body: "ref: refs/heads/main\n",
      headers: { "content-type": "text/plain" },
    },
    "https://leaky.app/main.js": { status: 200, body: "console.log(1)" },
    "https://leaky.app/main.js.map": {
      status: 200,
      body: JSON.stringify({ version: 3, mappings: "AAAA", sources: ["main.ts"] }),
      headers: { "content-type": "application/json" },
    },
  });

  const resolveTxtImpl = async () => {
    /** @type {NodeJS.ErrnoException} */
    const err = new Error("ENODATA");
    err.code = "ENODATA";
    throw err;
  };

  const { checks } = await runChecks("leaky.app", { fetchImpl, resolveTxtImpl, timeoutMs: 1000 });
  const env = checks.find((c) => c.id === "env");
  const git = checks.find((c) => c.id === "git");
  const maps = checks.find((c) => c.id === "sourcemaps");
  assert.equal(env?.status, "fail");
  assert.equal(env?.critical, true);
  assert.equal(git?.status, "fail");
  assert.equal(maps?.status, "fail");

  const summary = summarize(checks);
  assert.ok(summary.criticalFails >= 3);
  assert.ok(summary.score < 50);
});

test("missing security headers warn without critical fail", async () => {
  const fetchImpl = mockFetch({
    "https://plain.app": {
      status: 200,
      body: "<html><body>hi</body></html>",
      headers: { "content-type": "text/html" },
    },
    "https://plain.app/robots.txt": { status: 200, body: "User-agent: *\nDisallow:" },
    "https://plain.app/sitemap.xml": { status: 200, body: "<urlset></urlset>" },
    "https://plain.app/llms.txt": { status: 404, body: "" },
    "https://plain.app/.env": { status: 404, body: "" },
    "https://plain.app/.git/HEAD": { status: 404, body: "" },
  });
  const resolveTxtImpl = async (host) => {
    if (host === "plain.app") return [["v=spf1 -all"]];
    if (host === "_dmarc.plain.app") return [["v=DMARC1; p=reject;"]];
    /** @type {NodeJS.ErrnoException} */
    const err = new Error("ENODATA");
    err.code = "ENODATA";
    throw err;
  };

  const { checks } = await runChecks("plain.app", { fetchImpl, resolveTxtImpl, timeoutMs: 1000 });
  const hsts = checks.find((c) => c.id === "hsts");
  assert.equal(hsts?.status, "warn");
  const summary = summarize(checks);
  assert.equal(summary.criticalFails, 0);
});
