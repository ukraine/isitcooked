#!/usr/bin/env bash
# Reply on lirantal/awesome-nodejs-security#219 cubic review.
# Run in your authenticated terminal (classic PAT).
# Review: https://github.com/lirantal/awesome-nodejs-security/pull/219#pullrequestreview-6320497726
set -euo pipefail

REPO="lirantal/awesome-nodejs-security"
PR=219
REVIEW_ID=6320497726

STARS="$(gh api repos/ukraine/isitcooked --jq .stargazers_count)"
echo "ukraine/isitcooked stars: ${STARS}"

BODY_FILE="$(mktemp)"
trap 'rm -f "${BODY_FILE}"' EXIT

cat >"${BODY_FILE}" <<EOF
Not fixing in this PR -- cubic's custom 50-star / personal-project vetting is **not** in this repo's [CONTRIBUTING.md](https://github.com/lirantal/awesome-nodejs-security/blob/main/CONTRIBUTING.md).

- CONTRIBUTING only asks for correct category, end-of-list placement, spelling, and (for agents) a title ending in the three-robot emoji -- which this PR uses.
- Authorship is disclosed in the PR body (I am the author/maintainer).
- \`ukraine/isitcooked\` currently has **${STARS}** GitHub stars (created Dec 13 2026), so a hard 50-star gate would fail -- but that gate is cubic policy, not this list's published rules.

Happy to close and resubmit later if the maintainer wants an adoption bar. Otherwise please dismiss/resolve this cubic finding.
EOF

echo "Posting PR comment (cubic: reply to push back / resolve)..."
gh pr comment "${PR}" -R "${REPO}" --body-file "${BODY_FILE}"

echo "Done. Resolve the cubic thread here if it does not auto-clear:"
echo "https://github.com/${REPO}/pull/${PR}#pullrequestreview-${REVIEW_ID}"
