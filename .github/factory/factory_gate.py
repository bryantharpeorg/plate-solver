#!/usr/bin/env python3
"""factory_gate.py: the factory's fixed decisions. It reads GitHub and the graph on the main branch, and runs no code from a pull request.

  factory_gate.py graph FILE                         is this graph sound?
  factory_gate.py pull  OWNER/REPO NUMBER            may this pull request merge?
  factory_gate.py pull  OWNER/REPO NUMBER --post SHA [--queue]    the same, posted as the commit status "factory gate"

Exit 0: yes. 1: no, or not yet. 2: could not tell; never read that as a yes. Needs the `gh` command. Standard library only.
"""
import fnmatch, json, re, subprocess, sys

CONTEXT = "factory gate"
TITLE = re.compile(r"\[([\w.-]+)/([\w.-]+)\] ")
GRAPH = re.compile(r"specs/([\w.-]+/spec|[\w.-]+)\.graph\.json")
NEVER = ["specs/*"]                                         # no piece may change these, whatever its graph says
GUARDED = [".github/*", ".claude/*", "CLAUDE.md", "AGENTS.md"]  # only if the graph names the file; a verdict can't allow it
BIGGEST = 1500                                              # changed lines of a piece; more needs the user's approval


class Unknown(Exception):
    pass


def gh(path, *more):
    try:
        p = subprocess.run(["gh", "api", path, *more], capture_output=True, encoding="utf-8", timeout=60)
    except subprocess.TimeoutExpired:
        raise Unknown(f"{path}: GitHub didn't answer within a minute")
    if p.returncode:
        raise Unknown(f"{path}: {p.stderr.strip()[-200:]}")
    return p.stdout


class GitHub:
    def __init__(self, repo):
        self.repo = repo

    def get(self, path):
        return json.loads(gh(f"repos/{self.repo}/{path}"))

    def all(self, path):
        rows, page = [], 1
        while True:
            new = self.get(f"{path}{'&' if '?' in path else '?'}per_page=100&page={page}")
            rows += new
            if len(new) < 100:
                return rows
            page += 1

    def text(self, path, ref):
        return gh(f"repos/{self.repo}/contents/{path}?ref={ref}", "-H", "Accept: application/vnd.github.raw+json")

    def can_write(self, user):
        try:
            return self.get(f"collaborators/{user}/permission")["permission"] in ("admin", "maintain", "write")
        except Unknown as e:
            if "HTTP 404" in str(e):   # not a user who could have a permission
                return False
            raise

    def post(self, sha, state, why):
        gh(f"repos/{self.repo}/statuses/{sha}", "-f", f"state={state}", "-f", f"context={CONTEXT}", "-f", f"description={why[:140]}")


def graph_faults(graph):
    """What makes a graph unusable for building. spec-to-graph checks far more when it writes one; this catches later edits."""
    try:
        pieces = {p["id"]: p for p in graph["pieces"]}
        faults = [] if pieces else ["it has no pieces"]
        if len(pieces) != len(graph["pieces"]):
            faults.append("two pieces have the same id")
        if graph.get("questions"):
            faults.append("it still has open questions")
        for id, p in pieces.items():
            if not re.fullmatch(r"[\w.-]+", id):
                faults.append(f"{id!r} can't be used in a title")
            if not p["done_when"]:
                faults.append(f"{id} has no done_when")
            if not p.get("creates", []) + p.get("changes", []):
                faults.append(f"{id} names no files")
            faults += [f"{id} waits for {d}, which doesn't exist" for d in p["depends_on"] if d not in pieces]
        done = set()
        while new := {id for id, p in pieces.items() if id not in done and set(p["depends_on"]) & set(pieces) <= done}:
            done |= new
        if left := sorted(set(pieces) - done):
            faults.append(f"these wait for each other: {', '.join(left)}")
        return faults
    except (KeyError, TypeError, AttributeError) as e:
        return [f"it doesn't have the form of a graph ({type(e).__name__}: {e})"]


