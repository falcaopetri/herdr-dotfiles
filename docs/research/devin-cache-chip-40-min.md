# Research: why the Devin cache chip shows 40 min

Ticket: `.scratch/herdr-backlog/issues/13-chat-cache-warm-cold.md` (request 2026-12-01 15:41). Nothing was changed in the fork or in the pin; the fix is a proposal.

## Answer in short

1. The 5 min is the constant in the fork's `herdr-app/mods/chat/cache.js` (`CACHE_TTL_MS.devin = 5 min`, `mine` branch). The number that is too large is **not** the TTL: it is the start of the countdown.
2. `cacheLeft` counts from `it.ts + it.durationMs`, where `ts` is the start of the last assistant text item and `durationMs` is the *sum* of the time of the tool-only messages before it. Devin's mapper ends a tool-only message only when its tools have finished, so a long tool call (a subagent, a slow `exec`) is added to the countdown.
3. Replay with the fork's real `Timeline` (see below): a 30 min tool call gives a chip of **35 min**; a 5 min call gives 10 min; a 0.05 min call gives 5.1 min. The user's 40 min is the same mechanism with a ~35 min tool call (not checked against their session).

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

Not in the path: `integrations/devin/devin-chat.py` (Shepherdr's chat) writes no `durationMs`, so the chip cannot come from it.

## Not proven

- A live Devin run: the event order is taken from `map.ts`, not observed. A check: open a Devin chat with a subagent call and read the chip against the clock.
- The user's session: their 40 min was not matched to a session id.

## Proposal (not done)

- Count from the end of the message, not from `ts + durationMs`: record the time of `assistant_end` (or the message's own duration, without the carry) for the cache. The `carry` is right for "Worked for …", wrong for the cache.
- Keep the 5 min constant; add a test in `tests/host/cache.test.ts` with a tool-only message that ends 30 min after it starts.
- Where: `feat/cache-chip` (fork branch, Claude only today) and `mine`; `docs/ux.md` row for the cache chip stays `fork` until then.
