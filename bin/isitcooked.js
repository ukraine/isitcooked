#!/usr/bin/env node
/**
 * Local passive pre-launch checks — Node fetch + dns only.
 * Never calls audit.yatsiv.com API. Optional --open opens the hosted full scan.
 */

import { spawn } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runChecks } from "../lib/checks.js";
import { normalizeDomain } from "../lib/domain.js";
import { footerLine, formatJsonReport, formatMarkdownReport, formatTextReport, fullScanUrl } from "../lib/report.js";
import { summarize } from "../lib/score.js";

const REPO = "https://github.com/ukraine/isitcooked";
const SCANNER = "https://audit.yatsiv.com";

/**
 * @param {string} url
 */
function openBrowser(url) {
  const platform = process.platform;
  const cmd = platform === "darwin" ? "open" : platform === "win32" ? "cmd" : "xdg-open";
  const args = platform === "win32" ? ["/c", "start", "", url] : [url];
  const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
  child.unref();
}

function printHelp() {
  console.log(`isitcooked — local passive pre-launch security checks (zero API key)

Usage:
  npx isitcooked <domain> [--json] [--md] [--open] [--fail-on-error]
  npx isitcooked --checklist
  npx isitcooked --help

Checks run on YOUR machine (or CI runner) via Node fetch + DNS.
Nothing is sent to our servers unless you pass --open.

Examples:
  npx isitcooked myapp.com
  npx isitcooked https://staging.myapp.com --json
  npx isitcooked myapp.com --open

Full hosted scan: ${SCANNER}
Checklist: ${REPO}/blob/main/CHECKLIST.md
`);
}

function printChecklist() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const path = join(root, "CHECKLIST.md");
  try {
    process.stdout.write(readFileSync(path, "utf8"));
  } catch {
    console.log(`Checklist: ${REPO}/blob/main/CHECKLIST.md`);
  }
}

/**
 * @param {string[]} argv
 */
export async function main(argv = process.argv.slice(2)) {
  if (argv.includes("--help") || argv.includes("-h") || argv.length === 0) {
    printHelp();
    return 0;
  }
  if (argv.includes("--checklist") || argv.includes("-c")) {
    printChecklist();
    return 0;
  }

  const raw = argv.find((a) => !a.startsWith("-"));
  if (!raw) {
    printHelp();
    return 1;
  }

  const result = normalizeDomain(raw);
  if (!result.ok) {
    console.error(result.error);
    return 1;
  }

  const { domain } = result;
  const wantJson = argv.includes("--json");
  const wantMd = argv.includes("--md");
  const wantOpen = argv.includes("--open");
  const failOnError = argv.includes("--fail-on-error");

  const started = Date.now();
  const { checks } = await runChecks(domain);
  const summary = summarize(checks);
  const durationMs = Date.now() - started;

  if (wantJson) {
    console.log(JSON.stringify(formatJsonReport(domain, checks, summary, { durationMs }), null, 2));
  } else if (wantMd) {
    console.log(formatMarkdownReport(domain, checks, summary));
  } else {
    console.log(formatTextReport(domain, checks, summary));
  }

  if (wantOpen) {
    openBrowser(fullScanUrl(domain));
  } else if (!wantJson && !wantMd) {
    // footer already printed in text report
  } else if (wantJson) {
    // fullScan in JSON body
  } else {
    console.log("");
    console.log(footerLine(domain));
  }

  if (failOnError && summary.criticalFails > 0) return 2;
  return 0;
}

/** True when this file is the process entry (works through npm global/npx symlinks). */
function isMainModule() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isMainModule()) {
  main().then((code) => {
    process.exitCode = code;
  }).catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