def find_graph(hub, feature, main):
    """The graph on the main branch. A pull request can't bring its own."""
    names = {f["path"] for f in hub.get(f"git/trees/{main}?recursive=1")["tree"]}
    found = [n for n in (f"specs/{feature}.graph.json", f"specs/{feature}/spec.graph.json") if n in names]
    if len(found) != 1:
        return None, None
    try:
        return found[0], json.loads(hub.text(found[0], main))
    except ValueError:
        raise Unknown(f"{found[0]} is no JSON")


def commit_of(body):
    """The full commit on the comment's `Commit:` line, or None."""
    line = (re.search(r"^\W*Commit:[ \t]*(.*)$", body, re.M) or [None, ""])[1]
    found = re.search(r"\b[0-9a-f]{40}\b", line)
    return found and found[0]


def verdict(hub, number):
    """The newest verdict by somebody who can write to the repository. On a public repository, anybody can comment."""
    for c in reversed(hub.all(f"issues/{number}/comments")):
        first = re.match(r"[\s*#`]*Factory verdict:[\s*`]*(pass|refuse|unsure)[ \t\r*`]*(?:\n|$)", c["body"])
        if first and c["user"] and hub.can_write(c["user"]["login"]):
            line = lambda name: (re.search(rf"^\W*{name}:[ \t]*(.*)$", c["body"], re.M) or [None, ""])[1]
            return {"word": first[1], "commit": commit_of(c["body"]), "piece": line("Piece").replace("`", "").split(" in ")[0].strip(" *"),
                    "others": {f.strip(" `*") for f in line("Other files").split(",")}}
    return None


def approval(hub, number, main_name):
    """The commit of the newest approval that counts, or None. Only `tell`'s comments count, if the main branch names one."""
    try:
        tell = json.loads(hub.text(".github/factory/bounds.json", main_name))["tell"]
    except (Unknown, ValueError, KeyError, TypeError) as e:
        if isinstance(e, Unknown) and "HTTP 404" not in str(e):   # GitHub failed; only a missing or broken file names nobody
            raise
        tell = ""
    tell = tell.lower() if isinstance(tell, str) else ""
    for c in reversed(hub.all(f"issues/{number}/comments")):
        if re.match(r"[\s*#`]*Factory approval:[\s*`]*yes[ \t\r*`]*(?:\n|$)", c["body"]) and c["user"] and (commit := commit_of(c["body"])):
            login = c["user"]["login"]
            if login.lower() == tell if tell else hub.can_write(login):
                return commit


def attempts(hub, feature, main_name):
    """Every pull request of each piece, closed ones too."""
    pulls = {}
    for p in hub.all("pulls?state=all"):
        t = TITLE.match(p["title"])
        ours = p["head"]["repo"] and p["head"]["repo"]["full_name"].lower() == hub.repo.lower()   # not a stranger's pull request
        if t and t[1] == feature and ours and p["base"]["ref"] == main_name:
            pulls.setdefault(t[2], []).append(p)
    return pulls


def standing(hub, feature, graph, main_name):
    """For each piece: merged, open, ready or waiting, and why."""
    pulls, states = attempts(hub, feature, main_name), {}
    for piece in graph["pieces"]:
        mine = pulls.get(piece["id"], [])
        merged, opened = [p for p in mine if p["merged_at"]], [p for p in mine if p["state"] == "open" and not p["merged_at"]]
        if merged:
            v = verdict(hub, merged[0]["number"])
            good = v and (v["word"], v["commit"], v["piece"]) == ("pass", merged[0]["head"]["sha"], piece["id"])
            states[piece["id"]] = ("merged" if good else "unproven", f"#{merged[0]['number']}" + ("" if good else " was merged without a pass on its last commit"))
        elif opened:
            states[piece["id"]] = ("open", ", ".join(f"#{p['number']}" for p in opened))
    for piece in graph["pieces"]:
        if piece["id"] not in states:
            left = [d for d in piece["depends_on"] if states.get(d, ("",))[0] != "merged"]
            states[piece["id"]] = ("waiting", "for " + ", ".join(left)) if left else ("ready", "")
    return states


def fits(path, patterns):
    return any(fnmatch.fnmatch(path.lower(), p.lower()) for p in patterns)


