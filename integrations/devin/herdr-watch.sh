#!/bin/sh
# Started by herdr-ask.sh when no card answers a Devin PermissionRequest: Devin then shows its own
# approval prompt in the terminal, and the request's hooks have already ended, so nothing marks the
# moment it is answered. While the prompt is on screen the worker waits on the person (blocked); once
# it is gone the approved tool runs and the worker is working again — a long shell, a reviewer wait
# or a subagent after an approval used to stay "blocked" until PostToolUse (ticket 31).
#
# Usage: herdr-watch.sh <nonce>. herdr-ask.sh writes <nonce> to .herdr-watch-<terminal> in the Devin
# config dir first; a newer PermissionRequest replaces it and this watcher exits, so only the latest
# request reports. It gives up quietly when the screen cannot be read (no Herdr, or the terminal is
# gone) or after HERDR_WATCH_MAX seconds (default 6 h).
nonce=$1
# no terminal id, no watcher: hc read would pick some other terminal and report its screen
term="${HC_TERMINAL_ID:-}"
[ -n "$term" ] || exit 0
hc="$(command -v hc || echo "$HOME/.local/bin/hc")"
[ -x "$hc" ] || exit 0
cfg="${DEVIN_CONFIG_HOME:-$HOME/.config/devin}"
mark="$cfg/.herdr-watch${term:+-$term}"
interval="${HERDR_WATCH_INTERVAL:-3}"
case "$interval" in ''|*[!0-9]*) interval=3 ;; esac
[ "$interval" -ge 1 ] || interval=3
grace="${HERDR_WATCH_GRACE:-10}"
max=$(( ${HERDR_WATCH_MAX:-21600} / interval + 1 ))
status="$(dirname "$0")/herdr-status.sh"
max_fails="${HERDR_WATCH_FAILS:-20}"
sent="" fails=0 seen=0 clean=0 elapsed=0 i=0
while [ "$i" -lt "$max" ]; do
  i=$((i + 1))
  # a newer PermissionRequest spawned its own watcher: this one stays out of the way
  [ "$(cat "$mark" 2>/dev/null)" = "$nonce" ] || exit 0
  text=$("$hc" read "$term" --lines 60 2>/dev/null)
  if [ -z "$text" ]; then
    fails=$((fails + 1))
    [ "$fails" -ge "$max_fails" ] && exit 0
  else
    fails=0
    elapsed=$((elapsed + interval))
    # Devin's approval card is a numbered option list with a "select · confirm" footer (seen live:
    # "1 Yes  (Approve once)", "2 Yes, allow `curl` commands", "4 No"). It must be at the live bottom:
    # an answered card collapses to one transcript line, but agent output can quote the labels, so a
    # stray line is not a card — it takes two numbered options, the footer, the access-request header,
    # or a whole "Yes, allow once"/"Approve once" phrase (older card style, home bin/stuck-tasks).
    bottom=$(printf '%s\n' "$text" | tail -30 | sed 's/^[^A-Za-z0-9]*//')
    opts=$(printf '%s\n' "$bottom" | grep -cE '^[0-9]+ (Yes|No)\b')
    if [ "$opts" -ge 2 ] \
      || printf '%s\n' "$bottom" | grep -qE 'select.*(confirm|cancel)|↑↓' \
      || printf '%s\n' "$bottom" | grep -qE '^Requesting (write|read) access' \
      || printf '%s\n' "$bottom" | grep -qE 'Yes, (allow once|always allow)|Approve once'; then
      seen=1; clean=0
      if [ "$sent" != blocked ]; then sh "$status" blocked </dev/null; sent=blocked; fi
    else
      clean=$((clean + 1))
      # prompt gone for two reads (~6 s), or no prompt ever showed (Devin auto-approved): the tool runs
      if { [ "$seen" = 1 ] && [ "$clean" -ge 2 ]; } || { [ "$seen" = 0 ] && [ "$elapsed" -ge "$grace" ]; }; then
        sh "$status" working </dev/null
        exit 0
      fi
    fi
  fi
  sleep "$interval"
done
exit 0
