#!/usr/bin/env python3
"""Out of review rounds, the Assistant hears of it: a stopgap in Shepherdr's task news (mods/tasks/bin/herdr_task/news.py).

Shepherdr queues a "needs you" line when a task turns Needs you, and drops it unsent as soon as the task's status
moves on (holds()). So when the Assistant can't take the line in that moment (a person writing to it, or no
Assistant listed for the space), a task that is out of review rounds goes unannounced if the Assistant then adds a
round (review-more) within minutes: HD-24, 2026-12-11. This patch keeps such a line (review_out at the time) queued
until it is sent (or NEWS_KEEP_MS passes); a line for another task's newer word still replaces it, as before.
Upstream issue draft: .scratch/herdr-backlog/issues/35-out-of-rounds-no-assistant-news.md (in the main checkout).
Re-applied by install.sh; idempotent; exact anchors, and it changes nothing if one is gone (fix it after a Shepherdr update).
Usage: patch-news.py <app home>"""
import sys, pathlib

home = pathlib.Path(sys.argv[1])
news = home / "mods/tasks/bin/herdr_task/news.py"
src = news.read_text()
MARK = '"rounds": ev == "needs-you"'
if MARK in src:
    print("out-of-rounds-news: already patched")
    sys.exit(0)

A = '"stall": stall[0] if ev == "stalled" else None, "text": text, "at": now()})'
B = '        return bool(c) and (c["stall"] == x["stall"] if x["event"] == "stalled" else c["status"] == x["status"])'
for a in (A, B):
    if src.count(a) != 1:
        sys.exit("patch-news.py: anchor %r not found once in %s; nothing changed (update the patch)" % (a[:60], news))

src = src.replace(A, '"stall": stall[0] if ev == "stalled" else None, "text": text, "at": now(),\n'
                     '                                   ' + MARK + ' and v.get("needs") == "reply" and bool(t.get("review_out"))})')
src = src.replace(B, '        if x.get("rounds"):\n'
                     '            return c is not None  # out of rounds: kept until sent, whatever the status says now; a removed task\'s goes unsaid\n' + B)
news.write_text(src)
print("out-of-rounds-news: a needs-you line for out of review rounds waits until the Assistant gets it")
