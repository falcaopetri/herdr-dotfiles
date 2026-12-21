#!/usr/bin/env bash
# Installs this setup into the Herdr desktop app (~/.config/herdr-app); safe to re-run.
#   Shepherdr (pinned, shepherdr.pin) + my mod keys-help + borrowed mods (sources.tsv) + Devin status hooks
#   + a patch that lets Shepherdr's chat follow Devin.
#   ./install.sh                 everything
#   ./install.sh --no-shepherdr  skip Shepherdr
#   ./install.sh --no-herdr-chat skip herdr-chat (my fork at herdr-chat.pin, installed before everything else)
#   ./install.sh --fetch         only download (the one step that needs the internet), then stop
# Everything from the internet is downloaded first, in step 0 (one tarball per repo, one git fetch for Shepherdr),
# into $CACHE; the rest works offline, so switching networks only has to cover `./install.sh --fetch`.
# Replaced files are copied first to $APP/backup-<time>/. Needs jq, git, rsync, python3.
set -euo pipefail
readonly HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly APP="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
readonly BACKUP="$APP/backup-$(date +%Y%m%d-%H%M%S)"
readonly SRC="${SHEPHERDR_SRC:-$HOME/src/shepherdr}"
readonly CHATSRC="${HERDR_CHAT_SRC:-$HOME/src/herdr-chat}"
readonly CACHE="${HERDR_DOTFILES_CACHE:-$HOME/.cache/herdr-dotfiles}"
extra=" $* "

[[ -d "$APP" ]] || { echo "No $APP: open the Herdr app once, then run this again." >&2; exit 1; }
for c in jq git rsync python3 curl tar; do command -v "$c" >/dev/null || { echo "$c is required." >&2; exit 1; }; done
# herdr-chat installed (its new-chat mod is in the app home): its `chat` mod stands in for Shepherdr's, which lives on as mods/chat.orig.
# Shepherdr's installer would put its own `chat` back, and the patches for Shepherdr's chat (4c) have nothing to patch.
HERDR_CHAT=0; [[ -f "$APP/mods/new-chat/mod.json" ]] && HERDR_CHAT=1
backup() { [[ -e "$APP/$1" ]] || return 0; mkdir -p "$BACKUP/$(dirname "$1")"; cp -R "$APP/$1" "$BACKUP/$1"; }

# 0. Download everything that is needed (the only step that uses the network); what is already in $CACHE / $SRC is skipped.
#    Shepherdr: its clone in $SRC (`shepherdr update` pulls there), one fetch. Mods: one tarball per repo@commit.
want() { [[ $2 == default || $extra == *" $1 "* ]]; }   # want <mod> <mode>
tarball() { echo "$CACHE/${1//\//_}-$2.tar.gz"; }          # tarball <repo> <sha>
mkdir -p "$CACHE"
if [[ $extra != *" --no-shepherdr "* ]]; then
  read -r srepo ssha < <(grep -v '^#' "$HERE/shepherdr.pin")
  # origin is upstream (`shepherdr update` pulls it); the pinned commit comes from the fork (refs pin/*), which may be the only place it is.
  [[ -d "$SRC/.git" ]] || git clone -q --no-checkout "https://github.com/eliasstravik/shepherdr" "$SRC"
  git -C "$SRC" cat-file -e "$ssha^{commit}" 2>/dev/null || { echo "fetch shepherdr@${ssha:0:7}"; git -C "$SRC" fetch -q "https://github.com/$srepo" "+refs/heads/*:refs/remotes/pin/*"; }
fi
if [[ $extra != *" --no-herdr-chat "* ]]; then
  read -r crepo csha < <(grep -v '^#' "$HERE/herdr-chat.pin")
  [[ -e "$CHATSRC/.git" ]] || git clone -q --no-checkout "https://github.com/$crepo" "$CHATSRC"
  git -C "$CHATSRC" cat-file -e "$csha^{commit}" 2>/dev/null || { echo "fetch herdr-chat@${csha:0:7}"; git -C "$CHATSRC" fetch -q origin; }
