#!/usr/bin/env node
/**
 * Thin CLI: normalize a domain, print the checklist pointer, open the hosted scanner.
 * Does not call any authenticated API — no keys, no signup required for the web scan.
 */

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SCANNER = "https://audit.yatsiv.com";
const REPO = "https://github.com/ukraine/isitcooked";

const PRIVATE_SUFFIXES = [
  "localhost", "local", "internal", "intranet", "lan", "home", "corp", "private",
  "test", "invalid", "example", "localdomain", "home.arpa", "onion",
];

/**
 * @param {string} raw
 * @returns {{ ok: true, domain: string } | { ok: false, error: string }}
 */
export function normalizeDomain(raw) {
  let d = (raw ?? "").trim().toLowerCase().replace(/\s+/g, "");
  if (!d) return { ok: false, error: "Enter a domain, e.g. yourdomain.com" };
  d = d.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  d = d.replace(/^[^@/]*@/, "");
  d = d.split(/[/?#]/)[0] ?? "";
  d = d.replace(/:\d+$/, "").replace(/\.$/, "");
  if (d.startsWith("www.")) d = d.slice(4);
  if (d.length > 253 || d.length < 4) return { ok: false, error: "That doesn't look like a valid domain." };
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(d) || d.includes(":") || d.startsWith("[")) {
    return { ok: false, error: "IP addresses can't be scanned. Enter a public domain name." };
  }
  const labels = d.split(".");
  if (labels.length < 2) return { ok: false, error: "Include the extension, e.g. yourdomain.com" };
  const labelRe = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
  if (!labels.every((l) => labelRe.test(l))) return { ok: false, error: "That doesn't look like a valid domain." };
  const tld = labels[labels.length - 1] ?? "";
  if (!/^(xn--[a-z0-9-]+|[a-z]{2,63})$/.test(tld)) return { ok: false, error: "That doesn't look like a valid domain." };
  if (PRIVATE_SUFFIXES.some((s) => d === s || d.endsWith(`.${s}`))) {
    return { ok: false, error: "Internal or reserved hostnames can't be scanned." };
  }
  return { ok: true, domain: d };
}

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
  console.log(`isitcooked — pre-launch security checklist + free passive scanner

Usage:
  npx isitcooked <domain>
  npx isitcooked --checklist
  npx isitcooked --help

Examples:
  npx isitcooked myapp.com
  npx isitcooked https://staging.myapp.com

Opens ${SCANNER} (paste your domain there). Full offline checklist:
  ${REPO}/blob/main/CHECKLIST.md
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

function main(argv = process.argv.slice(2)) {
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
  const publicReport = `${SCANNER}/scan/${domain}`;
  const scanHome = SCANNER;

  console.log(`Domain:  ${domain}`);
  console.log(`Scanner: ${scanHome}`);
  console.log(`Public:  ${publicReport} (after a scan exists)`);
  console.log("");
  console.log("Opening the free hosted scanner. Paste the domain if it is not prefilled.");
  console.log(`Offline checklist: npx isitcooked --checklist`);
  console.log(`Repo: ${REPO}`);

  if (!argv.includes("--no-open")) {
    openBrowser(scanHome);
  }
  return 0;
}

const isDirect = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirect) {
  process.exitCode = main();
}
