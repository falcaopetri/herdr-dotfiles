# herdr-dotfiles

How I use Herdr: the words for the things in the window and in the backlog.

## Language

**Session**:
One conversation with an agent, shown as a row in the sidebar. It may or may not have a tab open.
_Avoid_: chat (that is a view), agent (that is the program)

**Agent**:
The program running a session: Claude Code, Devin, Codex, Pi.
_Avoid_: bot, assistant (Shepherdr's Assistant is one specific session)

**Task**:
A unit of work started by Shepherdr, with its own session; listed in the Tasks panel, not in the left sidebar.
_Avoid_: ticket, session (when meaning the task itself)

**Tab**:
One screen in the tab bar, holding a session, a terminal or a viewer.

**Space**:
A group of tabs for one folder; a row group in the sidebar.
_Avoid_: workspace, project

**Chat view**:
The rendered conversation of a session (bubbles, cards), as opposed to its raw terminal.
_Avoid_: chat (alone)

**Parked**:
An agent whose tab is gone but whose process keeps running; it stays in the sidebar. This is what `cmd+w` does.
_Avoid_: closed, hidden

**Close**:
The deliberate end of a session from the sidebar: the process stops and the tab closes; a Devin session is archived too.
_Avoid_: kill, delete

**Archive**:
A Devin-only state that removes a session from Devin's list. Claude Code has none.

**Goal**:
One sentence, set when a session starts (by me in the launcher, or by Plate, e.g. "Revisar PR #X"), that says what the session is for. It is the session's title on the tab and in the sidebar, cut to about 40 characters. It is not a prompt: nothing is sent to the agent unless Plate also passes a prompt.
_Avoid_: name, title (the title is what is shown; the goal is where it comes from)

**Launcher**:
The `cmd+n` window that starts a session: pick a folder, then a program.
_Avoid_: new menu (that is the + of the tab bar, a different menu)

**Request**:
A line in `requests.md` made with the submit dialog; the inbox for the backlog.
_Avoid_: issue

**Ticket**:
A file under `.scratch/` with a `Status:` line and an agent brief; the thing a task is dispatched from.
_Avoid_: issue, request (once it has a brief)
