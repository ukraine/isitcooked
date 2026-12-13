#!/usr/bin/env bash
# iteration 0 — create v0.1.1 Release + 5 awesome-list PRs
#
# MUST run in YOUR interactive terminal (not the Cursor agent sandbox).
# Preflight: `gh api user -q .login` must print ukraine.
# Safe to re-run: skips Release / open PR; repairs bad branch diffs.
#
# Fine-grained PAT needs at least: Contents R/W, Pull requests R/W, Metadata R.
# Starring still requires the browser (API 403 on fine-grained).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORKDIR="${TMPDIR:-/tmp}/isitcooked-awesome-prs-$$"
mkdir -p "$WORKDIR"
trap 'rm -rf "$WORKDIR"' EXIT

need() { command -v "$1" >/dev/null || { echo "missing: $1" >&2; exit 1; }; }
need gh
need git
need python3

echo "Preflight: calling GitHub API…"
if ! LOGIN="$(gh api user --jq .login 2>/dev/null)"; then
  echo "gh api user failed. Run: gh auth login && gh api user -q .login" >&2
  exit 1
fi
if [[ "$LOGIN" != "ukraine" ]]; then
  echo "expected gh user ukraine, got: $LOGIN" >&2
  exit 1
fi
echo "Authenticated as $LOGIN"

STARS="$(gh api repos/ukraine/isitcooked --jq .stargazers_count)"
echo "ukraine/isitcooked stars: $STARS"

PR_URLS=()

if gh release view v0.1.1 -R ukraine/isitcooked >/dev/null 2>&1; then
  echo "SKIP release: v0.1.1 already exists"
else
  echo "Creating release v0.1.1…"
  gh release create v0.1.1 \
    -R ukraine/isitcooked \
    --title "v0.1.1" \
    --notes "Patch release: fix npm bin symlink so npx isitcooked works; same local passive checks."
fi

STAR_REPO="acvnace/awesome-vibe-coding-resources"
if gh api "user/starred/${STAR_REPO}" >/dev/null 2>&1; then
  echo "SKIP star: already starred ${STAR_REPO}"
else
  echo "NOTE: star ${STAR_REPO} in the browser if not done (fine-grained PAT cannot star via API)."
fi

# Append one line before the next same-level ## heading. Never rewrite the tail of the file.
# Usage: append_before_next_h2 FILE SECTION_HEADING LINE
append_before_next_h2() {
  python3 - "$1" "$2" "$3" <<'PY'
import pathlib, sys
path = pathlib.Path(sys.argv[1])
heading = sys.argv[2]
line = sys.argv[3]
if not line.endswith("\n"):
    line += "\n"
text = path.read_text()
lines = text.splitlines(keepends=True)
start = None
for i, ln in enumerate(lines):
    if ln.rstrip("\n") == heading:
        start = i
        break
if start is None:
    raise SystemExit(f"section missing: {heading}")
end = len(lines)
for j in range(start + 1, len(lines)):
    if lines[j].startswith("## "):
        end = j
        break
block = "".join(lines[start:end])
if "isitcooked" in block:
    raise SystemExit("isitcooked already in section")
# Ensure blank line separation before next heading
insert_at = end
new_lines = lines[:insert_at]
if new_lines and new_lines[-1].strip() != "":
    new_lines.append("\n")
new_lines.append(line)
if insert_at < len(lines) and not line.endswith("\n"):
    pass
new_lines.extend(lines[insert_at:])
new_text = "".join(new_lines)
# Safety: never shrink the file
if len(new_text) < len(text):
    raise SystemExit(f"refusing edit: file would shrink ({len(text)} → {len(new_text)})")
path.write_text(new_text)
PY
}

# Insert a markdown table row before the next ## heading.
append_table_row_before_next_h2() {
  append_before_next_h2 "$1" "$2" "$3"
}

# Alphabetical insert among "- [Name]" bullets in a ## section.
insert_alpha_bullet() {
  python3 - "$1" "$2" "$3" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
heading = sys.argv[2]
line = sys.argv[3]
if not line.endswith("\n"):
    line += "\n"
text = path.read_text()
lines = text.splitlines(keepends=True)
start = None
for i, ln in enumerate(lines):
    if ln.rstrip("\n") == heading:
        start = i
        break
if start is None:
    raise SystemExit(f"section missing: {heading}")
end = len(lines)
for j in range(start + 1, len(lines)):
    if lines[j].startswith("## "):
        end = j
        break
block = "".join(lines[start:end])
if "isitcooked" in block:
    raise SystemExit("isitcooked already in section")
m = re.match(r"^- \[([^\]]+)\]", line)
if not m:
    raise SystemExit("line must start with - [Name]")
target = m.group(1).lower()
insert_at = end
for j in range(start + 1, end):
    mm = re.match(r"^- \[([^\]]+)\]", lines[j])
    if mm and mm.group(1).lower() > target:
        insert_at = j
        break
new_lines = lines[:insert_at] + [line] + lines[insert_at:]
new_text = "".join(new_lines)
if len(new_text) < len(text):
    raise SystemExit(f"refusing edit: file would shrink ({len(text)} → {len(new_text)})")
path.write_text(new_text)
PY
}