def decide(hub, number):
    """success, pending or failure, and why."""
    pull = hub.get(f"pulls/{number}")
    main_name = pull["base"]["repo"]["default_branch"]
    if pull["base"]["ref"] != main_name:
        return "success", "not for the main branch"
    files = hub.all(f"pulls/{number}/files")
    if len(files) != pull["changed_files"]:
        raise Unknown("GitHub doesn't list all changed files")
    title = TITLE.match(pull["title"])
    if not title:
        for f in files:
            if GRAPH.fullmatch(f["filename"]) and f["status"] != "removed":
                try:
                    faults = graph_faults(json.loads(hub.text(f["filename"], pull["head"]["sha"])))
                except ValueError:
                    faults = ["it is no JSON"]
                if faults:
                    return "failure", f"{f['filename']}: {'; '.join(faults)}"
        approved = approval(hub, number, main_name)
        if approved == pull["head"]["sha"]:
            return "success", f"approved {approved[:12]}"
        return "pending", "the approval is for another commit" if approved else "waits for the user's approval; a piece needs [FEATURE/PIECE] in its title"
    feature, id = title.groups()
    main = hub.get(f"commits/{main_name}")["sha"]
    name, graph = find_graph(hub, feature, main)
    if not graph:
        return "failure", f"the title names the feature {feature}, which has no single graph on {main_name}"
    if faults := graph_faults(graph):
        return "failure", f"{name}: {'; '.join(faults)}"
    piece = next((p for p in graph["pieces"] if p["id"] == id), None)
    if not piece:
        return "failure", f"{name} has no piece {id}"
    changed = {f["filename"] for f in files} | {f["previous_filename"] for f in files if f.get("previous_filename")}
    planned = set(piece.get("creates", []) + piece.get("changes", [])) | {s["file"] for s in graph.get("shared_files", []) if id in s["pieces"]}
    other = changed - planned
    if bad := sorted({f for f in changed if fits(f, NEVER)} | {f for f in other if fits(f, GUARDED)}):
        return "failure", f"a piece may not change {', '.join(bad)}"
    if (size := sum(f["changes"] for f in files)) > BIGGEST and not approval(hub, number, main_name):
        return "failure", f"{size:,} changed lines; a piece may have {BIGGEST:,}. Split it, or the user approves its size"
    v = verdict(hub, number)
    if not v:
        return "pending", "waits for a verdict"
    if v["commit"] != pull["head"]["sha"]:
        return "pending", "the verdict is for another commit"
    if v["piece"] != id:
        return "failure", f"the verdict is for the piece {v['piece']}"
    if v["word"] != "pass":
        return "failure", f"the verdict is {v['word']}"
    if unnamed := sorted(other - v["others"]):
        return "failure", f"neither the graph nor the verdict names {', '.join(unnamed)}"
    states = standing(hub, feature, graph, main_name)
    if others := [n for n in re.findall(r"#(\d+)", states[id][1]) if int(n) != number]:
        return "failure", f"{id} also has #{', #'.join(others)}; only one may be open or merged"
    if piece["depends_on"]:
        if left := [d for d in piece["depends_on"] if states[d][0] != "merged"]:
            return "pending", f"waits for {', '.join(left)}"
    return "success", f"pass for {v['commit'][:12]}"


def main(args):
    if len(args) == 2 and args[0] == "graph":
        faults = graph_faults(json.load(open(args[1], encoding="utf-8")))
        print("\n".join(faults) or "sound")
        return bool(faults)
    if len(args) >= 3 and args[0] == "pull":
        hub, (post, queue) = GitHub(args[1]), (args[4] if args[3:4] == ["--post"] else None, "--queue" in args)
        state, why = decide(hub, int(args[2]))
        if queue and state == "pending":   # a queue would wait for it until its time is up
            state = "failure"
        print(f"{state}: {why}")
        if post:
            hub.post(post, state, why)
            return 0                       # the status carries the answer
        return state != "success"
    print(__doc__)
    return 2


if __name__ == "__main__":
    try:
        sys.exit(int(main(sys.argv[1:])))
    except (Unknown, KeyError, IndexError, TypeError, ValueError, OSError) as e:
        print(f"could not tell: {type(e).__name__}: {e}", file=sys.stderr)
        sys.exit(2)
