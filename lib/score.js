/** @typedef {import('./checks.js').Check} Check */

/**
 * @param {Check[]} checks
 * @returns {{ score: number, pass: number, warn: number, fail: number, info: number, criticalFails: number }}
 */
export function summarize(checks) {
  let score = 100;
  let pass = 0;
  let warn = 0;
  let fail = 0;
  let info = 0;
  let criticalFails = 0;

  for (const c of checks) {
    switch (c.status) {
      case "pass":
        pass += 1;
        break;
      case "warn":
        warn += 1;
        score -= 6;
        break;
      case "fail":
        fail += 1;
        if (c.critical) {
          criticalFails += 1;
          score -= 20;
        } else {
          score -= 12;
        }
        break;
      case "info":
        info += 1;
        break;
      default: {
        /** @type {never} */
        const _exhaustive = c.status;
        void _exhaustive;
        break;
      }
    }
  }

  if (score < 0) score = 0;
  if (score > 100) score = 100;
  return { score, pass, warn, fail, info, criticalFails };
}
