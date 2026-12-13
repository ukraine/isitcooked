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
  if (d.length > 253 || d.length < 4) {
    return { ok: false, error: "That doesn't look like a valid domain." };
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(d) || d.includes(":") || d.startsWith("[")) {
    return { ok: false, error: "IP addresses can't be scanned. Enter a public domain name." };
  }
  const labels = d.split(".");
  if (labels.length < 2) return { ok: false, error: "Include the extension, e.g. yourdomain.com" };
  const labelRe = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
  if (!labels.every((l) => labelRe.test(l))) {
    return { ok: false, error: "That doesn't look like a valid domain." };
  }
  const tld = labels[labels.length - 1] ?? "";
  if (!/^(xn--[a-z0-9-]+|[a-z]{2,63})$/.test(tld)) {
    return { ok: false, error: "That doesn't look like a valid domain." };
  }
  if (PRIVATE_SUFFIXES.some((s) => d === s || d.endsWith(`.${s}`))) {
    return { ok: false, error: "Internal or reserved hostnames can't be scanned." };
  }
  return { ok: true, domain: d };
}
