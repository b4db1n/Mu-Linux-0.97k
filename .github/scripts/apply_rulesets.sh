#!/usr/bin/env bash
# Apply the rulesets in .github/rulesets/*.json to the GitHub repository.
#
# Usage:
#   GH_TOKEN=... .github/scripts/apply_rulesets.sh [owner/repo]
#
# The token needs Administration read/write permission on the repo: the
# GITHUB_TOKEN from Actions cannot create or edit rulesets.
# If no repository is given, it uses `origin` via `gh repo view`.
# Rulesets are matched by name, so the script can be re-run without duplicates.
set -euo pipefail

repo="${1:-}"
if [ -z "$repo" ]; then
  repo="$(gh repo view --json nameWithOwner -q .nameWithOwner)"
fi

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
rulesets_dir="$root/.github/rulesets"

shopt -s nullglob
files=("$rulesets_dir"/*.json)
if [ ${#files[@]} -eq 0 ]; then
  echo "No rulesets found in $rulesets_dir" >&2
  exit 1
fi

for file in "${files[@]}"; do
  name="$(jq -er '.name' "$file")"
  name_json="$(jq -c '.name' "$file")"

  # Capped at 100 per page: enough for a normal repo and avoids relying on
  # --paginate when taking the first id.
  id="$(gh api "repos/$repo/rulesets?per_page=100" \
    --jq ".[] | select(.name == $name_json) | .id" | sed -n '1p')"

  if [ -n "$id" ]; then
    echo "Updating ruleset \"${name}\" (#$id)..."
    gh api --method PUT "repos/$repo/rulesets/$id" \
      -H "X-GitHub-Api-Version: 2022-11-28" \
      --input "$file" >/dev/null
  else
    echo "Creating ruleset \"${name}\"..."
    gh api --method POST "repos/$repo/rulesets" \
      -H "X-GitHub-Api-Version: 2022-11-28" \
      --input "$file" >/dev/null
  fi
done

echo "Rulesets applied to $repo."