fi
while IFS=$'\t' read -r mod repo _subpath sha _license mode; do
  [[ -z $mod || $mod == \#* ]] && continue
  want "$mod" "$mode" || continue
  f=$(tarball "$repo" "$sha"); [[ -s $f ]] && continue
  echo "fetch $repo@${sha:0:7}"
  curl -fsSL --retry 3 -o "$f.part" "https://codeload.github.com/$repo/tar.gz/$sha" && mv "$f.part" "$f"
done < "$HERE/sources.tsv"
# pele (pele.pin): the npm tarball, checked against its SHA-256 (a mismatch deletes it and stops: nothing unchecked is ever installed).
read -r pver psha < <(grep -v '^#' "$HERE/pele.pin")
PELE_TGZ="$CACHE/pele-$pver.tgz"
if [[ ! -s $PELE_TGZ ]]; then
  echo "fetch pele@$pver"
  curl -fsSL --retry 3 -o "$PELE_TGZ.part" "https://registry.npmjs.org/pele/-/pele-$pver.tgz" && mv "$PELE_TGZ.part" "$PELE_TGZ"
fi
[[ $(shasum -a 256 "$PELE_TGZ" | cut -d' ' -f1) == "$psha" ]] || { rm -f "$PELE_TGZ"; echo "pele-$pver.tgz does not match the SHA-256 in pele.pin; deleted." >&2; exit 1; }
if [[ $extra == *" --fetch "* ]]; then echo "Downloaded into $CACHE (and $SRC). Run ./install.sh to install, offline."; exit 0; fi

# 0b. herdr-chat (my fork, devin-provider branch), at its pinned commit, from a stable clone ($CHATSRC). Its `chat` mod has the same
#     name as Shepherdr's, which is moved to mods/chat.orig first (its installer refuses a mods/chat that is not its own).
#     Not fatal: without node >= 24 or an agent on PATH it says why, Shepherdr's chat is put back, and the install goes on without it.
if [[ $extra != *" --no-herdr-chat "* ]]; then
  git -C "$CHATSRC" checkout -q "$csha"
  moved=0
  if [[ -d "$APP/mods/chat" && ! -f "$APP/mods/chat/.herdr-chat" && ! -e "$APP/mods/chat.orig" ]]; then
    backup mods/chat; mv "$APP/mods/chat" "$APP/mods/chat.orig"; moved=1
  fi
  if HERDR_APP_HOME="$APP" "$CHATSRC/install.sh" --no-subagents; then :
  else
    echo "warn  herdr-chat did not install (see above); continuing without it" >&2
    [[ $moved = 1 ]] && { rm -rf "$APP/mods/chat"; mv "$APP/mods/chat.orig" "$APP/mods/chat"; }
  fi
  [[ -f "$APP/mods/new-chat/mod.json" ]] && HERDR_CHAT=1
fi

# 1. Shepherdr, at its pinned commit, from a stable clone ($SRC).
#    --no-build: no web app/service (needs bun + tailscale; rerun without it to add them).
if [[ $extra != *" --no-shepherdr "* ]]; then
  git -C "$SRC" checkout -q "$ssha"
  if [[ $HERDR_CHAT = 1 ]]; then
    # herdr-chat's chat mod is installed, so Shepherdr's installer (which would replace it) is not run. The Tasks panel draws
    # Shepherdr's chat from mods/chat.orig (integrations/chat-panel/patch-panel.py), which is kept fresh from the pin here.
    echo "chat  Shepherdr's chat at the pin -> mods/chat.orig (the Tasks panel draws it)"
    backup mods/chat.orig; mkdir -p "$APP/mods/chat.orig"
    rsync -a --delete --exclude mod.json "$SRC/mods/chat/" "$APP/mods/chat.orig/"
  else
    "$SRC/install.sh" --no-build --yes --keys keep
  fi
fi

# 2. App files: programs.json (merged) and icons; keys.json is merged (this repo wins per key).
backup keys.json; backup programs.json
for f in keys programs; do
  if [[ -f "$APP/$f.json" ]]; then jq -s '.[0] * .[1]' "$APP/$f.json" "$HERE/$f.json" > "$APP/$f.json.tmp" && mv "$APP/$f.json.tmp" "$APP/$f.json"
  else cp "$HERE/$f.json" "$APP/$f.json"; fi
done
# keys.removed: `<section> <key>` per line; the merge above only adds, so a key I dropped from keys.json is deleted here.
if [[ -f "$HERE/keys.removed" ]]; then
  while read -r section key _; do
    [[ -z "${section:-}" || "$section" == \#* ]] && continue
    jq --arg s "$section" --arg k "$key" 'if .[$s] then del(.[$s][$k]) else . end' "$APP/keys.json" > "$APP/keys.json.tmp" && mv "$APP/keys.json.tmp" "$APP/keys.json"
  done < "$HERE/keys.removed"
fi
mkdir -p "$APP/my-icons" && cp "$HERE"/my-icons/* "$APP/my-icons/"
echo "$HERE" > "$APP/dotfiles-path"   # where the `submit` mod appends requests.md

# 2b. Nothing goes back to the internet: the app's anonymous telemetry off, and Shepherdr's "Feedback offers" off (agents
#     never offer to file issues on GitHub; ideas go to requests.md via the `submit` mod). Both are merged into live files.
backup settings.json
jq -s '.[0] * .[1] | .telemetry = false' "$APP/settings.json" "$HERE/settings.json" > "$APP/settings.json.tmp" && mv "$APP/settings.json.tmp" "$APP/settings.json"   # settings.json here: only the keys I set (font_family)
SCFG="$HOME/.config/shepherdr/settings.json"
if [[ -f "$SCFG" ]]; then
  mkdir -p "$BACKUP/shepherdr" && cp "$SCFG" "$BACKUP/shepherdr/settings.json"
  jq '.everywhere.agents.feedback = false' "$SCFG" > "$SCFG.tmp" && mv "$SCFG.tmp" "$SCFG"
fi

# 3. My mods.
for d in "$HERE"/mods/*/; do
  n=$(basename "$d"); backup "mods/$n"
  mkdir -p "$APP/mods/$n" && rsync -a --delete --exclude pele.js --exclude .cache "$d" "$APP/mods/$n/"   # pele.js (step 3b) and the render cache are not in the repo
done

# 3b. pele (pele.pin, MIT) into my markdown-pele mod: dist/pele.js from the checked tarball; never committed.
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
mkdir -p "$APP/mods/markdown-pele" "$tmp/pele" && tar -xzf "$PELE_TGZ" -C "$tmp/pele" package/dist/pele.js
if cmp -s "$tmp/pele/package/dist/pele.js" "$APP/mods/markdown-pele/pele.js"; then :; else
  backup mods/markdown-pele/pele.js; cp "$tmp/pele/package/dist/pele.js" "$APP/mods/markdown-pele/pele.js"; echo "mod   markdown-pele  (pele@$pver, MIT)"
fi

# 4. Other people's mods, at the commit in sources.tsv.
while IFS=$'\t' read -r mod repo subpath sha license mode; do
  [[ -z $mod || $mod == \#* ]] && continue
  want "$mod" "$mode" || { echo "skip  $mod (optional: ./install.sh $mod)"; continue; }
  mkdir -p "$tmp/$mod" && tar -xzf "$(tarball "$repo" "$sha")" -C "$tmp/$mod" --strip-components=1
  backup "mods/$mod"
  mkdir -p "$APP/mods/$mod" && rsync -a --delete --exclude '*.d.ts' --exclude jsconfig.json "$tmp/$mod/$subpath/" "$APP/mods/$mod/"
  echo "mod   $mod  ($repo@${sha:0:7}, $license)"
done < "$HERE/sources.tsv"

# 4b. Layout "shepherdr-files": Shepherdr's layout with its Files panel swapped for the file-editor mod.
#     Generated from the live layouts/shepherdr.json each time, so Shepherdr updates carry over. Its keys
#     (layout:shepherdr) are copied to layout:shepherdr-files, then mine from keys.json (layout:shepherdr, layout:shepherdr-files) win.
if [[ -f "$APP/layouts/shepherdr.json" && -d "$APP/mods/file-editor" ]]; then
  backup layouts/shepherdr-files.json; backup keys.json
  # Also swaps the sidebar's Spaces list (spaces-chat) for my space-tree (each space with its agents and terminals under it), and docks desktop-notifications (0px block): the top node is wrapped in a column and its root-only keys move up to it.
  sb=space-tree; [[ -d "$APP/mods/agent-sidebar" ]] && sb=agent-sidebar   # jeffarese's sidebar (borrowed, patched in 4f) when present, else my space-tree
  # Claude's 5-hour and weekly quota (borrowed usage-limits mod) shares the status row. The block starts with every other provider
  # off, so the mod's one key-file reader (OpenCode Go) never runs, and with the card's session section off, so it opens no
  # session log; its gear turns them on, and the saved choice then wins. A pin bump must re-read the mod's provider list: a new
  # provider would start on.
  usage=false; [[ -f "$APP/mods/usage-limits/mod.json" ]] && usage=true
  # The Files slot: powertools' file-explorer (the tree; it splits the editor in beside the terminals) when installed, else the editor alone.
  fm=file-editor; [[ -d "$APP/mods/file-explorer" ]] && fm=file-explorer
  jq --arg sb "$sb" --arg fm "$fm" --argjson usage "$usage" '(.. | objects | select(.id? == "files" and .type? == "block") | .content.mod) = $fm
      | ["titlebar","traffic_lights","terminal_padding","background","preview","terminal_menu","toast","theme","colors","font","font_size","ui_font","terminal_opacity"] as $rk
      | with_entries(select(.key as $k | $rk | index($k))) + {id: "frame", type: "column", children: [
          with_entries(select(.key as $k | ($rk | index($k)) | not)),
          {id: "notifications", type: "block", content: {mod: "desktop-notifications"}, size: {px: 0}}]}
      | (.. | objects | select(.id? == "spaces" and .type? == "block") | .content.mod) = $sb
      | ["codex","agy","opencode","opencode-go","pi"] as $off
      | if $usage then (.. | objects | select(.id? == "status" and .type? == "block")) |= {id: "status-row", type: "row", size: .size, resizable: false, children: [
          . + {size: {weight: 1}},
          {id: "usage-limits", type: "block", size: {weight: 2.2}, min: 130, content: {mod: "usage-limits",
             props: {hidden: $off, panelHidden: ($off + ["session"]), spendOnBar: {opencode: false, pi: false}}}}]} else . end' \
    "$APP/layouts/shepherdr.json" > "$APP/layouts/shepherdr-files.json.tmp" && mv "$APP/layouts/shepherdr-files.json.tmp" "$APP/layouts/shepherdr-files.json"
  # The powertools file editor's editor-links (sources.tsv) is the root's link handler: a path cmd-clicked in a terminal opens in
  # the tab's editor; a file it can't show (a folder, a binary) passes on to Herdr's own opener. Set on the root, after the wrap above.
  if [[ -d "$APP/mods/editor-links" ]]; then
    jq '.link_handlers = (((.link_handlers // []) | map(select(. != "editor-links"))) + ["editor-links"])' "$APP/layouts/shepherdr-files.json" > "$APP/layouts/shepherdr-files.json.tmp" && mv "$APP/layouts/shepherdr-files.json.tmp" "$APP/layouts/shepherdr-files.json"
  fi
  jq --slurpfile mine "$HERE/keys.json" '."layout:shepherdr-files" = ((."layout:shepherdr" // {}) + ($mine[0]["layout:shepherdr"] // {}) + ($mine[0]["layout:shepherdr-files"] // {}))' \
    "$APP/keys.json" > "$APP/keys.json.tmp" && mv "$APP/keys.json.tmp" "$APP/keys.json"
  echo "layout shepherdr-files  (Shepherdr + file-editor in place of Files; ctrl+shift+l to switch)"
fi

# 4c-4f2. The patches to Shepherdr's and the borrowed mods (Devin in chat, auto-tabs, reopen, tmux-prefix, assistant, herdr-chat
#         patches with an apply.sh, agent-sidebar, new-menu): one list, integrations/apply-all.sh, which check.sh also replays.
source "$HERE/integrations/apply-all.sh"

# 4g. Agents open in chat view: a small anchored addition to pane-chat (once per terminal). Re-applied on every install;
#     `shepherdr update` undoes it until then.
# DISABLED: the loop made tabs flap (it focused chats that were already open). Re-enable after fixing patch-auto-chat.py.
# if [[ -f "$APP/mods/pane-chat/main.js" ]]; then
#   backup mods/pane-chat
#   python3 -I "$HERE/integrations/auto-chat/patch-auto-chat.py" "$APP"
# fi

# 5. Agent integrations.
"$HERE/integrations/devin/install.sh"

# 6. Conversation as cards: chat mod config key + Claude Stop hook (no-op outside a cards chat).
env BACKUP="$BACKUP" "$HERE/integrations/cards/install.sh"

echo "Installed into $APP. Previous files: $BACKUP"
echo "Check: herdr-app status · shepherdr doctor · then ctrl+shift+l picks the Shepherdr layout"
