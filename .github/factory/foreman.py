#!/usr/bin/env python3
"""foreman.py: finds stalled pieces, and holds the foreman to its bounds. It runs from factory-kit, never in the repository itself.

  foreman.py note OWNER/REPO FEATURE PIECE STEP [TEXT]    a worker says what it is doing: started, testing, judging, ...
  foreman.py look OWNER/REPO FEATURE                      what is stalled, and the one next step for each
  foreman.py act  OWNER/REPO FEATURE PIECE ACTION [WHY]   may the foreman do this now? If so, it is written down first, then allowed
  foreman.py during OWNER/REPO FEATURE PIECE COMMAND      a worker runs a long command, and notes "testing" every ten minutes until it ends
  foreman.py watch OWNER/REPO                             looks at every feature with an open log, and wakes the foreman if something is stalled

The bounds are .github/factory/bounds.json on the main branch. The log is an issue labelled "factory-log"; it is also the store for the counts.
`watch` runs without a model, every few minutes. It wakes the foreman through FOREMAN_URL and FOREMAN_TOKEN, and acts on nothing itself.
Exit 0: nothing stalled, noted, allowed, or the foreman is awake. `during` ends as its command does. 1: something is stalled, or not allowed. 2: could not tell; never read that as a yes.
"""
import datetime, json, os, re, subprocess, sys, urllib.request
import factory_gate as g

BOUNDS, LABEL = ".github/factory/bounds.json", "factory-log"
ACTIONS = ("start", "nudge", "replace")     # all the foreman can ever be allowed; "ask" needs no permission
BEAT = 600                                  # seconds between two signs of life of a long command
ROBOT = "github-actions[bot]"               # may write "woke", and nothing else that counts
FIRE = re.compile(r"https://api\.anthropic\.com/v1/claude_code/routines/trig_\w+/fire")   # the token goes nowhere else
ENTRY = re.compile(r"Factory log: ([\w-]+)\nPiece: ([\w.-]+)(?:\n|$)")


def minutes(stamp):
    return datetime.datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp() / 60


def now():
    return datetime.datetime.now(datetime.timezone.utc).timestamp() / 60


def read_bounds(hub, main):
    """Without a file the foreman may only ask. A file with a mistake allows nothing either: it is an error."""
    if BOUNDS not in {f["path"] for f in hub.get(f"git/trees/{main}?recursive=1")["tree"]}:
        return {"version": 0, "quiet_minutes": 50, "foreman": {}}
    try:
        b = json.loads(hub.text(BOUNDS, main))
        whole = lambda n, low, high: type(n) is int and low <= n <= high
        if (whole(b["version"], 1, 10**6) and whole(b["quiet_minutes"], 20, 1440) and set(b["foreman"]) <= set(ACTIONS)
                and all(set(r) <= {"per_piece", "what"} and whole(r["per_piece"], 0, 5) for r in b["foreman"].values())):
            return b
    except (ValueError, KeyError, TypeError, AttributeError):
        pass
    raise g.Unknown(f"{BOUNDS} doesn't have the form of bounds")


class Log:
    def __init__(self, hub, feature):
        self.hub, self.title = hub, f"Factory log: {feature}"
        # only somebody with write access can set a label
        self.issues = sorted(i["number"] for i in hub.all(f"issues?state=all&labels={LABEL}") if i["title"] == self.title)
        writers, self.entries, self.woke = {ROBOT: False}, [], {}     # GitHub isn't asked about the robot: it is no user
        for n in self.issues:
            for c in hub.all(f"issues/{n}/comments"):
                found, who = ENTRY.match(c["body"].replace("\r", "")), (c["user"] or {}).get("login")
                if found and who and writers.setdefault(who, None) is None:
                    writers[who] = hub.can_write(who)
                if found and found[1] == "woke":            # neither a sign of life nor an action
                    if who and (writers[who] or who == ROBOT):
                        self.woke[found[2]] = max(minutes(c["created_at"]), self.woke.get(found[2], 0))
                elif found and who and writers[who]:
                    self.entries.append({"step": found[1], "piece": found[2], "at": minutes(c["created_at"])})
        self.entries.sort(key=lambda e: e["at"])

    def add(self, piece, step, text=""):
        if not self.issues:
            self.issues = [self.hub.open_issue(self.title, "What the factory did, and when. Written by its threads and read by the foreman.")]
        self.hub.comment(self.issues[0], f"Factory log: {step}\nPiece: {piece}\n{text}".strip())

    def of(self, piece, acts):
        return [e for e in self.entries if e["piece"] == piece and (e["step"] in (*ACTIONS, "ask")) == acts]