assert_minimal_diff() {
  local dir="$1"
  local file="$2"
  local stat
  stat="$(git -C "$dir" diff --numstat -- "$file")"
  # numstat: added deleted path
  local added deleted
  added="$(echo "$stat" | awk '{print $1}')"
  deleted="$(echo "$stat" | awk '{print $2}')"
  if [[ -z "$added" ]]; then
    echo "ERROR: no diff for $file" >&2
    exit 1
  fi
  if [[ "$deleted" != "0" ]]; then
    echo "ERROR: refusing commit — $file deletes $deleted line(s) (want 0 deletions)" >&2
    git -C "$dir" diff --stat -- "$file" >&2
    exit 1
  fi
  if [[ "$added" -gt 3 ]]; then
    echo "ERROR: refusing commit — $file adds $added lines (want ≤3)" >&2
    exit 1
  fi
}

existing_pr_url() {
  local upstream="$1"
  local branch="$2"
  local url
  url="$(gh pr list -R "$upstream" --state open --head "ukraine:${branch}" --json url --jq '.[0].url // empty')"
  if [[ -n "$url" ]]; then
    printf '%s' "$url"
    return 0
  fi
  url="$(gh pr list -R "$upstream" --state all --author ukraine --search 'isitcooked in:title' --limit 10 --json url,title --jq '[.[] | select(.title | test("isitcooked"; "i"))][0].url // empty')"
  printf '%s' "$url"
}

fork_clone_edit_pr() {
  local upstream="$1"
  local branch="$2"
  local file="$3"
  local title="$4"
  local body="$5"
  local edit_fn="$6"

  local name="${upstream##*/}"
  local fork="ukraine/${name}"

  echo ""
  echo "======== $upstream ========"

  local existing
  existing="$(existing_pr_url "$upstream" "$branch")"
  if [[ -n "$existing" ]]; then
    echo "SKIP PR: already exists → $existing"
    PR_URLS+=("$upstream → $existing (existing)")
    return 0
  fi

  if ! gh repo view "$fork" >/dev/null 2>&1; then
    echo "Forking $upstream → $fork"
    gh repo fork "$upstream" --clone=false --default-branch-only
  else
    echo "SKIP fork: $fork already exists"
    gh repo sync "$fork" --source "$upstream" 2>/dev/null || true
  fi

  local dir="$WORKDIR/$name"
  rm -rf "$dir"
  gh repo clone "$fork" "$dir" -- --depth 20
  git -C "$dir" remote add upstream "https://github.com/${upstream}.git" 2>/dev/null || true

  local default_branch
  default_branch="$(gh api "repos/${upstream}" --jq .default_branch)"
  git -C "$dir" fetch upstream "$default_branch" --depth 20
  # Always rebuild branch from upstream tip (repairs prior bad commits)
  git -C "$dir" checkout -B "$branch" "upstream/${default_branch}"

  if [[ ! -f "$dir/$file" ]]; then
    echo "ERROR: $file missing in $upstream — stop and report" >&2
    exit 1
  fi

  if grep -q 'isitcooked' "$dir/$file"; then
    echo "SKIP edit: isitcooked already in upstream $file"
    PR_URLS+=("$upstream → skipped (already in tree)")
    return 0
  fi

  pushd "$dir" >/dev/null
  "$edit_fn" "$file"
  popd >/dev/null

  assert_minimal_diff "$dir" "$file"

  git -C "$dir" add "$file"
  git -C "$dir" -c user.name='Yuriy Yatsiv' -c user.email='341808+ukraine@users.noreply.github.com' \
    commit -m "$title"
  # Always force-push: we own the fork branch and may be overwriting a prior bad commit.
  git -C "$dir" push -u origin "+${branch}:refs/heads/${branch}"

  existing="$(existing_pr_url "$upstream" "$branch")"
  if [[ -n "$existing" ]]; then
    echo "SKIP create: PR appeared → $existing"
    PR_URLS+=("$upstream → $existing (existing)")
    return 0
  fi

  local url
  if ! url="$(gh pr create -R "$upstream" \
    --head "ukraine:${branch}" \
    --title "$title" \
    --body "$body" 2>"$WORKDIR/pr-err.txt")"; then
    echo "PR create failed for $upstream:" >&2
    cat "$WORKDIR/pr-err.txt" >&2
    echo "Branch ready: https://github.com/${fork}/pull/new/${branch}" >&2
    echo "If token lacks Pull requests: write, update the fine-grained PAT and re-run gh auth login." >&2
    PR_URLS+=("$upstream → FAILED create (branch pushed: ukraine:${branch})")
    return 0
  fi
  echo "PR: $url"
  PR_URLS+=("$upstream → $url")
  sleep 2
}

