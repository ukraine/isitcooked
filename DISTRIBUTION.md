# Distribution (after GitHub + npm are live)

Do this in order. Skip spam directories — see `docs/globalDev/gtm.md` in domain-readiness-compass.

## 1. Publish surfaces

1. Create public GitHub repo `ukraine/isitcooked` (or move under a `yatsiv` org later and retarget refs).
2. Tag `v0.1.0` so `ukraine/isitcooked@v0` resolves for the Action.
3. `npm login` → `npm publish --access public`
4. Confirm npm page shows homepage `https://audit.yatsiv.com` and GitHub repo link.

## 2. Awesome-list PRs (3–5, non-spammy)

Only after the repo has a clear README, MIT license, working `npx`, and (for DevSecOps) a GitHub **Release** for the tagged version. One PR per list, match their format, disclose authorship, no emoji spam (except lists that opt into agent markers).

**Ready now (Dec 13 2026 — see `docs/Dec 13 2026/changes.md` iteration 0):**

| List | Section | Notes |
|------|---------|--------|
| [acvnace/awesome-vibe-coding-resources](https://github.com/acvnace/awesome-vibe-coding-resources) | Security & Pre-Deploy Checks | Star the repo first (merge rule) |
| [infoslack/awesome-web-hacking](https://github.com/infoslack/awesome-web-hacking) | Tools | Indent: 3 spaces + `* ` |
| [lirantal/awesome-nodejs-security](https://github.com/lirantal/awesome-nodejs-security) | GitHub Actions and CI/CD Security | Title ends with `🤖🤖🤖` for agent fast-track |
| [sottlmarek/DevSecOps](https://github.com/sottlmarek/DevSecOps) | DAST | Publish GitHub Release `v0.1.1` first |
| [awesome-vibe-coding/awesome-vibe-coding](https://github.com/awesome-vibe-coding/awesome-vibe-coding) | CLI Tools | Lowest priority; alphabetical em dash |

**Later (gates):** `taskade/awesome-vibe-coding` (Jan 12, 2027 / 30-day age); Marketplace → `GuillaumeFalourd/useful-actions`; star/age gates on `dynamic-analysis` / `awesome-nodejs`.

**Pitch line (adapt per list):**

> Free MIT CLI: `npx isitcooked <domain>` runs local zero-auth passive checks (headers, SPF/DMARC, robots/sitemap, `.env`/`.git`/source-map exposure). Optional deeper scan at [audit.yatsiv.com](https://audit.yatsiv.com).

## 3. Show HN / Peerlist / DevHunt

Per `projectSpecifics.md`: hold Show HN until the GitHub artifact is live; then link the repo (not only the SaaS landing).