class GitHub(g.GitHub):
    def open_issue(self, title, body):
        return json.loads(g.gh(f"repos/{self.repo}/issues", "-f", f"title={title}", "-f", f"body={body}", "-f", f"labels[]={LABEL}"))["number"]

    def comment(self, number, body):
        g.gh(f"repos/{self.repo}/issues/{number}/comments", "-f", f"body={body}")

    def close(self, number):
        g.gh(f"repos/{self.repo}/issues/{number}", "-X", "PATCH", "-f", "state=closed")


class Floor:
    """One feature as it stands now."""

    def __init__(self, hub, feature, main_name, time):
        self.hub, self.time = hub, time
        main = hub.get(f"commits/{main_name}")["sha"]
        self.bounds = read_bounds(hub, main)
        name, self.graph = g.find_graph(hub, feature, main)
        if not self.graph or g.graph_faults(self.graph):
            raise g.Unknown(f"{feature} has no single sound graph on {main_name}")
        self.planned = minutes(hub.get(f"commits?path={name}&sha={main}&per_page=1")[0]["commit"]["committer"]["date"])
        self.states = g.standing(hub, feature, self.graph, main_name)
        self.log = Log(hub, feature)

    def pull(self, id):
        number = re.search(r"#(\d+)", self.states[id][1])[1]
        return self.hub.get(f"pulls/{number}")

    def situation(self, id):
        """Who has to move (nobody, worker, user or None), since when, and why."""
        state, why = self.states[id]
        steps = self.log.of(id, acts=False)
        last = steps[-1]["at"] if steps else 0
        if state in ("merged", "waiting"):
            return None, 0, f"{state} {why}"
        if state == "unproven":
            return "user", 0, why
        if state == "ready":
            if steps:
                return "worker", last, f"no pull request yet; last step: {steps[-1]['step']}"
            needs = next(p for p in self.graph["pieces"] if p["id"] == id)["depends_on"]
            return "nobody", max([self.planned, *(minutes(self.pull(d)["merged_at"]) for d in needs)]), "ready, and nobody has started it"
        if "," in why:
            return "user", 0, f"has more than one open pull request: {why}"
        pull = self.pull(id)
        head = pull["head"]["sha"]
        pushed = max(minutes(pull["created_at"]), minutes(self.hub.get(f"commits/{head}")["commit"]["committer"]["date"]))
        pushed = min(pushed, self.time)                          # a commit can carry any date
        v = g.verdict(self.hub, pull["number"])
        if not v or v["commit"] != head:
            judged = [e for e in steps if e["step"] == "judging" and e["at"] >= pushed]
            return ("worker", last, f"{why}: the judge hasn't answered") if judged else ("nobody", pushed, f"{why}: nobody judges its last commit")
        spoken = [c for c in self.hub.all(f"issues/{pull['number']}/comments") if re.match(r"[\s*#`]*Factory verdict:", c["body"])
                  and c["user"] and self.hub.can_write(c["user"]["login"])]
        last = max(last, minutes(spoken[-1]["created_at"]))
        if v["word"] == "unsure" or sum("refuse" in c["body"].split("\n")[0] for c in spoken) >= 3:
            return "user", last, f"{why}: the verdict is {v['word']}, and the user decides"
        return "worker", last, f"{why}: " + ("refused, and not repaired yet" if v["word"] == "refuse" else "passed, and not merged yet")

    def refusal(self, id, action, since):
        """Why the bounds don't allow this now, or None."""
        rule, done = self.bounds["foreman"].get(action), self.log.of(id, acts=True)
        if action != "ask" and (not rule or not rule["per_piece"]):
            return f"the bounds (version {self.bounds['version']}) don't allow {action}"
        if action != "ask" and sum(e["step"] == action for e in done) >= rule["per_piece"]:
            return f"{action} is used up for {id}: {rule['per_piece']} allowed"
        if any(e["step"] == action and e["at"] >= since for e in done):
            return f"{action} was tried already, and nothing has moved since"
        return None

    def next_step(self, id):
        """(action or None, why). None: leave it alone."""
        who, since, why = self.situation(id)
        if not who:
            return None, why
        quiet = self.time - max([since, *(e["at"] for e in self.log.of(id, acts=True))])
        if who != "user" and quiet < self.bounds["quiet_minutes"]:
            return None, f"{why}; quiet for {quiet:.0f} minutes"
        for action in {"nobody": ("start",), "worker": ("nudge", "replace"), "user": ()}[who] + ("ask",):
            if not self.refusal(id, action, since):
                return action, why
        return None, f"{why}; the user has been asked"

    def act(self, id, action, why):
        if id not in self.states:
            return f"no: there is no piece {id}"
        step, reason = self.next_step(id)
        if step != action:
            return f"no: the next step for {id} is {step or 'to leave it alone'} ({reason})"
        self.log.add(id, action, f"By: foreman, bounds version {self.bounds['version']}\nWhy: {why or reason}")
        return None


    def finished(self):
        return all(s == "merged" for s, _ in self.states.values())


