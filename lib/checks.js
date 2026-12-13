import { resolveTxt } from "node:dns/promises";
import {
  extractSameOriginScripts,
  fetchText,
  headerGet,
  looksLikeEnvFile,
  looksLikeGitHead,
  looksLikeHtml,
  looksLikeSourceMap,
} from "./http.js";

/** @typedef {'pass' | 'warn' | 'fail' | 'info'} Status */
/** @typedef {{ id: string, group: string, label: string, status: Status, detail: string, critical?: boolean }} Check */

const SECURITY_HEADERS = [
  { id: "hsts", header: "strict-transport-security", label: "HSTS", weight: "warn" },
  { id: "csp", header: "content-security-policy", label: "CSP", weight: "warn" },
  { id: "xfo", header: "x-frame-options", label: "X-Frame-Options", weight: "warn" },
  { id: "xcto", header: "x-content-type-options", label: "X-Content-Type-Options", weight: "warn" },
  { id: "rp", header: "referrer-policy", label: "Referrer-Policy", weight: "warn" },
  { id: "pp", header: "permissions-policy", label: "Permissions-Policy", weight: "info" },
];

/**
 * @param {string} domain
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch, resolveTxtImpl?: typeof resolveTxt }} [deps]
 * @returns {Promise<{ checks: Check[], homepageUrl: string | null, homepageOk: boolean }>}
 */
export async function runChecks(domain, deps = {}) {
  const timeoutMs = deps.timeoutMs ?? 4000;
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch;
  const resolveTxtImpl = deps.resolveTxtImpl ?? resolveTxt;
  const base = `https://${domain}`;

  const homepagePromise = fetchText(base, { timeoutMs, fetchImpl, maxBytes: 400_000 });
  const robotsPromise = fetchText(`${base}/robots.txt`, { timeoutMs, fetchImpl, maxBytes: 64_000 });
  const sitemapPromise = fetchText(`${base}/sitemap.xml`, { timeoutMs, fetchImpl, maxBytes: 64_000 });
  const llmsPromise = fetchText(`${base}/llms.txt`, { timeoutMs, fetchImpl, maxBytes: 64_000 });
  const envPromise = fetchText(`${base}/.env`, { timeoutMs, fetchImpl, maxBytes: 32_000 });
  const gitPromise = fetchText(`${base}/.git/HEAD`, { timeoutMs, fetchImpl, maxBytes: 4_000 });
  const spfPromise = resolveTxtSafe(domain, resolveTxtImpl);
  const dmarcPromise = resolveTxtSafe(`_dmarc.${domain}`, resolveTxtImpl);

  const [homepage, robots, sitemap, llms, envRes, gitRes, spf, dmarc] = await Promise.all([
    homepagePromise,
    robotsPromise,
    sitemapPromise,
    llmsPromise,
    envPromise,
    gitPromise,
    spfPromise,
    dmarcPromise,
  ]);

  /** @type {Check[]} */
  const checks = [];

  const homepageOk = !("error" in homepage) && homepage.status >= 200 && homepage.status < 400;
  const homepageUrl = homepageOk ? homepage.url : null;

  if ("error" in homepage) {
    checks.push({
      id: "https",
      group: "headers",
      label: "HTTPS",
      status: "fail",
      detail: homepage.error,
      critical: true,
    });
  } else if (!homepageOk) {
    checks.push({
      id: "https",
      group: "headers",
      label: "HTTPS",
      status: "fail",
      detail: `HTTP ${homepage.status}`,
      critical: true,
    });
  } else {
    checks.push({
      id: "https",
      group: "headers",
      label: "HTTPS",
      status: "pass",
      detail: `HTTP ${homepage.status}`,
    });
    for (const h of SECURITY_HEADERS) {
      const value = headerGet(homepage.headers, h.header);
      if (value) {
        checks.push({
          id: h.id,
          group: "headers",
          label: h.label,
          status: "pass",
          detail: truncate(value, 72),
        });
      } else {
        checks.push({
          id: h.id,
          group: "headers",
          label: h.label,
          status: h.weight === "info" ? "info" : "warn",
          detail: "missing",
        });
      }
    }
  }

  checks.push(...emailChecks(spf, dmarc));
  checks.push(filePresenceCheck("robots", "robots.txt", robots, { requireNonHtml: true }));
  checks.push(filePresenceCheck("sitemap", "sitemap.xml", sitemap, { requireNonHtml: true }));
  checks.push(filePresenceCheck("llms", "llms.txt", llms, { optional: true, requireNonHtml: true }));

  checks.push(exposureCheck("env", "/.env", envRes, looksLikeEnvFile, "Looks like a real .env file"));
  checks.push(exposureCheck("git", "/.git/HEAD", gitRes, looksLikeGitHead, "Git HEAD is publicly readable"));

  if (homepageOk && !("error" in homepage)) {
    const scripts = extractSameOriginScripts(homepage.text, homepage.url, 5);
    const mapChecks = await checkSourceMaps(scripts, { timeoutMs, fetchImpl });
    checks.push(...mapChecks);
  } else {
    checks.push({
      id: "sourcemaps",
      group: "exposure",
      label: "Source maps",
      status: "info",
      detail: "skipped (homepage unavailable)",
    });
  }

  return { checks, homepageUrl, homepageOk };
}

/**
 * @param {string} host
 * @param {typeof resolveTxt} resolveTxtImpl
 * @returns {Promise<{ ok: true, records: string[] } | { ok: false, error: string }>}
 */
