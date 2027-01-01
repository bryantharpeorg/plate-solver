#!/usr/bin/env python3
"""foreman.py: finds stalled pieces, and holds the foreman to its bounds. Threads run it from the plugin; a repository has a copy for `watch` only.

  foreman.py note OWNER/REPO FEATURE PIECE STEP [TEXT]    a worker says what it is doing: started, testing, judging, ...
                                                          `blocked` stops a piece until the user has answered, and `resumed` says that they have. So does a new judge.
                                                          `resumed` for the piece `all` lets a feature go on that reached its limit of refusals
  foreman.py ready OWNER/REPO FEATURE                     where does each piece stand, and which may start?
  foreman.py look OWNER/REPO FEATURE                      what is stalled, and the one next step for each
  foreman.py act  OWNER/REPO FEATURE PIECE ACTION [WHY]   may the foreman do this now? If so, it is written down first, then allowed
  foreman.py during OWNER/REPO FEATURE PIECE COMMAND      a worker runs a long command, and notes "testing" every ten minutes until it ends
  foreman.py watch OWNER/REPO                             looks at every feature with an open log, and wakes the foreman if something is stalled

The bounds are .github/factory/bounds.json on the main branch. The log is an issue labelled "factory-log"; it is also the store for the counts.
`watch` runs without a model, every few minutes. It wakes the foreman through FOREMAN_URL and FOREMAN_TOKEN, and acts on nothing itself.
Exit 0: nothing stalled, something may start, noted, allowed, or the foreman is awake. `during` ends as its command does. 1: something is stalled, not allowed, or nothing may start. 2: could not tell; never read that as a yes.
"""
import datetime, json, os, re, subprocess, sys, urllib.request
import factory_gate as g

BOUNDS, LABEL = ".github/factory/bounds.json", "factory-log"
ACTIONS = ("start", "nudge", "replace")     # all the foreman can ever be allowed; "ask" needs no permission
DEFAULTS = {"no_progress_minutes": 180, "refusals": {"per_piece": 3, "per_feature": 6}, "tell": ""}      # for a file that doesn't name them
QUEUE, PATIENCE = 90, 60                    # minutes: in the merge queue before that is a stall, and from a nudge without progress to the user
BEAT = 600                                  # seconds between two signs of life of a long command
ROBOT = "github-actions[bot]"               # may write "woke", and nothing else that counts
FIRE = re.compile(r"https://api\.anthropic\.com/v1/claude_code/routines/trig_\w+/fire")   # the token goes nowhere else
BRANCH = re.compile(r"^Branch: `?([\w.-]+(?:/[\w.-]+)*)`?\s*$", re.M)
ENTRY = re.compile(r"Factory log: ([\w-]+)\nPiece: ([\w.-]+)(?:\n|$)")


def minutes(stamp):
    return datetime.datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp() / 60


def now():
    return datetime.datetime.now(datetime.timezone.utc).timestamp() / 60


def read_bounds(hub, main):
    """Without a file the foreman may only ask. A file with a mistake allows nothing either: it is an error."""
    if BOUNDS not in {f["path"] for f in hub.get(f"git/trees/{main}?recursive=1")["tree"]}:
        return DEFAULTS | {"version": 0, "quiet_minutes": 50, "foreman": {}}
    try:
        b = DEFAULTS | json.loads(hub.text(BOUNDS, main))
        b["refusals"] = DEFAULTS["refusals"] | b["refusals"]
        whole = lambda n, low, high: type(n) is int and low <= n <= high
        if (whole(b["version"], 1, 10**6) and whole(b["quiet_minutes"], 20, 1440) and set(b["foreman"]) <= set(ACTIONS)
                and all(set(r) <= {"per_piece", "what"} and whole(r["per_piece"], 0, 5) for r in b["foreman"].values())
                and whole(b["no_progress_minutes"], 60, 1440) and set(b["refusals"]) == set(DEFAULTS["refusals"])
                and all(whole(n, 1, 100) for n in b["refusals"].values()) and re.fullmatch(r"[A-Za-z0-9-]{0,39}", b["tell"])):
            return b
    except (ValueError, KeyError, TypeError, AttributeError):
        pass
    raise g.Unknown(f"{BOUNDS} doesn't have the form of bounds")