def wake():
    """Fires the foreman's scheduled task. It sends no text: what the foreman needs to know, it reads from GitHub."""
    url, token = os.environ.get("FOREMAN_URL", "").strip(), os.environ.get("FOREMAN_TOKEN", "").strip()
    if not FIRE.fullmatch(url) or not token:
        raise g.Unknown("something is stalled, and FOREMAN_URL and FOREMAN_TOKEN don't say whom to wake")
    ask = urllib.request.Request(url, b"{}", {"Authorization": f"Bearer {token}", "Content-Type": "application/json",
                                              "anthropic-version": "2023-06-01", "anthropic-beta": "experimental-cc-routine-2026-04-01"})
    urllib.request.urlopen(ask, timeout=60).close()


def watch(hub, main_name, time, call=wake):
    """One wake for everything that is stalled, and none again for the same piece until quiet_minutes have passed."""
    stalled, unclear = [], False
    for title in sorted({i["title"] for i in hub.all(f"issues?state=open&labels={LABEL}")}):
        feature = title.removeprefix("Factory log: ")
        try:
            floor = Floor(hub, feature, main_name, time)
        except g.Unknown as e:
            print(f"could not tell: {feature}: {e}")
            unclear = True
            continue
        if floor.finished():
            print(f"finished: {feature}; its log is closed")
            for n in floor.log.issues:
                hub.close(n)
            continue
        for id in floor.states:
            action, why = floor.next_step(id)
            told = action and time - floor.log.woke.get(id, 0) < floor.bounds["quiet_minutes"]
            print(f"{action or 'fine':8} {feature}/{id}: {why}{'; the foreman knows' if told else ''}")
            if action and not told:
                stalled.append((floor.log, id, f"{action}: {why}"))
    if stalled:
        call()                                      # first, so that a failed call is tried again next time
        for log, id, why in stalled:
            log.add(id, "woke", f"By: the check without a model\nWhy: {why}")
        print("the foreman is awake")
    return 2 if unclear else 0


def during(log, piece, command, beat=BEAT):
    def note():
        try:
            log.add(piece, "testing")
        except g.Unknown as e:                      # the command matters more than the note
            print(f"not noted: {e}", file=sys.stderr)
    note()
    running = subprocess.Popen(["bash", "-c", command])
    while True:
        try:
            return running.wait(beat)
        except subprocess.TimeoutExpired:
            note()


def main(args):
    needs = {"note": 5, "look": 3, "act": 5, "during": 5, "watch": 2}
    if not args or len(args) < needs.get(args[0], 99):
        print(__doc__)
        return 2
    hub = GitHub(args[1])
    if args[0] == "during":
        return during(Log(hub, args[2]), args[3], " ".join(args[4:]))
    if args[0] == "note":
        if args[4] in (*ACTIONS, "ask", "woke") or not ENTRY.match(f"Factory log: {args[4]}\nPiece: {args[3]}"):
            raise g.Unknown("a worker can't note this step")
        Log(hub, args[2]).add(args[3], args[4], " ".join(args[5:]))
        print("noted")
        return 0
    main_name = json.loads(g.gh(f"repos/{args[1]}"))["default_branch"]
    if args[0] == "watch":
        return watch(hub, main_name, now())
    floor = Floor(hub, args[2], main_name, now())
    if args[0] == "act":
        no = floor.act(args[3], args[4], " ".join(args[5:]))
        print(no or f"allowed: {args[4]} {args[3]}, once")
        return bool(no)
    if floor.finished():
        print("finished: every piece is merged with a pass")
        return 0
    steps = {id: floor.next_step(id) for id in floor.states}
    for id, (action, why) in steps.items():
        print(f"{action or 'fine':8} {id}: {why}")
    return any(action for action, _ in steps.values())


if __name__ == "__main__":
    try:
        sys.exit(int(main(sys.argv[1:])))
    except (g.Unknown, KeyError, IndexError, TypeError, ValueError, OSError) as e:
        print(f"could not tell: {type(e).__name__}: {e}", file=sys.stderr)
        sys.exit(2)
