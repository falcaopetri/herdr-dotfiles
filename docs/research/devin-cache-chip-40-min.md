# Research: why the Devin cache chip shows 40 min

Ticket: `.scratch/herdr-backlog/issues/13-chat-cache-warm-cold.md` (request 2026-12-01 15:41). Nothing was changed in the fork or in the pin; the fix is a proposal.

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
