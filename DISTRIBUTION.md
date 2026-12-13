# Distribution (after GitHub + npm are live)

Do this in order. Skip spam directories — see `docs/globalDev/gtm.md` in domain-readiness-compass.

## 1. Publish surfaces

1. Create public GitHub repo `ukraine/isitcooked` (or move under a `yatsiv` org later and retarget refs).
2. Tag `v0.1.0` so `ukraine/isitcooked@v0` resolves for the Action.
3. `npm login` → `npm publish --access public`
4. Confirm npm page shows homepage `https://audit.yatsiv.com` and GitHub repo link.

## 2. Awesome-list PRs (3–5, non-spammy)

Only after the repo has a clear README, MIT license, and a working `npx` / free web tool. One PR per list, match their format, no emoji spam.

| List | Why it fits | Section guess (verify live) |
|------|-------------|------------------------------|
| [awesome-web-security](https://github.com/qazbnm456/awesome-web-security) | Scanner + checklist | Scanners / Checklists |
| [awesome-appsec](https://github.com/paragonie/awesome-appsec) | Pre-launch AppSec hygiene | Tools / Guidance |
| [awesome-devtools](https://github.com/moimikey/awesome-devtools) or similar curated DevTools lists | `npx` CLI | CLI / Security |
| [awesome-indie](https://github.com/mezod/awesome-indie) | Indie free tool | Tools |
| Optional 5th | Only if the list explicitly accepts security checklists / free scanners | — |

**Pitch line (adapt per list):**

> Free MIT CLI: `npx isitcooked <domain>` runs local zero-auth passive checks (headers, SPF/DMARC, robots/sitemap, `.env`/`.git`/source-map exposure). Optional deeper scan at [audit.yatsiv.com](https://audit.yatsiv.com).

## 3. Show HN / Peerlist / DevHunt

Per `projectSpecifics.md`: hold Show HN until the GitHub artifact is live; then link the repo (not only the SaaS landing).
