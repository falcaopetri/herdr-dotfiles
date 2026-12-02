# Research: why the Devin cache chip shows 40 min

Ticket: `.scratch/herdr-backlog/issues/13-chat-cache-warm-cold.md` (request 2026-12-01 15:41). Nothing was changed in the fork or in the pin; the fix is a proposal.

Update 2026-12-02: the fix is built on fork branches, not yet in `mine` or the pin; see "The fix (HD-7)" at the end. The sections between are the research as it was written.

## Answer in short

1. The 5 min is the constant in the fork's `herdr-app/mods/chat/cache.js` (`CACHE_TTL_MS.devin = 5 min`, `mine` branch). The number that is too large is **not** the TTL: it is the start of the countdown.
2. `cacheLeft` counts from `it.ts + it.durationMs`, where `ts` is the start of the last assistant text item and `durationMs` is the *sum* of the time of the tool-only messages before it. Devin's mapper ends a tool-only message only when its tools have finished, so a long tool call (a subagent, a slow `exec`) is added to the countdown.
3. Replay with the fork's real `Timeline` (see below): a 30 min tool call gives a chip of **35 min**; a 5 min call gives 10 min; a 0.05 min call gives 5.1 min. The user's 40 min is the same mechanism with a ~35 min tool call (not checked against their session).
4. **The fix already exists** on `origin/feat/cache-chip` at `336a343` (author Adam, 2026-12-01): `cacheLeft(items, ttlMs)` returns `it.ts + ttlMs - now` and ignores `durationMs`; the TTL comes from `capabilities.promptCacheTtlMs`. The same replay gives **4.9 min** for all three tool durations. Devin's 5 min is not in that branch yet (only Claude's adapter would set it).

## Evidence

Code, fork `mine` (`~/src/herdr-chat-work`, commit `e171fe6`):

- `herdr-app/mods/chat/cache.js`: `CACHE_TTL_MS = { claude: 5 min, devin: 5 min }`; `cacheLeft` returns `it.ts + (it.durationMs ?? 0) + ttl - now`.
- `host/timeline.ts`, `assistant_end` handling: `own = m.durationMs ?? now - ctx.startedAt`; a message with no text item stores `carry = { durationMs: own }`; the next message with text adds the carry: `target.durationMs = own + carry`.
- `host/providers/devin/map.ts`: `chunk()` calls `endMessage(out, "stop")` when a text chunk arrives after all tools ended (`toolsSinceText && allToolsEnded()`), so the tool-only message's `assistant_end` comes **after** the tool finished. `startMessage` then emits the next `assistant_start` at that same moment.

Replay (`/private/tmp/claude-501/-Users-falcaopetri--local-share-shepherdr-worktrees-herdr-dotfiles-task-5-models-picker-devin-cache-time-review-li/d3899e88-b9e9-4639-a332-0d8285d12dd1/scratchpad/repro-cache2.ts`, imports `host/timeline.ts` and `cache.js` from the fork; run with `node`):

```
tool 0.05 min -> last assistant ts+durationMs-end overshoot 0.1 min; chip shows 5.1 min (expected 5.0)
tool 5 min -> last assistant ts+durationMs-end overshoot 5.0 min; chip shows 10.0 min (expected 5.0)
tool 30 min -> last assistant ts+durationMs-end overshoot 30.0 min; chip shows 35.0 min (expected 5.0)
```

Why it does not show for Claude (not checked live): the Claude mapper ends each message when it stops, so no tool-only message carries a long duration.

Not in the path: `integrations/devin/chat/devin-chat.py` (Shepherdr's chat) writes no `durationMs`, so the chip cannot come from it.

Replay against `origin/feat/cache-chip` `336a343` (its `cache.js` with `cacheLeft(items, ttlMs, now)`, so the script passes the TTL number; the replay script is not kept in the repo, it imports the fork's files by absolute path):

```
tool 0.05 min -> chip shows 4.9 min (expected 5.0)
tool 5 min -> chip shows 4.9 min (expected 5.0)
tool 30 min -> chip shows 4.9 min (expected 5.0)
```

Not covered by the replay: a message with text or thinking before its tool call (in `ts + durationMs` the duration of such a message is counted from its start, so it overshoots by the thinking time).

## Not proven

- A live Devin run: the event order is taken from `map.ts`, not observed. A check: open a Devin chat with a subagent call and read the chip against the clock.
- The user's session: their 40 min was not matched to a session id.

## Proposal (not done)

- Take `336a343` (`origin/feat/cache-chip`) as the base for the Devin chip. It is not in `mine`; `mine` still has the older `112927f` and the Devin commit `05a89d6`, which sets `CACHE_TTL_MS.devin`. On the new base, Devin's 5 min becomes `capabilities.promptCacheTtlMs` in the Devin adapter, and `05a89d6` is redone that way.
- Before moving the pin: check the chip with a live Devin chat that has a subagent call. Also a run where thinking comes before the text (the replay did not cover it).
- `docs/ux.md` row for the cache chip stays `fork` until the branch is merged into `mine`.

## The fix (HD-7, 2026-12-02)

`336a343` alone was not enough: it counts from the reply's text block, so thinking before the text still showed as cache warm. A third commit counts from the thinking right before the reply.

Replay of the fork's real `DevinMapper` + `Timeline` + `cache.js`, chip read right after the run ends:

| Case | `mine` `69fb267` | `336a343` on `mine` (`891e31e`) | `feat/devin-cache-ttl` `cb3cf60` | right |
|---|---|---|---|---|
| 30 min tool, then the reply | 35:00 | 5:00 | 5:00 | 5:00 |
| 2 min thinking, then the reply | 7:00 | 5:00 | 3:00 | 3:00 |
| 30 min tool, 2 min thinking, reply | 37:00 | 5:00 | 3:00 | 3:00 |

(`891e31e` has no Devin lifetime yet; it was passed by hand for that column. `tests/host/devin-cache.test.ts` in the fork keeps these cases.)

### What `mine` should receive

`git merge --ff-only feat/devin-cache-ttl` on `mine` (`69fb267`), three commits:

- `891e31e`: cherry-pick of `336a343` (conflicts resolved: `cache.js` as in `336a343`; one row added to `mine`'s older table in `docs/dev/providers.md`). Does not pass the typecheck or the tests on its own: take all three.
- `6641db6`: `fix(chat): the cache countdown starts at the thinking before the reply, not at its text`.
- `cb3cf60`: `mine: Devin's prompt cache is 5 minutes, as its adapter's capability`; redoes `05a89d6`.

Then `bin/fork-check`, `git push origin mine` (fast-forward) and `cb3cf60` in `herdr-chat.pin`.

`feat/cache-chip` (draft PR ChmaraX/herdr-chat#81) should get `4b95702` (branch `feat/cache-chip-thinking`: `6641db6` on top of `336a343`, a fast-forward). Without it the next rebuild of `mine` loses the thinking fix.

At that rebuild: drop `05a89d6`, cherry-pick `cb3cf60` instead. `feat/devin-cache-ttl` is only a staging branch on top of `mine`: do not merge it as a topic, delete it and its worktree once `mine` has it.

### Not covered (seen in the replay, not fixed)

- A resumed Devin session: `session/load` replays updates with no times, so old replies are stamped at load and the chip reads 5:00 warm. Same on `mine` today.
- A run cancelled during a tool, in a message with no text: an empty "aborted" item is stamped at the cancel, so the chip reads 5:00 although the last request began before the tool (35:00 for a 30 min tool on `mine` today).
- Devin states no cache lifetime: 5 min is assumed.
- No live Devin run and no look at the chip in the window.