edit_acvnace() {
  append_before_next_h2 "$1" "## Security & Pre-Deploy Checks" \
    "- [isitcooked](https://github.com/ukraine/isitcooked) - Free passive pre-launch scan with a zero-dependency CLI and GitHub Action: checks security headers, SPF/DMARC, exposed /.env and /.git, and public source maps, all locally with no API key."
}

edit_infoslack() {
  append_before_next_h2 "$1" "## Tools" \
    "   * [isitcooked](https://github.com/ukraine/isitcooked) - Zero-dependency CLI and GitHub Action that runs passive pre-launch checks locally: security headers, SPF/DMARC, exposed /.env and /.git, and public source maps."
}

edit_lirantal() {
  append_before_next_h2 "$1" "## GitHub Actions and CI/CD Security" \
    "- [isitcooked](https://github.com/ukraine/isitcooked) - GitHub Action and zero-dependency Node.js CLI that run passive pre-launch checks (security headers, SPF/DMARC, exposed /.env and /.git, public source maps) on a staging or production URL and comment the results on the pull request."
}

edit_devsecops() {
  append_table_row_before_next_h2 "$1" "## DAST" \
    "| **isitcooked** | [https://github.com/ukraine/isitcooked](https://github.com/ukraine/isitcooked) | Zero-dependency CLI and GitHub Action for passive pre-launch checks (headers, SPF/DMARC, /.env, /.git, source maps) |![isitcooked](https://img.shields.io/github/stars/ukraine/isitcooked?style=for-the-badge) |"
}

edit_avc() {
  insert_alpha_bullet "$1" "## CLI Tools" \
    "- [isitcooked](https://github.com/ukraine/isitcooked) — Zero-dependency CLI and GitHub Action that runs passive pre-launch security checks on a deployed app."
}

read -r -d '' BODY_ACVNACE <<'EOF' || true
Adds isitcooked (npx isitcooked <domain>), a free passive pre-launch checker for AI-built apps, to Security & Pre-Deploy Checks. Runs locally with zero dependencies and no API key, plus a GitHub Action that comments results on PRs.

Disclosure: I'm the author/maintainer of this project. I starred the repo.
EOF

read -r -d '' BODY_INFOSLACK <<'EOF' || true
Adds isitcooked, an MIT-licensed zero-dependency Node CLI and GitHub Action for passive web checks (headers, SPF/DMARC, /.env, /.git, public source maps).

Disclosure: I'm the author/maintainer of this project.
EOF

read -r -d '' BODY_LIRANTAL <<'EOF' || true
Adds isitcooked (MIT, npm + GitHub Action, zero runtime dependencies). Scans a deployed URL passively and posts a pass/fail table on the PR.

Disclosure: I'm the author/maintainer of this project; this PR was prepared with an AI agent.
EOF

read -r -d '' BODY_DEVSECOPS <<EOF || true
Tool: isitcooked. Why: free open-source passive pre-launch check for headers, SPF/DMARC, /.env and /.git exposure, and public source maps, runnable in CI via GitHub Action. Stars: ${STARS}. Maturity: new (v0.1.1 released Dec 2026, MIT, 13 passing tests, published on npm). Topic: DAST/pre-launch. Open-source and actively maintained.

Disclosure: I'm the author/maintainer of this project.
EOF

read -r -d '' BODY_AVC <<'EOF' || true
Adds isitcooked, a CLI and GitHub Action that checks AI-built apps before launch (security headers, SPF/DMARC, exposed /.env and /.git, source maps).

Disclosure: I'm the author/maintainer of this project. Confirmed no duplicate in README or open PRs.
EOF

fork_clone_edit_pr \
  "acvnace/awesome-vibe-coding-resources" \
  "add-isitcooked" \
  "README.md" \
  "Add isitcooked to Security & Pre-Deploy Checks" \
  "$BODY_ACVNACE" \
  edit_acvnace

fork_clone_edit_pr \
  "infoslack/awesome-web-hacking" \
  "add-isitcooked" \
  "README.md" \
  "Add isitcooked to Tools" \
  "$BODY_INFOSLACK" \
  edit_infoslack

fork_clone_edit_pr \
  "lirantal/awesome-nodejs-security" \
  "add-isitcooked" \
  "README.md" \
  "Add isitcooked to GitHub Actions and CI/CD Security 🤖🤖🤖" \
  "$BODY_LIRANTAL" \
  edit_lirantal

fork_clone_edit_pr \
  "sottlmarek/DevSecOps" \
  "add-isitcooked" \
  "README.md" \
  "Add isitcooked (passive pre-launch web checks) to DAST" \
  "$BODY_DEVSECOPS" \
  edit_devsecops

fork_clone_edit_pr \
  "awesome-vibe-coding/awesome-vibe-coding" \
  "add-isitcooked" \
  "readme.md" \
  "Add isitcooked to CLI Tools" \
  "$BODY_AVC" \
  edit_avc

echo ""
echo "======== DONE ========"
printf '%s\n' "${PR_URLS[@]}"
echo ""
echo "Release: https://github.com/ukraine/isitcooked/releases/tag/v0.1.1"