class Log:
    def __init__(self, hub, feature):
        self.hub, self.title = hub, f"Factory log: {feature}"
        # only somebody with write access can set a label
        self.issues = sorted(i["number"] for i in hub.all(f"issues?state=all&labels={LABEL}") if i["title"] == self.title)
        writers, self.entries, self.woke, self.told = {ROBOT: False}, [], {}, {}     # GitHub isn't asked about the robot: it is no user
        for n in self.issues:
            for c in hub.all(f"issues/{n}/comments"):
                found, who = ENTRY.match(c["body"].replace("\r", "")), (c["user"] or {}).get("login")
                if found and who and writers.setdefault(who, None) is None:
                    writers[who] = hub.can_write(who)
                if found and found[1] == "woke":            # neither a sign of life nor an action
                    if who and (writers[who] or who == ROBOT):
                        for when in [self.woke] + [self.told] * ("\nWhy: ask:" in c["body"]):
                            when[found[2]] = max(minutes(c["created_at"]), when.get(found[2], 0))
                elif found and who and writers[who]:
                    self.entries.append({"step": found[1], "piece": found[2], "at": minutes(c["created_at"]), "text": found.string[found.end():].split("\n")[0],
                                         "branch": (BRANCH.search(c["body"]) or [None, None])[1]})
        self.entries.sort(key=lambda e: e["at"])

    def add(self, piece, step, text=""):
        if not self.issues:
            self.issues = [self.hub.open_issue(self.title, "What the factory did, and when. Written by its threads and read by the foreman.")]
        self.hub.comment(self.issues[0], f"Factory log: {step}\nPiece: {piece}\n{text}".strip())

    def resumed(self, piece):
        """When the user's last answer was noted."""
        return max((e["at"] for e in self.entries if (e["piece"], e["step"]) == (piece, "resumed")), default=0)

    def of(self, piece, acts):
        return [e for e in self.entries if e["piece"] == piece and (e["step"] in (*ACTIONS, "ask")) == acts]


