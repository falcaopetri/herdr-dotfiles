# out-of-rounds-news: the Assistant hears of a task out of review rounds (stopgap, HD-25)

Shepherdr queues a "needs you" news line when a task turns Needs you, and drops it unsent once the task's status moves
on (`news_pass` → `holds()` in `mods/tasks/bin/herdr_task/news.py`). A task out of review rounds is Needs you until the
Assistant adds a round (review-more). If the Assistant can't take the line in that minute (a person writing to it, or no
Assistant listed for the space), the review-more comes first and the line is dropped without a word: HD-24, 2026-12-11.

- `patch-news.py` (applied by `apply.sh` through `integrations/apply-all.sh`, only when the tasks mod is installed): a
  needs-you line queued for a task with `review_out` stays queued until sent (or 6 h, `NEWS_KEEP_MS`), whatever its status
  says by then. A newer word on the same task still replaces it, as before. Re-applied by install.sh; exact anchors.
- `repro.py`: the clean reproduction, run against Shepherdr's real `news_pass` (fake store, hc and Assistant):
  `python3 -I integrations/out-of-rounds-news/repro.py <dir with herdr_task>`. Scenario A (Assistant takes it at once),
  B (Assistant busy with typing), C (no Assistant listed). Unpatched: B and C NOT DELIVERED; patched: all DELIVERED.

Not verified: a live run on the person's machine (install not run, by request); the 6 h tail; whether a line delivered
after the Assistant already added the round reads well. Upstream issue draft: `.scratch/herdr-backlog/issues/35-out-of-rounds-no-assistant-news.md`
(main checkout, gitignored).
