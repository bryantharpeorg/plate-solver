"""The script's half of the review, with stand-in models."""
import json, os, pathlib, shlex, subprocess, sys, tempfile, unittest

HERE = pathlib.Path(__file__).resolve().parent
FAULT = {"file": "a.py", "quote": "+x = 2", "failure": "x is <b>2</b>, @someone", "common": True}
FINE = {"points": [{"n": 1, "met": True}, {"n": 2, "met": True}], "findings": []}


def found(*f):
    return {**FINE, "findings": list(f)}


def says(*stands):
    return {"faults": [{"n": i, "stands": s, "why": ""} for i, s in enumerate(stands, 1)]}


class T(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = pathlib.Path(t.name)
        self.repo = self.d / "r"
        (self.repo / "specs/103-sky").mkdir(parents=True)
        (self.repo / "specs/103-sky/spec.md").write_text("x\n")
        self.git("init", "-q", "-b", "main")
        for n, text in enumerate(["x = 1\n", "x = 2\n"]):
            (self.repo / "a.py").write_text(text)
            self.git("add", ".")
            self.git("commit", "-qm", "c")
            self.git("tag", f"t{n}")

    def git(self, *a):
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a], cwd=self.repo, check=True, capture_output=True)

    def go(self, *answers, base="t0", **env):
        """The models give these answers, one after the other. Returns the comment; the prompts are in self.d."""
        for f in self.d.glob("in*"):
            f.unlink()
        agent = self.d / "agent.py"
        agent.write_text(f"import pathlib, sys\nd = pathlib.Path({str(self.d)!r})\nn = len(list(d.glob('in*')))\n(d / f'in{{n}}').write_text(sys.argv[-1] + sys.stdin.read())\n"
                         f"print({[a if isinstance(a, str) else json.dumps(a) for a in answers]!r}[n])\n")
        p = subprocess.run([sys.executable, str(HERE / "review.py"), "--base", base, "--out", str(self.d / "out")], cwd=self.repo, capture_output=True, text=True, timeout=60,
                           env={**os.environ, "REVIEW_AGENT": shlex.join([sys.executable, str(agent)]), "PR_TITLE": "Set x", "PR_BRANCH": "factory/103-sky/us1", **env})
        self.assertEqual(p.returncode, 0, p.stderr)
        return (self.d / "out").read_text()

    def test_a_sound_change(self):
        self.assertIn("No likely faults found.", self.go("```json\n" + json.dumps(FINE) + "\n```"))
        prompt = (self.d / "in0").read_text()
        self.assertTrue(prompt.startswith("deepseek"))
        self.assertIn('"specs/103-sky"', prompt)

    def test_only_faults_that_stand_are_shown_as_plain_text(self):
        out = self.go(found(FAULT, {**FAULT, "failure": "falls"}, {**FAULT, "failure": "rare one", "common": False}), says(True, False, True))
        self.assertIn("1 likely fault**", out)
        self.assertIn("Rare cases (1)", out)
        self.assertIn("1 more was dropped", out)
        self.assertNotIn("falls", out)
        self.assertNotIn("<b>", out)
        self.assertNotIn("@someone", out)

    def test_an_invented_quote_is_asked_for_again(self):
        self.go(found({**FAULT, "quote": "y = 9"}), FINE)
        self.assertIn("this quote is not in a.py", (self.d / "in1").read_text())

    def test_no_answer_is_never_a_pass(self):
        unmet = {**FINE, "points": [{"n": 1, "met": False}, {"n": 2, "met": True}]}
        for answers in (["looks good"] * 2, [{"findings": []}] * 2, [found({**FAULT, "failure": True})] * 2, [unmet] * 2, [found(FAULT), "no", "no"]):
            self.assertIn("**not reviewed**", self.go(*answers))

    def test_what_the_agent_says_on_the_side_is_no_answer(self):
        noisy = self.d / "noisy.py"
        noisy.write_text(f"import sys\nprint('[note] {{\"model\": 1}}', file=sys.stderr, flush=True)\nprint({json.dumps(FINE)!r})\n")
        self.assertIn("No likely faults found.", self.go(REVIEW_AGENT=shlex.join([sys.executable, str(noisy)])))

    def test_a_lock_file_alone_is_not_called_reviewed(self):
        (self.repo / "Cargo.lock").write_text("x")
        self.git("add", ".")
        self.git("commit", "-qm", "c")
        self.assertIn("**not reviewed**: it changes only files", self.go(base="t1"))


if __name__ == "__main__":
    unittest.main()
