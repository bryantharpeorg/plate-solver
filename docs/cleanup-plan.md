# Repository cleanup plan

Surveyed on 2026-12-20 against `main` at `af77db61`, read-only. The survey itself deleted,
closed and moved nothing. This file is a plan for the maintainer to approve, action by action,
and "Done so far" below lists what has been carried out since. Delete this file when the
cleanup is done; it is not documentation.

The aim is a repository a stranger can open and find well organized, within reason: a README
that is true, a branch list that shows only live work, documentation that matches the code, and
a first run that works from a clean clone.

Evidence that is too long for this page is kept outside the repository, in the cleanup
session's notes folder: the full branch inventory (`repo-cleanup-branch-inventory.tsv`, 343
rows with tip, date, class and pull request) and four audit notes with file and line for every
finding (`repo-cleanup-audit-*.md`).

## Done so far

- **A1, A2, A3**, in this pull request: the README, the first run in the quick start and the
  console manual, and the hardware page and parts lists up to 19 December.
- **B1**, on the maintainer's yes, 2026-12-20 22:52Z: 69 finished branches deleted from GitHub,
  by name and without force. The list went from 148 to 79 (two branches had been added since
  the survey: this pull request's, and the running epic's third story). Exactly the 69 are
  gone and no other tip moved. All 63 tips that belonged to a pull request are still on GitHub
  under `refs/pull/N/head`, and all 69 are in a verified bundle kept with the maintainer's
  notes, beside the before and after lists and the restore command. Nothing local was deleted.
  What is left on GitHub: `main`, three pull-request branches, 50 of the build system's story
  branches (C2) and 25 archive refs (C3).
- **A4 to A10 and A12**, in pull request #642 (the second pass; merge this one first): the
  safety page's sky-survey paragraph, `ENVIRONMENT.md` against the live settings, `PRODUCT.md`,
  the docs index, notes labelling `openspec/`, `docs/plans/` and `docs/research/` as records,
  the benchmark README and the solver page's speed table, the imaging plan in the console tour
  and the architecture page, and the scope node README's page names. Not done: A11, the style
  pass. One stale sentence stays in the scope node README because a test requires it word for
  word (see C4).
- **B5, in part**, in #642 on the maintainer's word: the root `proto/` is removed.
  **`docs/DESIGN.md` is kept.** The survey called it internal only; that was wrong. The design
  checks take the nearest `DESIGN.md`, so reading pages written under `docs/` are checked
  against it. The dead design brief and the dead `.gitignore` lines are still to do.
- **The running epic has finished** (093, all three stories merged on 20 December), so
  nothing in section C is waiting on it any more.
- **B3**: the maintainer left the fork network. GitHub no longer shows the repository as a
  fork, and the pull requests, branch protection and merge queue were checked afterwards.
- **C2 and C3**, on the maintainer's yes, 2026-12-21 00:16Z: the 50 finished `factory/*`
  branches and the 25 `archive/factory/*` refs deleted from GitHub, by name, each tip checked
  first. Five branches are left: `main` and four pull-request branches. All 75 tips are in a
  verified bundle with the maintainer's notes, and 60 are also still under a pull request ref.
  The remote tag `factory-ready` is gone too.
- **B4 and B12**, the same hour: 30 worktrees removed (the uncommitted files in 5 of them saved
  first), 113 local branches deleted (110 in a verified bundle, 3 already in `main`), four
  local tags, one stash entry and the second remote removed, and 174 stale tracking refs
  pruned. Left locally: 11 branches in use or held, and the build system's own 51 story and 24
  archive branches, which were not part of the approval.
- **B8**: pull request #214's description no longer names the machine or a home path.
- **B5's remainder**, in #642: the dead design brief, the dead `.gitignore` lines, and the one
  path in the agents' rulebook that named the removed `proto/`.
- **B6**, in this pull request: a picture from the telescope opens the README.
- **C5**: a clean clone of this branch built the page and the console by the README's steps.
  On that build the simulated console served its Start page, took the site, made its second
  sync, sent the telescope to M42 (one correction, 7″ off), tracked it, and stacked 60 of 60
  subs. An imaging run and the imaging plan were not walked through, and the scope node and
  the benchmark were not built.
