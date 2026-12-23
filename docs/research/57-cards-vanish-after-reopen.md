# Ticket 57: cards vanish after a session is archived and reopened

Run on the personal Mac, devin 3000.1.27, herdr-chat at the pin (e5ad03d).

## Claude chats: does not reproduce

A real `herdr-chat-host` with a real Claude agent posted a card, the host was stopped (what archive does) and started again on the same session. Before and after: one `mcp__cards__post_card` item, `done`, output `card C1 posted`; the cards file was byte-identical. Replaying three real cards chats from disk gave every card back (1, 3 and 8 of them).

Cards are **not** read from `<state dir>/cards/<chat>.jsonl`: the chat draws them from the agent's own tool calls, so a reopened chat depends on what the history replay gives back.

One thing that looks like the bug but is by design: a reopened chat loads only the newest 200 items (`MAX_SNAPSHOT_ITEMS`), so older cards appear only after scrolling up. In one real chat of 497 items, 7 of its 8 cards were above that line.

## Devin chats: likely cause (hypothesis, the symptom itself is not reproduced)

What is shown: replayed `execute` and `read` calls lose their tool name. What is not: how Devin names a `post_card` call live, or what it replays for one. No Devin card was seen here, live or after a reopen. If Devin names it live through its `mcp_call_tool` wrapper instead of `mcp__cards__post_card`, cards would not draw live either, and losing the name would not explain "they vanish after reopening".

`session/load` replays a stored tool call without `_meta["cognition.ai/inferenceToolName"]`, the only place the real tool name is. `host/providers/devin/map.ts` then names the call by its ACP `kind`, `isCardTool` (hcards.js) says no, and the card becomes a generic tool row folded into a work group.

Repro without a model call (any finished session; `sqlite3 -readonly ~/.local/share/devin/cli/sessions.db "select id, working_directory from sessions"`):

```js
// node replay.mjs <session id> <any folder>
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
const [sessionId, cwd] = process.argv.slice(2);
const p = spawn("devin", ["acp"], { cwd, stdio: ["pipe", "pipe", "ignore"] });
const send = (id, method, params) => p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
createInterface({ input: p.stdout }).on("line", (line) => {
  const m = JSON.parse(line), u = m.params?.update;
  if (/^tool_call/.test(u?.sessionUpdate)) console.log(u.sessionUpdate, JSON.stringify({ title: u.title, kind: u.kind, status: u.status, rawInput: u.rawInput && Object.keys(u.rawInput), _meta: u._meta }));
  if (m.id === 1) send(2, "session/load", { sessionId, cwd, mcpServers: [] });
  if (m.id === 2) setTimeout(() => { p.kill(); process.exit(0); }, 1500);
});
send(1, "initialize", { protocolVersion: 1, clientCapabilities: {} });
```

Real output for a session that ran a command and read a file (no `inferenceToolName` anywhere):

```
tool_call {"title":"Ran command","kind":"execute","rawInput":["command"]}
tool_call_update {"status":"completed","_meta":{"cognition.ai/cwd":"…"}}
tool_call {"title":"Read file","kind":"read"}
tool_call_update {"status":"completed"}
```

The stored calls in `sessions.db` (`tool_call_state.tool_call_json`) lack it too: 0 of 342.

## Fix

herdr-chat fork, branch `task/hd-54-cards-after-reopen`: a tool call is also a card when its result is `card C<n> posted` and its input holds a card (directly, or under `arguments`). Test: `tests/host/hcards.test.ts`.

## Not verified

The weekly Devin quota was used up, so no Devin session with a `post_card` call exists on this machine. What Devin stores for an MCP call (its `rawInput` and result text) is assumed. If `rawInput` is missing there, the fix does nothing. Which agent the reported chat used is also unknown: if it was Claude, the only explanation found is the 200-item limit. To check on a machine with a Devin chat that posted a card (also note whether the card drew before archiving):

```
sqlite3 -readonly ~/.local/share/devin/cli/sessions.db "select tool_call_json, tool_call_update_json from tool_call_state where tool_call_update_json like '%card C%posted%' limit 1"
```

## Also seen (not this bug)

A tool call's input is cut at 4 KB (`LIMITS.args`), which leaves invalid JSON: by reading the code, a card with a body that long is drawn as a plain tool call, live and after a reopen, for Claude too. Not run.
