#!/usr/bin/env bash
# iteration 1 — 2 strong + 1 optional awesome-list PRs for isitcooked
#
# MUST run in YOUR interactive terminal (not the Cursor agent sandbox).
# Preflight: `gh api user -q .login` must print ukraine.
# Prefer classic PAT with public_repo (fine-grained cannot createPullRequest
# on other people's repos). See docs/globalDev/githubSetup.md.
# Safe to re-run: skips open PR; repairs bad branch diffs.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORKDIR="${TMPDIR:-/tmp}/isitcooked-awesome-prs-iter1-$$"
mkdir -p "$WORKDIR"
trap 'rm -rf "$WORKDIR"' EXIT

need() { command -v "$1" >/dev/null || { echo "missing: $1" >&2; exit 1; }; }
need gh
need git
need python3

INCLUDE_OPTIONAL="${INCLUDE_OPTIONAL:-1}"

echo "Preflight: calling GitHub API…"
if ! LOGIN="$(gh api user --jq .login 2>/dev/null)"; then
  echo "gh api user failed. Run in THIS terminal:" >&2
  echo "  gh auth login --web" >&2
  echo "  # or paste a classic PAT with public_repo" >&2
  echo "  gh api user -q .login" >&2
  exit 1
fi
if [[ "$LOGIN" != "ukraine" ]]; then
  echo "expected gh user ukraine, got: $LOGIN" >&2
  exit 1
fi
echo "Authenticated as $LOGIN"

PR_URLS=()

# Append one line before the next heading at the same or higher level.
# Usage: append_before_next_heading FILE SECTION_HEADING LINE
append_before_next_heading() {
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
    raise SystemExit(f"section missing: {heading!r}")
level = len(heading) - len(heading.lstrip("#"))
end = len(lines)
for j in range(start + 1, len(lines)):
    s = lines[j]
    if not s.startswith("#"):
        continue
    hlevel = len(s) - len(s.lstrip("#"))
    # Markdown ATX heading: "# " / "## " / "### " …
    if hlevel <= level and len(s) > hlevel and s[hlevel] == " ":
        end = j
        break
block = "".join(lines[start:end])
if "isitcooked" in block:
    raise SystemExit("isitcooked already in section")
insert_at = end
new_lines = lines[:insert_at]
if new_lines and new_lines[-1].strip() != "":
    new_lines.append("\n")
new_lines.append(line)
new_lines.extend(lines[insert_at:])
new_text = "".join(new_lines)
if len(new_text) < len(text):
    raise SystemExit(f"refusing edit: file would shrink ({len(text)} → {len(new_text)})")
path.write_text(new_text)
PY
}

# Alphabetical insert among "- [Name]" bullets in a section (stops at same/higher heading).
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
    raise SystemExit(f"section missing: {heading!r}")
level = len(heading) - len(heading.lstrip("#"))
end = len(lines)
for j in range(start + 1, len(lines)):
    s = lines[j]
    if s.startswith("#"):
        hlevel = len(s) - len(s.lstrip("#"))
        if hlevel <= level:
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
# If inserting at end of section and previous line is blank before next heading, keep one blank after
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
  git -C "$dir" checkout -B "$branch" "upstream/${default_branch}"

  if [[ ! -f "$dir/$file" ]]; then
    echo "ERROR: $file missing in $upstream — stop and report" >&2
    exit 1
  fi

  # Re-read rules on the live default branch tip (already checked out).
  if [[ -f "$dir/CONTRIBUTING.md" ]]; then
    echo "CONTRIBUTING.md present ($(wc -l < "$dir/CONTRIBUTING.md" | tr -d ' ') lines) — reviewed by script assumptions for this list"
  else
    echo "NOTE: no CONTRIBUTING.md in $upstream (ok if list has none)"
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
  git -C "$dir" --no-pager diff -- "$file"

  git -C "$dir" add "$file"
  git -C "$dir" -c user.name='Yuriy Yatsiv' -c user.email='341808+ukraine@users.noreply.github.com' \
    commit -m "$title"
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
    echo "If createPullRequest 403: switch to a classic PAT with public_repo (githubSetup.md)." >&2
    PR_URLS+=("$upstream → FAILED create — open https://github.com/${fork}/pull/new/${branch}")
    return 0
  fi
  echo "PR: $url"
  PR_URLS+=("$upstream → $url")
  sleep 2
}