- **C6**, in this pull request: the three screenshots retaken from that build.
- **In their own pull requests:** field reports for 26 November to 19 December (B7, #645),
  the laptop's model name in shipped text with the one test line that read it (C4, #644), and
  drafts of `SECURITY.md` and `CONTRIBUTING.md` for the maintainer to edit (B11, #643).

## What a visitor sees today

| Where they look | Today | After this plan |
|---|---|---|
| The README | Said a clean clone needs no Node (false since 5 December), and that no whole imaging run had happened at the telescope (false since 7 December). | Rewritten in this pull request. |
| The branch list on GitHub | 146 branches at the survey, five of them in use. 79 since B1, of which 75 are the build system's. | `main`, the open pull requests' branches and the build system's live branches. |
| The root folder | 14 folders and 16 files, among them stale `proto/` copies, a first-generation `openspec/` beside `specs/`, and four root documents with no explanation. | The same paths (tests and the build system read them), minus `proto/`, with every entry explained in the README's layout table and history labelled as history. |
| The guides | The quick start and the console manual repeated the Node error, and the hardware page and parts lists stopped at 29 November (all four fixed in this pull request). Other pages still lag. | Brought up to date. |
| The screenshots | From 22 November, before the page was rearranged. | Retaken, and one real picture from the telescope if the maintainer wants it. |
| The repository header | Shows as a fork of an older copy. | Detached, if the maintainer agrees (details in the private notes). |

## What should be settled before a public post

1. **The first run.** The README, `docs/guide/quick-start.md` and `docs/guide/console.md` said
   the page is committed and Node is not needed. On a clean clone `cargo run --release -p
   finder` then serves no page (`crates/finder/src/api.rs:2173-2186`, `.gitignore:19-22`). All
   three are fixed in this pull request (A1, A2). What is left is to prove it: nothing was
   built for this survey, so the clean-clone check is action C5.
2. **The fork banner and what sits behind it.** GitHub shows this repository as a fork. The
   private notes say why that matters and give two ways to end it (action B3).
3. **Status pages that contradict the README.** `docs/hardware.md` and `docs/parts-list.md`
   said no whole imaging run had happened. Both are brought up to 19 December in this pull
   request (action A3).
4. **The branch list.** 141 of 146 branches were finished or abandoned work. B1 removed 69;
   the 72 that are left of those belong to the build system (actions C2, C3).
5. **The screenshots.** The caption now says they are old; new ones need a build (action C6).

Not blockers, but the maintainer should decide them knowingly: `operator/bounds.yaml` is public
and names the owner and their habits (the README now explains the file); git history keeps
folders that were deleted from the tree (see "Leave alone").

## Counts

| | Total | Keep or live | Off limits here (the build system's) | Removable, each needs a yes |
|---|---|---|---|---|
| Branches on GitHub | 146 | 5 | 72 (47 finished story branches, 25 archive refs) | 69 |
| Local branches | 197 | 14 | 72 (48 story branches, 24 archive refs) | 111 |
| Worktrees | 47 | 18 (3 live, 1 this plan's, 14 kept for open or held work) | 1 | 28 |

| Documents and document folders audited: 43 | |
|---|---|
| Accurate | 14 |
| Partly stale | 18 |
| Stale | 3 (`PRODUCT.md`, the root `proto/`, the screenshots) |
| History, to be labelled as history | 5 (`openspec/`, `docs/plans/`, `docs/research/`, `docs/voice/`, `docs/audit-e2e-parity.md`) |
| Internal only | 2 (`docs/DESIGN.md`, `operator/bounds.yaml`); the first turned out to be in use and is kept |
| The owner's files, reported and not judged | 1 (`ergane.yaml` with `.github/`) |

Every relative link and anchor in the 329 Markdown files outside `reference-solutions/` was
checked by script: 2 are broken, both inside `specs/`.

The current tree was searched for secrets, host names, home paths, private addresses, network
names, site coordinates and e-mail addresses. **Only the current tree was searched, not the
history.** Nothing real was found: the address hits are `192.168.1.x` examples and test values,
the paths are `/home/observer` in a recorded fixture, and CI's secret scan covers the full
history on every pull request. What was found is the owner's laptop model named as if it were
part of the product (the page's MCP note, `crates/finder/README.md` on 16 lines, `DESIGN.md:351`,
ADR-0001, 26 times in `docs/voice/`), and machine details in three places (A9, A10, C8).

## Actions

Each action says what, why and on what evidence, the risk, and who has to say yes. **Every
deletion needs the maintainer's yes**, and so does anything that changes what GitHub shows
outside a pull request.

### A. Safe now

Documentation-only pull requests against files the running epic does not write (it writes
`crates/finder/README.md`, `docs/console-tour.md` and `DESIGN.md`). No deletion.
CI runs the tests that read these pages, so a pinned sentence that gets broken shows up red
before anything merges. The maintainer reviews each as usual.

| # | What | Why, and the evidence | Risk |
|---|---|---|---|
| A1 | Merge this pull request's README. | The old one was wrong about the first run, the status, the test counts (said about 1,400, 590 and 30; the source has 2,171, about 721 and 73) and the required checks (said 14; branch protection requires 13 and the merge queue 2 more). Two tests read the root README (`crates/finder/tests/console/pairing_docs.rs:110-117`, `tests/mcp/imaging_plan.rs:582-594`); their three sentences and the "54 tools" count are kept. | Low. The field notes quote the night logs, which are not public; the maintainer should read that section before it merges. |
| A2 | **Done in this pull request.** The first run in `docs/guide/quick-start.md` and `docs/guide/console.md`: build the page with Node first; samples are on Tools, not the start screen. | See blocker 1. `crates/finder/README.md:413-419` already said it correctly. | Low. `quick-start.md` and `console.md` are read by `imaging_plan.rs` (the tool count) and `pairing_docs.rs` (seven sentences in `console.md`); those lines are untouched. |
| A3 | **Done in this pull request.** `docs/hardware.md` and `docs/parts-list.md` brought up to 19 December. | They said no whole imaging run yet; the night logs record whole runs on 7 and 15 December. Three lines were wrong as written: the focus figure of 26 November is in arcseconds, not pixels; only one set of darks failed the check; and the fix for the cropped camera was a later spec. Both pages called the Image page "Imaging". Still open: `docs/field/2026-11-13-first-light.md:67` puts the memory card's failure on the wrong night. | Low. `hardware.md` has one pinned sentence (`crates/scope-node/tests/firmware_note.rs:80-83`), untouched. The new figures come from the night logs; the maintainer should read them as the person who was there. |
| A4 | Remove the sky-survey paragraph from `docs/safety-and-security.md:118-120`. | The survey view was removed on 5 December (#539); the page now loads nothing from another host. | Low. Lines 1-92 of that page are pinned by three test files; this paragraph is not. |
| A5 | Correct `ENVIRONMENT.md`. | It says 12 required checks (13 by branch protection, plus `lint` and `test` in the merge queue), that no SBOM runs (one runs on every pull request, `ci.yml:448`), that CI checks a committed page build (it does not), and it points at the root `proto/` and a `.cargo` pin that does not exist. | Low. No test reads it; `scripts/ci/e2e-eval.sh:12` only names it. It states what is enforced, so the maintainer should read the diff. |
| A6 | Correct `PRODUCT.md` and link it from `docs/README.md`. | It says planets are out of scope (`:93`; they are built), that no field GoTo is on record (`:110-112`), that the page build is committed (`:11-13`) and that the Raspberry Pi 5 rig is planned (`:53-54`). Nothing links to it. | Low. No test reads it. |
| A7 | Add the imaging plan to `docs/console-tour.md` (the Image page's block, and Track here) and to `docs/architecture.md` ("What happens when"). | The plan landed on 18 to 20 December (#610-#636) and neither page describes it. | Low, but wait for the epic on `console-tour.md`: its third story writes that page (`specs/093-reversal-and-doubted-aim/plan.md:96`). `console-tour.md` has one pinned phrase (`imaging_focus_star.rs:143-147`), `architecture.md` three (`imaging_plan_kept.rs:151-170`). |
| A8 | Small fixes to `docs/README.md`: list the scheduler research note, and give the parity audit's date as the audit does (10-17). | Index gaps. | None. |
| A9 | Label history as history. Add a short banner to `openspec/`, `docs/plans/` and `docs/research/` saying they are kept as records and that the guides win where they disagree. Fix the lines that are wrong today (`docs/research/2026-10-25-mcp-server.md:5` and `openspec/changes/feat-16-mcp/design.md:21` say MCP needs no token) and remove the private ones (`docs/research/2026-10-21-scope-node-runtime.md:1,48,70`: the laptop's model, a machine timing, the internet provider). | A reader takes these for current documentation. They cannot simply move: 19 spec files cite the imaging plan note, code comments cite the research notes, and the build system's rulebook cites `openspec/project.md` twice (`.specify/memory/constitution.md:18,36`). | Low. No test reads them. |
| A10 | Take the machine details out of `bench/cedar-compare/README.md:112` (CPU model and thread count), and cut `docs/solver.md:126-145` back to what the benchmark's own README supports: about twice as fast on the median frame, about 40 times on the solve step. | The owner's rule keeps machine details out of documents. The 4×, 4.5×, 12×, 6× and 1.5× figures are in neither the benchmark's README nor its summary script. The new README already quotes only the median. | Low. Or keep the table and re-run the benchmark (C5). |
| A11 | One style pass over the guides: "scope node" for the program and "finder camera" for the camera where a page says "the Pi" or "finder" alone and means those, and a word of explanation where a page cites a spec number. | Counts per page are in the audit notes (for example `docs/hardware.md`: 20 and 7; `docs/architecture.md`: 11 and 1). Most uses of "the Pi" mean the computer and can stay as "the Raspberry Pi". | Low, tedious. Check the pinned sentences first. |
| A12 | Fix `crates/scope-node/README.md`: "Setup" is now Settings (`:143,150,161,209,212`), there is no Solve page (`:243`), and `:118` is a leftover build note. | The page was renamed on 4 December. | Medium. Five test files pin phrases in this file, and it must still end with its health section (`crates/finder/tests/console/status_docs.rs:75-93`). |

### B. Needs the maintainer's yes

| # | What | Why, and the evidence | Risk | Yes needed for |
|---|---|---|---|---|
| B1 | **Done on 20 December (see "Done so far").** Delete 69 branches on GitHub: 61 whose pull requests merged, 2 whose drafts were closed (`proto/iterative-refine` #94, `specs/030-038-imaging-drafts` #238), and 6 with no pull request (`bake/072-us2-b`, `specs/020-022-refined`, `specs/021-chart-orientation-refined`, `specs/022-altaz-guidance-refined`, `specs/074-draft`, `specs/075-draft`). | They are what a visitor scrolls through. For the 63 with pull requests, each tip equals its pull request's last commit, so GitHub keeps every commit under `refs/pull/N/head` and the pull request page can restore the branch. Of the 6 without one, five are older drafts of specs that landed under other names and one is a trial branch. | Low. Save `git ls-remote --heads` first, bundle the 6, delete by name in batches, never force. Restore with `git push origin <sha>:refs/heads/<name>`. This is how the 24 November cleanup was done. | Deleting public branches. |
| B2 | Turn on "Automatically delete head branches" for the repository. | It is off, which is why 61 merged branches piled up in four weeks. | Medium. The build system manages its own story branches after a merge; ask its operator whether an automatic delete gets in its way before turning this on. | A repository setting. |
| B3 | End the fork relationship shown in the repository header. | See blocker 2 and the private notes. | Medium. Read GitHub's notes on leaving a fork network first, and do it between epics. | A GitHub account action. |
| B4 | Delete 111 local branches and remove 28 worktrees (lists below). | Old probes, replays, trials and spec drafts from November, and worktrees of work that has landed. | Low if bundled first: write one bundle of every branch to be deleted, as on 24 November. Three of the worktrees hold uncommitted files (`amend-072`, `relaunch-057`, `smallbugs-1207`); save those as patches first. Remove worktrees without `--force`, so a dirty one is refused. | Deleting local work. Runs after the epic (C7). |
| B5 | **`proto/` done in #642; `docs/DESIGN.md` kept, it is in use (see "Done so far").** Delete from the tree: the root `proto/` (2 files), `docs/DESIGN.md`, `.impeccable/surfaces/crates-finder-web-src-setup-tsx.md`, and the dead `tools/parity` lines in `.gitignore:28-38`. | `proto/plate_solver.proto` differs from the copy the build compiles (no `SOLVE_STATUS_UNSPECIFIED`, no optional fields), so a client generated from it would misread statuses; nothing reads either file. `docs/DESIGN.md` styles the owner's private reading pages, and the repository has none. The surface brief targets `Setup.tsx`, which no longer exists. | Low. `.impeccable/config.json:10` names `docs/DESIGN.md`; fix that line with it. A5 removes the `proto/` pointer. | Deleting tracked files. |
| B6 | Put one or two real pictures from the telescope in the README. | Finished pictures from 15 and 19 December exist outside the repository (the private notes list them). The caption must say they were finished in Siril and GraXpert from the console's saved subs. | Low. Keep each under about 500 KB. | Publishing the owner's pictures. |
| B7 | Write up the nights of 26 November to 19 December as field reports in `docs/field/`. | The README's field notes summarise night logs a reader cannot see. The first two nights already have reports. | Medium. The logs hold addresses, host names, coordinates and household detail; the private notes list what to leave out. | Publishing field data. |
| B8 | Edit pull request #214's description. | It names the owner's machine and a home path. Details in the private notes. | None. | Editing public content. |
| B9 | Decide what `openspec/` becomes: (a) stay, with the banner from A9; (b) also move `changes/feat-12` to `feat-16` under `changes/archive/`, since all five were converted to `specs/012`-`016` on 28 October and still show 125 unchecked tasks; or (c) remove the folder after copying the two rules the rulebook cites into the rulebook itself. | A visitor sees two specification folders at the root. | (a) none. (b) low: a few files cite those paths as text. (c) medium: it edits the build system's rulebook and leaves citations in landed specs pointing nowhere. Recommended: (a) now, (b) with the next documentation pass. | Moving or deleting tracked files; (c) also changes the rulebook. |
| B10 | Decide whether `docs/voice/` stays. | Nine files, about 99 KB, for a feature that is designed and not built. It has stale lines (`08-risks-and-questions.md:29`, `01-architecture.md:169-172`), names the laptop's model 26 times and reads in places like an internal build sheet. Four specs cite its lines. | Low either way. Recommended: keep, with a top note and the stale lines fixed. | Deleting, if that is the choice. |
| B11 | Repository furniture: a short `SECURITY.md` pointing at `docs/safety-and-security.md#reporting-a-problem`, a `CONTRIBUTING.md` saying how outside changes are handled, a social preview picture, and the empty wiki switched off. | A visitor from Reddit looks for these, and the README's "how this repository is built" describes a pipeline an outside contributor cannot use. | Low. | The words are the maintainer's to choose; the wiki and the picture are repository settings. |
| B12 | Tags and loose ends: the remote tag `factory-ready` (internal), the local-only tags `archive/cleanup-public`, `probe-027-us1` and `probe-027-us2`, one stale stash entry from a November probe, and a second git remote with 4 tracking refs in the main checkout's configuration. | Leftovers. The README cites `v1-original`; keep it and `v1`. | Low. | Deleting tags, a stash entry and a remote. |

### C. After the running epic finishes

These touch the main checkout, the build system's branches, a file the epic is writing, or need
a heavy build on a machine that is busy building.

| # | What | Why, and the evidence | Risk | Yes needed |
|---|---|---|---|---|
| C1 | `git fetch --prune` in the main checkout. | 29 remote-tracking refs point at branches GitHub no longer has, mostly old merge-queue branches. | None once no epic is running. | No (routine), but not while the build system reads that checkout. |
| C2 | The build system's finished story branches: 47 on GitHub (45 with merged pull requests, 2 trial branches) and 48 local, plus one stale trial worktree. | Epics 073 to 092 are complete. | Low, but they are the build system's: ask its operator to remove them, as on 8 December. | Yes, through the build system's operator. |
| C3 | The 25 `archive/factory/*` branches on GitHub (24 local). | The build system keeps retired attempts here. Nine of the 25 are already contained in `main` or are the tip of a merged pull request. The other 16 are retired attempts that never merged; 6 of those are also kept as a closed pull request's last commit, and 10 exist nowhere else. They are the largest group left in the branch list after B1 and C2. | Medium. Ask the build system's operator whether they can live outside `refs/heads` (a namespace GitHub does not list), or be bundled and removed. | Yes. |
| C4 | Also `crates/scope-node/README.md:243`, "The console's Solve page…", which `crates/scope-node/tests/saturated_readme.rs:31` requires word for word. `crates/finder/README.md`: "Solve page" (`:865`), the removed sky survey (`:392`), "Imaging page" (14 times), and the owner's laptop as the example device (16 lines, `surface.local`). The same laptop is named in the page's own MCP note (`crates/finder/web/src/components/McpSection.tsx:31-32`). | Stale since 4 and 5 December; the laptop's name is the owner's, not the product's. | High if rushed. The epic is writing this file now, 44 test files read it, and the MCP note is pinned by `McpSection.test.tsx:43`, so changing it means editing a test. | Yes: a test edit needs the maintainer's approval. |
| C5 | A clean-clone check: clone to a fresh folder, build the page, run the simulator and open the page, build `scope-node`, and re-run `bench/cedar-compare`. | Nothing was built for this survey, so the first run was checked by reading the code and CI only. | None to the repository. It is a long build. | No. |
| C6 | Retake the three screenshots in `docs/images/`. | They show the top bar from before 4 December ("Setup", "Imaging", no page bar or status bar). | None. Needs a build. | No, as a pull request the maintainer reviews. |
| C7 | Carry out B4, and clear old build folders and logs from the operator's cache folder with its existing cleanup script, dry run first. | About 52 GB, 444 entries. Not visible to a visitor. | Low; the script refuses dirty worktrees and anything that is not a cargo target. | Yes (B4). |
| C8 | Take the machine timings out of the comments in `.config/nextest.toml:4-9,21`. | The owner's rule; the figures are also from 14 November. | Low, but it is the test gate's configuration. | Maintainer's review. |

### D. Leave alone

| What | Why |
|---|---|
| `specs/` | The build system builds from it and a spec's text is its record. Two broken links inside it are noted, not fixed. |
| `ergane.yaml`, `.github/`, `Cargo.toml`, `build.rs`, `operator/bounds.yaml` | The maintainer's files. For their attention only: `ergane.yaml:41-44,71-72,141-149` describes the build host (an out-of-memory incident, timings, its OS release), and `operator/bounds.yaml` names the owner 13 times. The build system reads `bounds.yaml` from `main` on GitHub, so it cannot move without a change there. |
| `factory/093-*` branches and worktrees, pull request #638 | The running epic. |
| Pull requests #606 and #607, their branches and worktrees | Open drafts (specs 080 and 090). |
| The held spec drafts: `specs/061-draft` with `probe/061`, and the three guided-session branches | Held by the maintainer, and local only: nothing on GitHub carries them. |
| `reference-solutions/`, `fixtures/` | The test oracle, owned through `CODEOWNERS`. Two stale passages are noted for the maintainer: `reference-solutions/docs/README.md:3,41` still lists a removed copy, and `fixtures/scope-node/README.md:5,94-95` names the wrong camera and field of view. |
| `GLOSSARY.md`, `DESIGN.md` at the root | 15 and 9 test files read them at these paths. `DESIGN.md` has four stale "Setup" lines (`:350,375,377,423`) that can be fixed in place once the epic, which also writes this file, has finished. |
| `.specify/` | A stock scaffold, but `memory/constitution.md` is the rulebook the build system gives every agent (`ergane.yaml:172`). |
| `docs/coverage.md`, `docs/quality.md`, `docs/audit-e2e-parity.md`, `scripts/` | Accurate, and CI and the scripts point at them. All 14 scripts are in use. |
| Git history | It keeps folders deleted from the tree. Rewriting it would break 638 pull request links, the merge queue and every clone. Not recommended; the private notes say what is there. |
| Tags `v1` and `v1-original` | The README cites the second. |

## Inventory

### Branches on GitHub (146)

| Class | Count | Last commit | Fully in `main`? |
|---|---|---|---|
| `main` | 1 | 12-20 | yes |
| Open pull requests: `spec/night-to-image` (#606), `spec/collimation-check` (#607) | 2 | 12-15, 12-17 | no, drafts |
| The running epic: `factory/093-reversal-and-doubted-aim/us1`, `us2` (#638) | 2 | 12-20 | no, live |
| Landed: the pull request merged by squash | 61 | 11-24 to 12-20 | yes, as a squash; none is an ancestor of `main` |
| Closed without merging: `proto/iterative-refine` (#94), `specs/030-038-imaging-drafts` (#238) | 2 | 10-18, 11-19 | no; the specs in #238 landed through later pull requests |
| No pull request | 6 | 11-14 to 12-08 | no; older drafts of specs that landed |
| The build system's finished story branches (`factory/073-*` to `factory/092-*`, two trial branches) | 47 | 12-04 to 12-20 | 45 yes, as squashes; 2 trials no |
| `archive/factory/*` | 25 | 10-30 to 12-11 | 9 yes, 16 no |

<details>
<summary>The 61 landed branches</summary>

`build/attestation-packets`, `build/console-dist-untracked`, `chore/deps-refresh-2026-11-24`,
`chore/impeccable-inter-ignore`, `chore/lockfile-refresh-2026-12-08`,
`chore/zip9-drop-paste-2026-12-08`, `ci/rust-test-shards`, `deps/pin-project-lite-unyank`,
`docs/2026-11-29-general-update`, `docs/reading-pages-design`, `docs/start-page-names-1212`,
`fix/flaky-push-and-slow-setup-solving`, `fix/page-mag-list-focus-2026-12-08`,
`operator/bounds-v1`, `research/imaging-scheduler`, `test/design-file-intent`;
`spec/image-holds-the-imaging-plan-reanchor`, `spec/imaging-plan`, `spec/imaging-plan-amend`,
`spec/imaging-plan-page`, `spec/imaging-plan-safety-and-endings`,
`spec/optics-reset-keeps-focus-record`, `spec/reversal-and-doubted-aim`; and under `specs/`:
`045-draft`, `050-draft` to `058-draft` (9), `059-flip`, `060-flip`, `062-flip`, `062-relaunch`,
`063-flip`, `063-us6-phone-fit`, `065-flip` to `068-flip` (4), `069-ergo`, `069-flip`,
`069-relaunch`, `069-relaunch2`, `070-fo`, `070-relaunch`, `071-flip`, `072-amend`, `072-flip`,
`073-draft`, `074-flip`, `074-go-back`, `075-attest`, `075-flip`, `076-attest`, `076-flip`,
`077-flip`, `077-fold-r3`.

</details>

### Local branches (197)

| Class | Count | Notes |
|---|---|---|
| `main`, this plan's branch | 2 | |
| Open pull requests: `spec/night-to-image`, `specs/090-draft` (#607 under another name) | 2 | |
| Held work: `specs/061-draft`, `probe/061`, `refine/guided-session-start`, `specs/062-064-guided`, `specs/062-stage2`, `claude/diy-autofocus-design-f733ba` | 6 | Local only. The guided-session branches hold a research note and drafts that are not on `main`. |
| Diagnosis for the running epic: `diag/n10`, `diag/n14` | 2 | Removable once 093 lands. |
| The running epic's story branches | 2 | The build system's. |
| The build system's finished story branches | 48 | The build system's. |
| `archive/factory/*` | 24 | The build system's. |
| Landed (pull request merged) | 27 | 7 exist only locally, under a draft name. |
| An ancestor of `main`: `specs/057-relaunch-anchors` | 1 | |
| Draft pull request closed: `specs/018`, `024`, `025`, `027`, `028`, `030-038-imaging-drafts`, `043-draft` | 7 | All of those specs are on `main`. |
| No pull request: `probe/*` (42), `replay/*` (12), `trial/*` (3), `bake/*` (2), `specs/*` drafts (17) | 76 | 11-14 to 12-19. Trial builds and replays from before 4 December, when trial builds stopped, and superseded drafts. |

### Worktrees (47)

Operator worktrees are under `~/.cache/plate-solver-op/`.

| Class | Count | Which |
|---|---|---|
| Live | 3 | The main checkout; the running epic's two story worktrees. |
| This plan's | 1 | Remove when this pull request is merged or closed. |
| Kept for open or held work | 14 | `spec-093` (the running epic's spec); `spec-collimation` (#607); `spec-night-to-image` (#606); `spec-061` and `probe-061` (held); `n10-diag` and `n14-diag` (each holds an untracked test folder the epic's diagnosis used); `judge-1218` and `walkthrough-1212` (each has an open question with the maintainer); `pi-src-b00b88be` (the source of the build now on the telescope); `spec-062-wt`, `spec-062-s2` and the `refine-guided-session-start` worktree (held guided-session work); the `diy-autofocus-design` worktree (a design note with uncommitted edits). |
| The build system's, stale | 1 | A trial worktree from 4 December. |
| Removable, with a yes | 28 | Landed specs: `amend-072`, `flip-060-wt`, `flip-070`, `relaunch-057`, `relaunch-070`, `imaging-drafts`, `spec-073`, `spec-074`, `spec-074-goback`, `spec-075`, `spec-075-attest`, `spec-076`, `spec-076-attest`, `spec-079-reanchor`, `spec-091`, `spec-092`, `spec-imaging-plan`, `spec-imaging-plan-amend`, `spec-imaging-plan-page`. Landed other work: `docs-design`, `research-imaging-scheduler`, `smallbugs-1207`. Older telescope builds: `pi-src-82608263`, `-88c61042`, `-a228e0c1`, `-e047c537`, `-ed652f26`, `-efe1f28e` (keep one as a rollback, the maintainer's pick). |

### Documents (43)

| Document | Verdict | Action |
|---|---|---|
| `README.md` | Partly stale | Rewritten here (A1) |
| `docs/README.md` | Accurate, one gap | A8 |
| `docs/guide/quick-start.md` | Partly stale: the Node claim | A2, done here |
| `docs/guide/console.md` | Partly stale: "the page is embedded", samples "on the start screen", two flags missing | A2, done here; the two flags with A11 |
| `docs/guide/scope-node.md` | Accurate; its service unit lacks a line the crate reference says an INDI finder camera needs | Add the line, with A11 |
| `docs/guide/first-night.md` | Accurate | A11 |
| `docs/console-tour.md` | Partly stale: no imaging plan block, no Track here | A7 |
| `docs/architecture.md` | Partly stale, minor | A7 |
| `docs/hardware.md` | Partly stale, three wrong lines | A3, done here |
| `docs/parts-list.md` | Partly stale | A3, done here |
| `docs/safety-and-security.md` | Partly stale: one paragraph | A4 |
| `docs/solver.md` | Accurate; the speed table cannot be reproduced from the benchmark's README | A10 |
| `docs/field/2026-11-13-first-light.md` | Accurate as history; the memory card line belongs to 20 November | Still open (see A3) |
| `docs/field/2026-11-20-driveway-track.md` | Accurate as history | none |
| `crates/scope-node/README.md` | Partly stale | A12 |
| `crates/finder/README.md` | Partly stale (spot-checked: 13 flags and 62 routes match the code) | C4 |
| `DESIGN.md` | Partly stale, minor; tests read it | Leave; fix four lines in place |
| `docs/DESIGN.md` | In use: the design checks read it for pages under `docs/` (the survey wrongly called it internal only) | Keep |
| `ENVIRONMENT.md` | Partly stale | A5 |
| `GLOSSARY.md` | Accurate (15 of 15 sampled terms match the code) | none |
| `PRODUCT.md` | Stale, and nothing links to it | A6 |
| `docs/coverage.md`, `docs/quality.md` | Accurate (2 documents) | none |
| `docs/audit-e2e-parity.md` | History, labelled as such | A8 |
| `docs/adr/0001` | Partly stale: says the console cannot run on the telescope's computer, which it now does | Add a dated note |
| `docs/adr/0002`, `0003` | Accurate (2 documents) | none |
| `.specify/` | Accurate; a stock scaffold plus the rulebook | Leave |
| `.impeccable/` | Partly stale: one dead brief | B5 |
| `operator/bounds.yaml` | Internal only; the owner's | Leave; explained in the README |
| `ergane.yaml`, `.github/` | The owner's | Leave |
| Root `proto/` | Stale duplicate, read by nothing | B5, removed in #642 |
| `scripts/` | Accurate; all in use | none |
| Tool configuration (`.gitignore`, `.config/nextest.toml`, `deny.toml` and four more) | Partly stale: dead entries, machine timings | B5, C8 |
| `fixtures/*/README.md` | Partly stale: `fixtures/scope-node/README.md` | Leave; noted for the maintainer |
| `crates/finder/THIRD_PARTY_NOTICES.md`, `data/README.md`, the page's fixture notes | Accurate | none |
| `openspec/` (69 files) | History; superseded by `specs/` | A9, B9 |
| `docs/plans/` (2) | History; one is cited by 19 specs, the other by nothing | A9 |
| `docs/research/` (6) | History; three notes have wrong or private lines | A9 |
| `docs/voice/` (9) | History of a design; not built | B10 |
| `bench/cedar-compare/` | Partly stale: machine details, a run from 18 October | A10, C5 |
| `reference-solutions/` README and `docs/` | Partly stale: lists a removed copy | Leave; noted for the maintainer |
| `docs/images/` (3) | Stale screenshots; all three are referenced | C6 |

## Order of work

1. Now: A1, A2 and A3 (this pull request).
2. The maintainer's decisions: B3 first, since it changes what a visitor sees most (B1 is done).
3. When the epic finishes: C1, C2, C5, C6, then B4 with C7.
4. The rest of A and B as documentation passes, one pull request per group, so each stays easy
   to review.
