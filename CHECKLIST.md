# Vibe-coding pre-launch security checklist

Free offline pass for AI-built / vibe-coded apps. Pair it with the hosted passive scanner:

**https://audit.yatsiv.com** — no signup required to try; read-only external checks only.

```bash
npx isitcooked yourdomain.com
```

---

## 14 things someone will try on your app

Paste into Claude Code / Cursor before you launch:

```
audit this codebase for these 14 vulnerabilities: exposed admin routes, IDOR, API keys in frontend code, client-side price trust, negative quantities, unverified payment webhooks, coupon reuse, role escalation at signup, missing rate limits on login and OTP, prompt injection, XSS in user fields, unsafe file uploads, exposed .env or .git and SQL injection. for each one, show me where it exists in my code and how to fix it.
```

| # | Attack | Check for |
|---|--------|-----------|
| 1 | type `/admin` in the URL | Exposed admin routes |
| 2 | change the ID in the URL | IDOR (broken object auth) |
| 3 | find your API key in the browser | Secrets in frontend / public bundles |
| 4 | edit the price before checkout | Client-side price trust |
| 5 | order -1 items | Negative / absurd quantities |
| 6 | fake a payment confirmation | Unverified payment webhooks |
| 7 | redeem the same coupon 100 times | Coupon reuse |
| 8 | make myself admin at signup | Role escalation at signup |
| 9 | brute force your login code | Missing rate limits on login / OTP |
| 10 | tell your AI to ignore its instructions | Prompt injection |
| 11 | put a script in my username | XSS in user fields |
| 12 | upload a file that isn't a photo | Unsafe file uploads |
| 13 | open `yoursite.com/.env` or `/.git` | Exposed `.env` / `.git` |
| 14 | type a SQL query into search | SQL injection |

Credit: [Suraj Sharma](https://x.com/suraj_sharma14/status/2131313038560989213)

---

## Lean launch settings (before first paying user)

| Area | Switch on |
|------|-----------|
| **Auth** | Email confirmation; leaked-password check; min password length; CAPTCHA on signup; session logout after N days; open-redirect allowlist |
| **Storage** | Private buckets signed-in only; max upload size |
| **API keys** | Restrict keys to your domain / app id where the provider allows it |
| **Payments** | Stripe Radar (or equivalent) on |
| **Domain & repo** | Registrar lock; secret scanning; protected default branch; dependency alerts |
| **Team** | Individual logins; revoke access same day someone leaves; one living doc of every secret |
| **Ops** | Alert on signup-spike anomalies |

Admin 2FA on operator accounts. Do not force 2FA on every B2C user at launch.

---

## What the hosted scanner covers (passive)

[isitcooked.](https://audit.yatsiv.com) is a **passive, read-only** check of your live site: public bundle secret labels, source maps, security headers, TLS, email DNS (SPF/DMARC), robots/sitemap/AI-crawler readiness, and related exposure signals.

It does **not** probe `/admin`, fuzz forms, test credentials, or exploit anything. Use this checklist for code-level auth/billing bugs; use the scanner for what the internet can already see.

---

## GitHub Action

Add to `.github/workflows/pre-launch.yml`:

```yaml
name: Pre-launch security reminder
on:
  pull_request:
    branches: [main]

jobs:
  remind:
    runs-on: ubuntu-latest
    permissions:
      pull-requests: write
    steps:
      - uses: ukraine/isitcooked@v0
        with:
          domain: ${{ vars.PRODUCTION_DOMAIN }}
```

Or open the scanner yourself: https://audit.yatsiv.com