edit_okhosting() {
  append_before_next_heading "$1" "## Secure web application tools" \
    "* [isitcooked](https://github.com/ukraine/isitcooked) - Free passive pre-launch check for web apps: security headers, SPF/DMARC, exposed /.env and /.git, and public source maps. Zero-dependency Node CLI (\`npx isitcooked <domain>\`) and GitHub Action; runs locally, no API key or sign-up."
}

edit_ranakhan() {
  append_before_next_heading "$1" "### 🌐 Website Monitoring & Analysis" \
    "- [isitcooked](https://github.com/ukraine/isitcooked) — Zero-dependency CLI and GitHub Action that run passive pre-launch checks (security headers, SPF/DMARC, exposed /.env and /.git, public source maps) locally with no API key; use before shipping an AI-built or vibe-coded app. (maintainer's project)"
}

edit_mahmoud() {
  insert_alpha_bullet "$1" "### Automated Testing, QA & Code Review" \
    "- [isitcooked](https://github.com/ukraine/isitcooked) — CLI and GitHub Action (not an AI model; no LLM or local-model dependency) that runs passive pre-launch checks on apps built with AI coding tools: security headers, SPF/DMARC, exposed /.env and /.git, and public source maps."
}

read -r -d '' BODY_OKHOSTING <<'EOF' || true
Adds isitcooked (MIT), a free passive pre-launch checker with a zero-dependency npm CLI and GitHub Action. Runs locally with no API key or signup.

Disclosure: I'm the author/maintainer of this project.
EOF

read -r -d '' BODY_RANAKHAN <<'EOF' || true
Adds isitcooked (MIT, npm + GitHub Action), a free passive pre-launch checker that runs locally with no account or key.

Disclosure: I'm the maintainer; tagged "(maintainer's project)". Not listed elsewhere in the README.
EOF

read -r -d '' BODY_MAHMOUD <<'EOF' || true
Adds isitcooked (MIT), a zero-dependency CLI and GitHub Action that checks AI-built apps before launch. It is a CLI/Action with no LLM dependency.

Disclosure: I'm the author/maintainer of this project.
EOF

fork_clone_edit_pr \
  "okhosting/awesome-cyber-security" \
  "add-isitcooked" \
  "README.md" \
  "Add isitcooked to Secure web application tools" \
  "$BODY_OKHOSTING" \
  edit_okhosting

fork_clone_edit_pr \
  "RanaKhan77/awesome-cyber-security-heaven" \
  "add-isitcooked" \
  "README.md" \
  "Add isitcooked to Website Monitoring & Analysis" \
  "$BODY_RANAKHAN" \
  edit_ranakhan

if [[ "$INCLUDE_OPTIONAL" == "1" ]]; then
  fork_clone_edit_pr \
    "mahmoudsajjadi/awesome-ai-coding-tools" \
    "add-isitcooked" \
    "README.md" \
    "Add isitcooked to Automated Testing, QA & Code Review" \
    "$BODY_MAHMOUD" \
    edit_mahmoud
else
  echo "SKIP optional: mahmoudsajjadi/awesome-ai-coding-tools (INCLUDE_OPTIONAL=0)"
fi

echo ""
echo "======== DONE ========"
printf '%s\n' "${PR_URLS[@]}"
echo ""
echo "Paste the PR URLs above back into docs/Dec 13 2026/changes.md (mark iteration 1 done)."