async function resolveTxtSafe(host, resolveTxtImpl) {
  try {
    const chunks = await resolveTxtImpl(host);
    const records = chunks.map((parts) => parts.join(""));
    return { ok: true, records };
  } catch (err) {
    const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
    if (code === "ENODATA" || code === "ENOTFOUND") {
      return { ok: true, records: [] };
    }
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
}

/**
 * @param {{ ok: true, records: string[] } | { ok: false, error: string }} spf
 * @param {{ ok: true, records: string[] } | { ok: false, error: string }} dmarc
 * @returns {Check[]}
 */
function emailChecks(spf, dmarc) {
  /** @type {Check[]} */
  const out = [];

  if (!spf.ok) {
    out.push({ id: "spf", group: "dns", label: "SPF", status: "warn", detail: spf.error });
  } else {
    const hit = spf.records.find((r) => /\bv=spf1\b/i.test(r));
    out.push(
      hit
        ? { id: "spf", group: "dns", label: "SPF", status: "pass", detail: truncate(hit, 72) }
        : { id: "spf", group: "dns", label: "SPF", status: "warn", detail: "no v=spf1 TXT on apex" },
    );
  }

  if (!dmarc.ok) {
    out.push({ id: "dmarc", group: "dns", label: "DMARC", status: "warn", detail: dmarc.error });
  } else {
    const hit = dmarc.records.find((r) => /\bv=DMARC1\b/i.test(r));
    out.push(
      hit
        ? { id: "dmarc", group: "dns", label: "DMARC", status: "pass", detail: truncate(hit, 72) }
        : { id: "dmarc", group: "dns", label: "DMARC", status: "warn", detail: "no v=DMARC1 at _dmarc" },
    );
  }

  return out;
}

/**
 * @param {string} id
 * @param {string} label
 * @param {Awaited<ReturnType<typeof fetchText>>} res
 * @param {{ optional?: boolean, requireNonHtml?: boolean }} [opts]
 * @returns {Check}
 */
function filePresenceCheck(id, label, res, opts = {}) {
  if ("error" in res) {
    return {
      id,
      group: "crawl",
      label,
      status: opts.optional ? "info" : "warn",
      detail: res.error,
    };
  }
  if (res.status === 404 || res.status === 410) {
    return {
      id,
      group: "crawl",
      label,
      status: opts.optional ? "info" : "warn",
      detail: `HTTP ${res.status}`,
    };
  }
  if (res.status < 200 || res.status >= 400) {
    return {
      id,
      group: "crawl",
      label,
      status: opts.optional ? "info" : "warn",
      detail: `HTTP ${res.status}`,
    };
  }
  const ct = res.headers.get("content-type");
  if (opts.requireNonHtml && looksLikeHtml(res.text, ct)) {
    return {
      id,
      group: "crawl",
      label,
      status: opts.optional ? "info" : "warn",
      detail: "HTTP 200 but HTML soft-404",
    };
  }
  return {
    id,
    group: "crawl",
    label,
    status: "pass",
    detail: `HTTP ${res.status}`,
  };
}

/**
 * @param {string} id
 * @param {string} label
 * @param {Awaited<ReturnType<typeof fetchText>>} res
 * @param {(text: string) => boolean} isReal
 * @param {string} failDetail
 * @returns {Check}
 */
function exposureCheck(id, label, res, isReal, failDetail) {
  if ("error" in res) {
    return { id, group: "exposure", label, status: "pass", detail: `unreachable (${res.error})` };
  }
  if (res.status !== 200) {
    return { id, group: "exposure", label, status: "pass", detail: `HTTP ${res.status} (not exposed)` };
  }
  const ct = res.headers.get("content-type");
  if (looksLikeHtml(res.text, ct) || !isReal(res.text)) {
    return {
      id,
      group: "exposure",
      label,
      status: "pass",
      detail: "HTTP 200 HTML/soft-404 (not a real file)",
    };
  }
  return {
    id,
    group: "exposure",
    label,
    status: "fail",
    detail: failDetail,
    critical: true,
  };
}

/**
 * @param {string[]} scriptUrls
 * @param {{ timeoutMs: number, fetchImpl: typeof fetch }} opts
 * @returns {Promise<Check[]>}
 */
async function checkSourceMaps(scriptUrls, opts) {
  if (scriptUrls.length === 0) {
    return [{
      id: "sourcemaps",
      group: "exposure",
      label: "Source maps",
      status: "pass",
      detail: "no same-origin .js scripts found on homepage",
    }];
  }

  const results = await Promise.all(
    scriptUrls.map(async (scriptUrl) => {
      const mapUrl = scriptUrl.replace(/\?.*$/, "") + ".map";
      const res = await fetchText(mapUrl, {
        timeoutMs: opts.timeoutMs,
        fetchImpl: opts.fetchImpl,
        maxBytes: 64_000,
      });
      return { scriptUrl, mapUrl, res };
    }),
  );

  const exposed = [];
  for (const row of results) {
    if ("error" in row.res) continue;
    if (row.res.status !== 200) continue;
    const ct = row.res.headers.get("content-type");
    if (looksLikeHtml(row.res.text, ct)) continue;
    if (looksLikeSourceMap(row.res.text)) exposed.push(row.mapUrl);
  }

  if (exposed.length > 0) {
    return [{
      id: "sourcemaps",
      group: "exposure",
      label: "Source maps",
      status: "fail",
      detail: `public map(s): ${exposed.slice(0, 3).join(", ")}`,
      critical: true,
    }];
  }

  return [{
    id: "sourcemaps",
    group: "exposure",
    label: "Source maps",
    status: "pass",
    detail: `checked ${scriptUrls.length} script(s); no public .map`,
  }];
}

/** @param {string} s @param {number} n */
function truncate(s, n) {
  return s.length <= n ? s : `${s.slice(0, n - 1)}…`;
}
