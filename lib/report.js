/** @typedef {import('./checks.js').Check} Check */
/** @typedef {ReturnType<import('./score.js').summarize>} Summary */

const SCANNER = "https://audit.yatsiv.com";
const GROUP_ORDER = ["headers", "dns", "crawl", "exposure"];
const GROUP_TITLE = {
  headers: "HTTPS & security headers",
  dns: "DNS email trust",
  crawl: "Crawl & AI readiness",
  exposure: "Obvious public exposure",
};

/**
 * @param {string} domain
 * @param {Check[]} checks
 * @param {Summary} summary
 */
export function formatTextReport(domain, checks, summary) {
  const lines = [];
  lines.push(`isitcooked. local scan — ${domain}`);
  lines.push(`Score: ${summary.score}/100  (pass ${summary.pass} · warn ${summary.warn} · fail ${summary.fail})`);
  lines.push("");

  for (const group of GROUP_ORDER) {
    const rows = checks.filter((c) => c.group === group);
    if (rows.length === 0) continue;
    lines.push(GROUP_TITLE[group] ?? group);
    for (const c of rows) {
      const mark = statusMark(c.status);
      lines.push(`  ${mark.padEnd(4)} ${c.label.padEnd(24)} ${c.detail}`);
    }
    lines.push("");
  }

  lines.push(footerLine(domain));
  return lines.join("\n");
}

/**
 * @param {string} domain
 * @param {Check[]} checks
 * @param {Summary} summary
 * @param {{ durationMs?: number }} [meta]
 */
export function formatJsonReport(domain, checks, summary, meta = {}) {
  return {
    domain,
    score: summary.score,
    summary: {
      pass: summary.pass,
      warn: summary.warn,
      fail: summary.fail,
      info: summary.info,
      criticalFails: summary.criticalFails,
    },
    checks,
    fullScan: `${SCANNER}/?url=${encodeURIComponent(domain)}`,
    checklist: "https://github.com/ukraine/isitcooked/blob/main/CHECKLIST.md",
    local: true,
    apiKeyRequired: false,
    durationMs: meta.durationMs ?? null,
  };
}

/**
 * @param {string} domain
 * @param {Check[]} checks
 * @param {Summary} summary
 */
export function formatMarkdownReport(domain, checks, summary) {
  const lines = [];
  lines.push("<!-- isitcooked-pre-launch -->");
  lines.push(`### isitcooked. local scan — \`${domain}\``);
  lines.push("");
  lines.push(`**Score: ${summary.score}/100** · pass ${summary.pass} · warn ${summary.warn} · fail ${summary.fail}`);
  lines.push("");
  lines.push("| Status | Check | Detail |");
  lines.push("|--------|-------|--------|");
  for (const group of GROUP_ORDER) {
    for (const c of checks.filter((x) => x.group === group)) {
      lines.push(`| ${statusEmoji(c.status)} ${c.status} | ${c.label} | ${escapeMd(c.detail)} |`);
    }
  }
  lines.push("");
  lines.push("Checks ran **locally on the Actions runner** (Node `fetch` + DNS). No API key; nothing called our servers.");
  lines.push("");
  lines.push(`Full hosted scan (client keys, auth/payment leaks, deep bundle audit): ${SCANNER}/?url=${encodeURIComponent(domain)}`);
  lines.push("");
  lines.push(`[Offline checklist](https://github.com/ukraine/isitcooked/blob/main/CHECKLIST.md) · [audit.yatsiv.com](${SCANNER})`);
  return lines.join("\n");
}

/**
 * @param {{ domain: string, score: number, summary: { pass: number, warn: number, fail: number, info: number, criticalFails: number }, checks: Check[] }} report
 */
export function formatMarkdownFromJson(report) {
  return formatMarkdownReport(report.domain, report.checks, {
    score: report.score,
    pass: report.summary.pass,
    warn: report.summary.warn,
    fail: report.summary.fail,
    info: report.summary.info,
    criticalFails: report.summary.criticalFails,
  });
}

/** @param {string} domain */
export function footerLine(domain) {
  return `Full scan (exposed client keys, auth/payment leaks, deep bundle audit): ${SCANNER}/?url=${encodeURIComponent(domain)}`;
}

/** @param {string} domain */
export function fullScanUrl(domain) {
  return `${SCANNER}/?url=${encodeURIComponent(domain)}`;
}

/** @param {Status} status */
function statusMark(status) {
  switch (status) {
    case "pass":
      return "PASS";
    case "warn":
      return "WARN";
    case "fail":
      return "FAIL";
    case "info":
      return "INFO";
    default: {
      /** @type {never} */
      const _exhaustive = status;
      return String(_exhaustive);
    }
  }
}

/** @param {Status} status */
function statusEmoji(status) {
  switch (status) {
    case "pass":
      return "✅";
    case "warn":
      return "⚠️";
    case "fail":
      return "❌";
    case "info":
      return "ℹ️";
    default: {
      /** @type {never} */
      const _exhaustive = status;
      return String(_exhaustive);
    }
  }
}

/** @typedef {import('./checks.js').Status} Status */

/** @param {string} s */
function escapeMd(s) {
  return s.replace(/\|/g, "\\|").replace(/\n/g, " ");
}
