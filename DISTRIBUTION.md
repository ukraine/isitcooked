# Distribution (after GitHub + npm are live)

Do this in order. Skip spam directories — see `docs/globalDev/gtm.md` in domain-readiness-compass.

**Auth:** Cursor Connect GitHub / the agent sandbox cannot use your macOS `gh` keyring (`gh api` → Forbidden even when `gh auth status` shows a login). Always run `gh` from **your** terminal after `gh auth login`. Playbook: `docs/globalDev/githubSetup.md` + `npmOssPackage.md`.

## 1. Publish surfaces

1. Create public GitHub repo `ukraine/isitcooked` (or move under a `yatsiv` org later and retarget refs) — **in your terminal**.
2. Tag `v0.1.1` (and optional moving `v0`) so the Action resolves.
3. `npm login` → `npm publish --access public`
4. Confirm npm page shows homepage `https://audit.yatsiv.com` and GitHub repo link.

## 1b. Release + awesome PRs (human terminal)

```bash
# Preflight — must print ukraine (not Forbidden):
gh api user -q .login

cd /Users/ukraine/isitcooked
chmod +x ./scripts/iteration0-awesome-prs.sh
./scripts/iteration0-awesome-prs.sh
```

Creates GitHub Release `v0.1.1` (if missing) and opens the 5 list PRs below. Do **not** ask the agent to run this while its shell returns Forbidden.

## 2. Awesome-list PRs (3–5, non-spammy)

Only after the repo has a clear README, MIT license, working `npx`, and (for DevSecOps) a GitHub **Release** for the tagged version. One PR per list, match their format, disclose authorship, no emoji spam (except lists that opt into agent markers).

**Submitted Dec 13 2026** (classic PAT `public_repo`; Release `v0.1.1` live):

| List | Section | PR |
|------|---------|-----|
| [acvnace/awesome-vibe-coding-resources](https://github.com/acvnace/awesome-vibe-coding-resources) | Security & Pre-Deploy Checks | [#448](https://github.com/acvnace/awesome-vibe-coding-resources/pull/448) (starred in browser) |
| [infoslack/awesome-web-hacking](https://github.com/infoslack/awesome-web-hacking) | Tools | [#186](https://github.com/infoslack/awesome-web-hacking/pull/186) |
| [lirantal/awesome-nodejs-security](https://github.com/lirantal/awesome-nodejs-security) | GitHub Actions and CI/CD Security | [#219](https://github.com/lirantal/awesome-nodejs-security/pull/219) |
| [sottlmarek/DevSecOps](https://github.com/sottlmarek/DevSecOps) | DAST | [#169](https://github.com/sottlmarek/DevSecOps/pull/169) |
| [awesome-vibe-coding/awesome-vibe-coding](https://github.com/awesome-vibe-coding/awesome-vibe-coding) | CLI Tools | [#317](https://github.com/awesome-vibe-coding/awesome-vibe-coding/pull/317) |

**Later (gates):** `taskade/awesome-vibe-coding` (Jan 12, 2027 / 30-day age); Marketplace → `GuillaumeFalourd/useful-actions`; star/age gates on `dynamic-analysis` / `awesome-nodejs`.

**Review bots:** If cubic (or similar) flags “personal project / N stars” and that rule is **not** in the list `CONTRIBUTING.md`, reply won’t-fix + cite CONTRIBUTING; don’t pad the README. See `docs/globalDev/npmOssPackage.md` → Review bots on awesome PRs. Example: lirantal [#219](https://github.com/lirantal/awesome-nodejs-security/pull/219).

**Pitch line (adapt per list):**

> Free MIT CLI: `npx isitcooked <domain>` runs local zero-auth passive checks (headers, SPF/DMARC, robots/sitemap, `.env`/`.git`/source-map exposure). Optional deeper scan at [audit.yatsiv.com](https://audit.yatsiv.com).

## 3. Show HN / Peerlist / DevHunt

Per `projectSpecifics.md`: hold Show HN until the GitHub artifact is live; then link the repo (not only the SaaS landing).
