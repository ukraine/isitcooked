# isitcooked.

Local, zero-auth, passive pre-launch security checks — plus an offline [checklist](./CHECKLIST.md) and a link to the deeper hosted scanner at **[audit.yatsiv.com](https://audit.yatsiv.com)**.

```bash
npx isitcooked yourdomain.com
```

Runs **on your machine** (Node `fetch` + `dns/promises`). No API key. No signup. Nothing is sent to our servers unless you pass `--open`.

## What it checks (locally, in parallel)

| Group | Checks |
|-------|--------|
| HTTPS & headers | Reachability + HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy |
| DNS email trust | Apex SPF (`v=spf1`) and `_dmarc` (`v=DMARC1`) |
| Crawl & AI | `/robots.txt`, `/sitemap.xml`, `/llms.txt` |
| Obvious exposure | Real `/.env` / `/.git/HEAD` (SPA HTML soft-404 ≠ fail) and public same-origin `.js.map` |

## Example

```text
$ npx isitcooked myapp.com

isitcooked. local scan — myapp.com
Score: 82/100  (pass 11 · warn 3 · fail 0)

HTTPS & security headers
  PASS  HTTPS                    HTTP 200
  PASS  HSTS                     max-age=31536000; includeSubDomains
  WARN  CSP                      missing
  PASS  X-Frame-Options          SAMEORIGIN
  PASS  X-Content-Type-Options   nosniff
  PASS  Referrer-Policy          strict-origin-when-cross-origin
  INFO  Permissions-Policy       missing

DNS email trust
  PASS  SPF                      v=spf1 include:_spf.google.com ~all
  PASS  DMARC                    v=DMARC1; p=quarantine; rua=mailto:…

Crawl & AI readiness
  PASS  robots.txt               HTTP 200
  PASS  sitemap.xml              HTTP 200
  INFO  llms.txt                 HTTP 404

Obvious public exposure
  PASS  /.env                    HTTP 404 (not exposed)
  PASS  /.git/HEAD               HTTP 404 (not exposed)
  PASS  Source maps              checked 3 script(s); no public .map

Full scan (exposed client keys, auth/payment leaks, deep bundle audit): https://audit.yatsiv.com/?url=myapp.com
```

## CLI

```bash
npx isitcooked <domain>          # local scan + table
npx isitcooked <domain> --json   # machine-readable
npx isitcooked <domain> --md     # Markdown (same as Action comment)
npx isitcooked <domain> --open   # also open hosted full scan
npx isitcooked <domain> --fail-on-error   # exit 2 on critical exposure fails
npx isitcooked --checklist       # print CHECKLIST.md
```

## GitHub Action

Runs the **same local checks** on the Actions runner (not our servers), then posts/updates a PR comment table.

```yaml
name: Pre-launch security
on:
  pull_request:
    branches: [main]

jobs:
  isitcooked:
    runs-on: ubuntu-latest
    permissions:
      pull-requests: write
    steps:
      - uses: ukraine/isitcooked@v0
        with:
          url: ${{ vars.PRODUCTION_DOMAIN }}   # or your preview URL
          comment: true
          fail-on-error: false
```

See [examples/pre-launch.yml](./examples/pre-launch.yml).

## Scope (honest)

| This CLI / Action | Hosted scanner / checklist |
|-------------------|----------------------------|
| Passive local HTTP + DNS | Client key labels, auth/payment signals, deep bundle audit |
| Zero API key, runs offline-to-our-servers | https://audit.yatsiv.com |
| Not a pentest | [CHECKLIST.md](./CHECKLIST.md) for code-level auth/IDOR/webhooks |

## License

MIT
