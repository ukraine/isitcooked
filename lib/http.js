/** @typedef {{ status: number, headers: Headers, text: string, url: string }} FetchResult */

/**
 * @param {string} url
 * @param {{ method?: string, timeoutMs?: number, maxBytes?: number, fetchImpl?: typeof fetch }} [opts]
 * @returns {Promise<FetchResult | { error: string }>}
 */
export async function fetchText(url, opts = {}) {
  const {
    method = "GET",
    timeoutMs = 4000,
    maxBytes = 512_000,
    fetchImpl = globalThis.fetch,
  } = opts;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(url, {
      method,
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": "isitcooked-cli/0.1 (+https://github.com/ukraine/isitcooked; passive local checks)",
        accept: "*/*",
      },
    });

    const headers = res.headers;
    let text = "";
    if (method !== "HEAD") {
      const buf = await res.arrayBuffer();
      const slice = buf.byteLength > maxBytes ? buf.slice(0, maxBytes) : buf;
      text = new TextDecoder("utf-8", { fatal: false }).decode(slice);
    }

    return {
      status: res.status,
      headers,
      text,
      url: typeof res.url === "string" && res.url ? res.url : url,
    };
  } catch (err) {
    const name = err && typeof err === "object" && "name" in err ? String(err.name) : "";
    if (name === "AbortError" || name === "TimeoutError") {
      return { error: `timeout after ${timeoutMs}ms` };
    }
    const message = err instanceof Error ? err.message : String(err);
    return { error: message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {Headers} headers
 * @param {string} name
 */
export function headerGet(headers, name) {
  const value = headers.get(name);
  return value && value.trim() ? value.trim() : null;
}

/**
 * True when a 200 body is almost certainly an SPA / HTML soft-404, not a real file.
 * @param {string} text
 * @param {string | null} contentType
 */
export function looksLikeHtml(text, contentType = null) {
  if (contentType && /text\/html|application\/xhtml/i.test(contentType)) return true;
  const head = text.slice(0, 2048).toLowerCase();
  return (
    /^\s*<!doctype\s+html/i.test(head) ||
    /^\s*<html[\s>]/i.test(head) ||
    (head.includes("<html") && head.includes("<body"))
  );
}

/**
 * Real dotenv content: KEY=VALUE lines, not HTML.
 * @param {string} text
 */
export function looksLikeEnvFile(text) {
  if (!text || looksLikeHtml(text)) return false;
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#"));
  if (lines.length === 0) return false;
  const envLine = /^[A-Za-z_][A-Za-z0-9_]*\s*=/;
  const hits = lines.filter((l) => envLine.test(l)).length;
  return hits >= 1 && hits / lines.length >= 0.4;
}

/**
 * Real git HEAD: `ref: refs/...` or a bare object id.
 * @param {string} text
 */
export function looksLikeGitHead(text) {
  if (!text || looksLikeHtml(text)) return false;
  const line = text.trim().split(/\r?\n/)[0] ?? "";
  if (/^ref:\s*refs\//i.test(line)) return true;
  if (/^[0-9a-f]{40}$/i.test(line)) return true;
  if (/^[0-9a-f]{64}$/i.test(line)) return true;
  return false;
}

/**
 * Source map JSON with a mappings field.
 * @param {string} text
 */
export function looksLikeSourceMap(text) {
  if (!text || looksLikeHtml(text)) return false;
  try {
    const json = JSON.parse(text);
    return Boolean(json && typeof json === "object" && "mappings" in json);
  } catch {
    return text.includes('"mappings"') || text.includes("'mappings'");
  }
}

/**
 * Collect same-origin script src URLs from HTML (up to `limit`).
 * @param {string} html
 * @param {string} pageUrl
 * @param {number} [limit]
 * @returns {string[]}
 */
export function extractSameOriginScripts(html, pageUrl, limit = 5) {
  let origin;
  try {
    origin = new URL(pageUrl).origin;
  } catch {
    return [];
  }

  const found = [];
  const re = /<script\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
  let match;
  while ((match = re.exec(html)) !== null && found.length < limit) {
    const raw = match[1] || match[2] || match[3];
    if (!raw || raw.startsWith("data:")) continue;
    let abs;
    try {
      abs = new URL(raw, pageUrl);
    } catch {
      continue;
    }
    if (abs.origin !== origin) continue;
    if (!/\.m?js(\?|#|$)/i.test(abs.pathname)) continue;
    const href = abs.href.split("#")[0];
    if (!found.includes(href)) found.push(href);
  }
  return found;
}
