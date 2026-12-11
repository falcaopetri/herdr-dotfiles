# Clean repro: Shepherdr's real news_pass on a task that goes Needs you because it is out of review rounds.
import sys, json, os, tempfile
sys.dont_write_bytecode = True
BIN = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/src/shepherdr/mods/tasks/bin")
sys.path.insert(0, BIN)
import herdr_task.news as news
import herdr_task.agents as agents

tmp = tempfile.mkdtemp()
news.NEWS = os.path.join(tmp, "news.json")
news.HELD = os.path.join(tmp, "held.json")
clock = [1_000_000_000]
news.now = lambda: clock[0]
agents.now = lambda: clock[0]
import herdr_task.base as base
base.now = lambda: clock[0]

FOLDER = os.path.join(tmp, "shop")
os.makedirs(FOLDER)
T = {"id": 7, "title": "YS-2 sync", "state": "running", "space": "sp1", "started": clock[0] - 3_600_000,
     "worktree": None, "agents": [{"address": "t1", "at": clock[0] - 3_600_000}], "review_out": None}
sent = []

class FakeStore:
    def __init__(self, *a, **k):
        self.write = True; self.dirty = False; self.slug = "shop"; self.loc = {"folder": FOLDER}
        self.data = {"tasks": [T], "folder": FOLDER}; self.prefix = "YS"
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def key(self, t): return "shop#7"
    def ref(self, t): return "YS-7"

news.store_files = lambda folder=None: ["/x"]
news.read_list = lambda p: {"folder": FOLDER, "tasks": [T]}
news.Store = FakeStore
news.locate = lambda f: f
COORD=[True]
news.coordinator_in = lambda space: "t1vc" if COORD[0] else None
news.news_send = lambda to, text, check=True: (False if (check and TYPING[0]) else (sent.append((to, text)) or True))
news.typing = lambda a, k=None, there=None: False
news.hc_json = lambda *a: {"labels": {"herdr.read": None}}
news.log_news = lambda e: None
import herdr_task.home as home; home.log_news = lambda e: None
news.live_agents = lambda key: [{"address": "t1"}]
news.detail = lambda k: {"address": "t1", "state": "live", "status": {"state": LIVE_STATE[0]}, "status_ms": clock[0] - 600_000,
                         "labels": {"herdr.task": "shop#7"}, "foreground": {"name": "claude"}}
news.agent_running = lambda k: True
news.base_now = None
LIVE_STATE = ["working"]
# no progress, no agent log, no PR
agents.agent_log = lambda *a, **k: None
news.agent_log = lambda *a, **k: None
news.trust_asked = lambda live: None
import herdr_task.output as output
output.waiting_for = lambda s, t: []
output.waiting_ext = lambda t: []
output.subagents = lambda key: []


TYPING = [False]
news.typing = lambda a, k=None, there=None: TYPING[0]
def tick(label, dt=10_000):
    clock[0] += dt
    rep = {}
    news.news_pass(rep)
    print(f"  {label}: sent_to_t1vc={len(sent)} outbox={len(news.json.load(open(news.NEWS))['outbox'])}")
    return rep

def run(name, typing_for_ticks, coord=True):
    global sent
    sent = []
    T.update(state="running", review_out=None, progress=None)
    clock[0] += 3_600_000
    if os.path.exists(news.NEWS): os.remove(news.NEWS)
    print(name)
    LIVE_STATE[0] = "working"; tick("worker working", 0); tick("worker working (look 2)")
    # out of rounds: ready refused, the worker ends its turn
    T["review_out"] = clock[0]; T["progress"] = {"text": "Stopped: last commit unreviewed", "set": clock[0], "at": clock[0]}
    LIVE_STATE[0] = "idle"
    TYPING[0] = typing_for_ticks; COORD[0] = coord
    for i in range(3): tick(f"needs, typing={typing_for_ticks} ({i+1})", 60_000)
    TYPING[0] = False; COORD[0] = True
    # the Assistant adds a round (review-more): the task is working again
    T["review_out"] = None; T["review_rounds_added"] = 1; LIVE_STATE[0] = "working"
    tick("review-more: working again")
    for i in range(2): tick("after", 60_000)
    print("  RESULT:", "DELIVERED" if sent else "NOT DELIVERED", [t[:90] for _, t in sent])

run("A: Assistant takes it at once", False)
run("B: Assistant busy with the person's words while it's out of rounds", True)
run("C: no Assistant listed for the space while it's out of rounds", False, coord=False)
