#!/usr/bin/env bash
# Which pinned things (sources.tsv, shepherdr.pin, herdr-chat.pin) have newer commits upstream. Only reports.
set -euo pipefail
readonly D="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# What is new, as commit titles (at most 15): `titles <repo> <pinned sha> [path]` for a repo's commits since the pin, optionally only those touching a path.
titles() {
  local since; since=$(gh api "repos/$1/commits/$2" -q .commit.committer.date 2>/dev/null) || return 0
  gh api "repos/$1/commits?since=$since&per_page=15${3:+&path=$3}" -q ".[] | select(.sha != \"$2\") | \"       \" + .sha[0:7] + \" \" + (.commit.message | split(\"\\n\")[0])" 2>/dev/null || true
}

# Shepherdr is my fork too (falcaopetri/shepherdr, branch `mine`: upstream at the pin's base plus my commits): report the
# fork's branch, and how far upstream's main (eliasstravik/shepherdr, where my PR goes) has moved on from the fork's `mine`.
read -r srepo ssha < <(grep -v '^#' "$D/shepherdr.pin")
head=$(gh api "repos/$srepo/commits/mine" -q .sha 2>/dev/null) || head=
if [[ -z $head ]]; then echo "?  shepherdr: $srepo unreachable"
elif [[ $head == "$ssha" ]]; then echo "=  shepherdr"
else echo "new  shepherdr: https://github.com/$srepo/compare/${ssha:0:7}...${head:0:7}"; fi
behind=$(gh api "repos/$srepo/compare/mine...eliasstravik:main" -q .ahead_by 2>/dev/null || echo "?")
[[ $behind == 0 || $behind == "?" ]] || echo "new  shepherdr upstream: eliasstravik/main is $behind commit(s) ahead of the fork's mine"
[[ $behind == 0 || $behind == "?" ]] || gh api "repos/$srepo/compare/mine...eliasstravik:main" -q '.commits[-15:][] | "       " + .sha[0:7] + " " + (.commit.message | split("\n")[0])' 2>/dev/null || true

# herdr-chat is my fork: report the fork's branch, and what upstream (ChmaraX) has that the fork lacks.
read -r crepo csha < <(grep -v '^#' "$D/herdr-chat.pin")
head=$(gh api "repos/$crepo/commits/mine" -q .sha 2>/dev/null) || head=
if [[ -z $head ]]; then echo "?  herdr-chat: $crepo unreachable"
elif [[ $head == "$csha" ]]; then echo "=  herdr-chat"
else echo "new  herdr-chat: https://github.com/$crepo/compare/${csha:0:7}...${head:0:7}"; fi
behind=$(gh api "repos/$crepo/compare/mine...ChmaraX:main" -q .ahead_by 2>/dev/null || echo "?")
[[ $behind == 0 ]] || echo "new  herdr-chat upstream: ChmaraX/main is $behind commit(s) ahead of the fork's mine"
[[ $behind == 0 || $behind == "?" ]] || gh api "repos/$crepo/compare/mine...ChmaraX:main" -q '.commits[-15:][] | "       " + .sha[0:7] + " " + (.commit.message | split("\n")[0])' 2>/dev/null || true

while IFS=$'\t' read -r mod repo subpath sha _license _mode; do
  [[ -z $mod || $mod == \#* ]] && continue
  head=$(gh api "repos/$repo/commits/HEAD" -q .sha 2>/dev/null) || { echo "?  $mod: $repo unreachable"; continue; }
  if [[ $head == "$sha" ]]; then echo "=  $mod"; continue; fi
  changed=$(gh api "repos/$repo/compare/$sha...$head" -q "[.files[].filename | select(startswith(\"$subpath/\"))] | length" 2>/dev/null || echo "?")
  if [[ $changed == 0 ]]; then echo "=  $mod (the repo moved, not this mod)"
  else echo "new  $mod: $changed file(s) changed, https://github.com/$repo/compare/${sha:0:7}...${head:0:7}"; titles "$repo" "$sha" "$subpath"; fi
done < "$D/sources.tsv"