class GitHub(g.GitHub):
    """It asks for nothing twice: one run is one look, and GitHub counts the calls."""

    def __init__(self, repo):
        super().__init__(repo)
        self.kept = {}

    def get(self, path):
        if path not in self.kept:
            self.kept[path] = super().get(path)
        return self.kept[path]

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
        self.tries = {id: [p["number"] for p in pulls] for id, pulls in g.attempts(hub, feature, main_name).items()}
        self.log = Log(hub, feature)
        self.moved, self.since = {}, {}         # when a piece last got further, not only gave a sign of life; and since when its next step is due

    def pull(self, id):
        number = re.search(r"#(\d+)", self.states[id][1])[1]
        return self.hub.get(f"pulls/{number}")

    def pushed(self, branch):
        """When somebody last pushed to a branch that has no pull request yet; 0 if there is no such branch."""
        try:
            return branch and min(minutes(self.hub.get(f"commits/{branch}")["commit"]["committer"]["date"]), self.time) or 0
        except g.Unknown as e:
            if "HTTP 404" in str(e) or "HTTP 422" in str(e):
                return 0
            raise

    def spoken(self, number):
        """The verdicts on a pull request, oldest first."""
        return [c for c in self.hub.all(f"issues/{number}/comments") if re.match(r"[\s*#`]*Factory verdict:", c["body"])
                and c["user"] and self.hub.can_write(c["user"]["login"])]

    def refused(self, id, since):
        """When the piece was refused after `since`, on any of its pull requests."""
        return sorted(at for n in self.tries.get(id, []) for c in self.spoken(n)
                      if "refuse" in c["body"].split("\n")[0] and (at := minutes(c["created_at"])) > since)

    def begun(self, id):
        return bool(self.log.of(id, acts=False))

    def blocked(self, id):
        """The builder's open question, or None. Only an answer or a new judge ends it: a long command still gives signs of life."""
        ends = [e for e in self.log.of(id, acts=False) if e["step"] in ("blocked", "resumed", "judging")]
        return ends[-1] if ends and ends[-1]["step"] == "blocked" else None

    def held(self):
        """Why no new piece may start, and since when; or None."""
        since, limit = self.log.resumed("all"), self.bounds["refusals"]["per_feature"]
        times = sorted(at for id in self.states for at in self.refused(id, since))
        return (times[limit - 1], f"held: this feature was refused {len(times)} times, and the user decides") if len(times) >= limit else None

    def voice(self, since):
        """The one held piece that asks for all of them: the one that has asked already, or else the first."""
        held = [id for id, (state, _) in self.states.items() if state == "ready" and not self.begun(id)]
        asked = [id for id in held if self.log.told.get(id, -1) >= since or any(e["step"] == "ask" and e["at"] >= since for e in self.log.of(id, acts=True))]
        return (asked or held)[0]

    def clock(self, steps, at):
        """When the work that goes on now began, if nothing got further after `at`: silence is no work, and a new judge starts anew."""
        judging = next((e["at"] for e in steps if e["step"] == "judging" and e["at"] >= at), 0)
        begins = [b["at"] for a, b in zip([None] + steps, steps) if not a or b["at"] - a["at"] > self.bounds["quiet_minutes"] or b["step"] in ("started", "resumed")]
        return max([at, judging] + begins)

    def queue(self, number):
        """The last move into or out of the merge queue: (in it?, when), or None."""
        moves = [e for e in self.hub.all(f"issues/{number}/timeline") if e.get("event") in ("added_to_merge_queue", "removed_from_merge_queue")]
        return (moves[-1]["event"][0] == "a", minutes(moves[-1]["created_at"])) if moves else None

    def situation(self, id):
        """Who has to move (nobody, worker, user or None), since when, and why."""
        state, why = self.states[id]
        steps = self.log.of(id, acts=False)
        last = steps[-1]["at"] if steps else 0
        if state in ("merged", "waiting"):
            return None, 0, f"{state} {why}"
        if state == "unproven":
            return "user", minutes(self.pull(id)["merged_at"]), why
        if question := self.blocked(id):
            return "user", question["at"], f"blocked: {question['text'] or 'the builder gave no reason'}"
        resumed = self.log.resumed(id)
        refused = self.refused(id, resumed)
        limit = len(refused) >= self.bounds["refusals"]["per_piece"] and f"refused {len(refused)} times, and the user decides"
        if state == "ready":
            if limit:
                return "user", refused[-1], limit
            if steps:
                pushed = self.pushed(next((e["branch"] for e in reversed(steps) if e["branch"]), None))
                last, self.moved[id] = max(last, pushed), self.clock(steps, pushed)
                return "worker", last, f"no pull request yet; last step: {steps[-1]['step']}"
            if held := self.held():
                return ("user", *held) if id == self.voice(held[0]) else (None, 0, held[1])
            needs = next(p for p in self.graph["pieces"] if p["id"] == id)["depends_on"]
            return "nobody", max([self.planned, *(minutes(self.pull(d)["merged_at"]) for d in needs)]), "ready, and nobody has started it"
        if "," in why:
            return "user", max(minutes(self.hub.get(f"pulls/{n}")["created_at"]) for n in re.findall(r"#(\d+)", why)), f"has more than one open pull request: {why}"
        pull = self.pull(id)
        head = pull["head"]["sha"]
        pushed = max(minutes(pull["created_at"]), minutes(self.hub.get(f"commits/{head}")["commit"]["committer"]["date"]))
        pushed = min(pushed, self.time)                          # a commit can carry any date
        v, spoken = g.verdict(self.hub, pull["number"]), self.spoken(pull["number"])
        said = minutes(spoken[-1]["created_at"]) if v else 0
        self.moved[id] = self.clock(steps, max(pushed, said))
        if limit and not (v and v["word"] == "pass"):
            return "user", refused[-1], f"{why}: {limit}"        # also if somebody has pushed since, or opened another pull request
        if v and v["word"] == "unsure" and v["commit"] == head:
            answered = [e["at"] for e in steps if e["step"] in ("resumed", "judging") and e["at"] > said]
            if not answered:
                return "user", said, f"{why}: the verdict is unsure, and the user decides"
            v, pushed = None, answered[0]                        # a new judge records what the user decided
        if not v or v["commit"] != head:
            if any(e["step"] == "judging" and e["at"] >= pushed for e in steps):
                return "worker", last, f"{why}: the judge hasn't answered"
            return "nobody", max(pushed, last), f"{why}: nobody judges its last commit"      # the builder may still be testing it
        last = max(last, said)
        if v["word"] == "refuse":
            return "worker", last, f"{why}: refused, and not repaired yet"
        waits, at = self.queue(pull["number"]) or (None, 0)
        self.moved[id] = max(self.moved[id], at)
        if waits and self.time - at < QUEUE:
            return None, 0, f"{why}: passed, and in the merge queue"
        dropped = waits is False and at > said
        return "worker", max(last, at), f"{why}: passed, and " + ("the merge queue dropped it" if dropped else "not merged yet")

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
        self.since[id] = since
        working = who in ("worker", "nobody") and self.moved.get(id) and self.time - since < self.bounds["quiet_minutes"]
        if working and self.time - self.moved[id] >= self.bounds["no_progress_minutes"]:
            return self.no_progress(id, why)
        if who != "user" and quiet < self.bounds["quiet_minutes"]:
            return None, f"{why}; quiet for {quiet:.0f} minutes"
        for action in {"nobody": ("start",), "worker": ("nudge", "replace"), "user": ()}[who] + ("ask",):
            if not self.refusal(id, action, since):
                return action, why
        return None, f"{why}; the user has been asked"

    def no_progress(self, id, why):
        """The thread is alive but gets no further. Replacing it wouldn't help: it is asked once, and then the user is."""
        moved, done = self.moved[id], self.log.of(id, acts=True)
        self.since[id] = due = moved + self.bounds["no_progress_minutes"]       # a nudge before that was for something else
        why = f"{why}; at work, but no push, verdict or merge for {self.time - moved:.0f} minutes"
        if not self.refusal(id, "nudge", due):
            return "nudge", why
        if done and self.time - done[-1]["at"] < PATIENCE or self.refusal(id, "ask", due):
            return None, why
        return "ask", why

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
            if action == "ask":                     # once for each question, however long the answer takes
                told = floor.log.told.get(id, -1) >= floor.since[id]
            print(f"{action or 'fine':8} {feature}/{id}: {why}{'; the foreman knows' if told else ''}")
            if action and not told:
                tell = floor.bounds["tell"] if action == "ask" else ""
                stalled.append((floor.log, id, f"{action}: {why}" + (f"\n@{tell}, this needs your answer in the project." if tell else "")))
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
    needs = {"note": 5, "look": 3, "ready": 3, "act": 5, "during": 5, "watch": 2}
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
    if args[0] == "ready":
        held, may = None, False
        for id, (state, why) in floor.states.items():
            if state == "ready" and floor.begun(id):
                state, why = ("blocked", floor.blocked(id)["text"]) if floor.blocked(id) else ("started", "no pull request yet")
            elif state == "ready" and (held := held or floor.held()):
                state, why = "held", held[1].removeprefix("held: ")
            may = may or state == "ready"
            print(f"{state:9} {id} {why}".rstrip())
        return not may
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
