import assert from "node:assert/strict";
import test from "node:test";
import {
  extractSameOriginScripts,
  looksLikeEnvFile,
  looksLikeGitHead,
  looksLikeHtml,
  looksLikeSourceMap,
} from "../lib/http.js";

test("looksLikeHtml detects doctype and content-type", () => {
  assert.equal(looksLikeHtml("<!DOCTYPE html><html><body>hi</body></html>"), true);
  assert.equal(looksLikeHtml("DATABASE_URL=postgres://x", "text/html"), true);
  assert.equal(looksLikeHtml("DATABASE_URL=postgres://x", "text/plain"), false);
});

test("looksLikeEnvFile requires KEY=VALUE density and rejects SPA HTML", () => {
  assert.equal(looksLikeEnvFile("SECRET_KEY=abc\nDATABASE_URL=postgres://x\n"), true);
  assert.equal(
    looksLikeEnvFile("<!DOCTYPE html><html><body>SECRET_KEY=abc</body></html>"),
    false,
  );
  assert.equal(looksLikeEnvFile("hello world\nnot an env file"), false);
});

test("looksLikeGitHead accepts ref lines and object ids, rejects HTML", () => {
  assert.equal(looksLikeGitHead("ref: refs/heads/main\n"), true);
  assert.equal(looksLikeGitHead("a".repeat(40) + "\n"), true);
  assert.equal(looksLikeGitHead("<!DOCTYPE html><html>ref: refs/heads/main</html>"), false);
  assert.equal(looksLikeGitHead("not-a-git-head"), false);
});

test("looksLikeSourceMap requires mappings JSON", () => {
  assert.equal(looksLikeSourceMap(JSON.stringify({ version: 3, mappings: "AAAA" })), true);
  assert.equal(looksLikeSourceMap("<!DOCTYPE html><html></html>"), false);
  assert.equal(looksLikeSourceMap("{not json"), false);
});

test("extractSameOriginScripts keeps up to 5 same-origin .js urls", () => {
  const html = `
    <script src="https://cdn.example.com/x.js"></script>
    <script src="/assets/a.js"></script>
    <script src='/assets/b.js'></script>
    <script src="assets/c.js"></script>
    <script src="https://app.example.com/d.js"></script>
    <script src="https://app.example.com/e.js"></script>
    <script src="https://app.example.com/f.js"></script>
    <script src="https://app.example.com/g.js"></script>
  `;
  const urls = extractSameOriginScripts(html, "https://app.example.com/", 5);
  assert.equal(urls.length, 5);
  assert.ok(urls.every((u) => u.startsWith("https://app.example.com/")));
  assert.ok(!urls.some((u) => u.includes("cdn.example.com")));
});
