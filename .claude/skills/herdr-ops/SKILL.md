---
name: herdr-ops
description: Pause, hold, resume or inspect everything running in Herdr (herdr-core terminals, Shepherdr task agents, Autopilot, keepwarm). Use whenever the user says "garanta que não tem nada rodando", "pausa tudo", "deixa as sessions on hold", "para os agentes", "o que está rodando no herdr", "pode retomar", the machine is overloaded after a restart resumed the agents, or before a reboot or update that needs a quiet machine, even if they only say "herdr-core".
---

# Operating running sessions in Herdr

Speak Portuguese with the user. The CLIs are `hc` (herdr-core, manual: `hc --skill`) and `herdr-task` (tasks, Autopilot). In the user's shell, `herdr` is an alias that opens Claude, not a CLI.

## Look

```sh
hc ls --json | jq -r '.terminals[] | [.address, .name, .agent, .status, .parent] | @tsv'
hc machine ls
herdr-task list --all
herdr-task autopilot list --json | jq -r '.spaces[] | [.space, .name, .on, .folder] | @tsv'
```

- Filter the output. `autopilot list --json` repeats the whole heartbeat text for each space, and unfiltered `hc get --json` carries each agent's long argv: both run to tens of KB.
- An empty `status` or agent `zsh` doesn't prove idle: a recovered Claude session shows that way. Read the screen (`hc read <t> --lines 0 | grep -v '^\s*$' | tail -12`) and look for `esc to interrupt` or `N shell`.
- Background shells and orphans: `ps -axo pid,ppid,etime,command`, children of each agent's pid. Never `ps eww` (it dumps environment tokens).
- Several spaces can share a name: act on the space id.

## Hold

"On hold" keeps terminals and tasks: stop turns and whatever would start new ones. Don't `hc kill`, `hc rm`, or mark tasks done unless asked.

1. Autopilot off for each space that is on: `herdr-task autopilot off --space <id>`. Write down the ids to give back to the user.
2. `hc interrupt <t>` on each working agent. Outcome `unknown` means read the screen.
3. `/keepwarm off` on every Claude session, idle ones included (its pings are scheduled turns): `hc send <t> "/keepwarm off"`.
4. Background loops (a shell waiting for load, a build) wake the agent when they end. Killing the process makes the agent notice and relaunch it. Ask the agent instead: `hc send --wait <t> "Pedido do usuário: fique em espera. Pare seus comandos em background, não inicie nada e só retome quando ele mandar."` A `timeout` from `--wait` isn't failure: read the screen.
5. List again: child terminals (reviewers) can show up or still be working after the parent stops. Repeat 2 to 4 for them.

## Verify and report

Re-run **Look** plus `uptime`. Report per task: its state, and what you did. Warn that:

- the input box may show a suggestion such as "pode continuar": sending it resumes work;
- `herdr-task list` can keep saying `Working` for a held agent;
- without keepwarm, the next message in a big session likely rewrites its prompt cache (costs money);
- agents interrupted mid-test may have left test terminals or files: relay what their screens say, as their report.

## Resume

Only what the user names. Autopilot: `herdr-task autopilot on --space <id>` (this also starts the `herdr-automations` scheduler if needed, and a wake can start new tasks). Sessions: `hc send <t> "pode retomar"`; `/keepwarm` re-arms the cache if wanted.
