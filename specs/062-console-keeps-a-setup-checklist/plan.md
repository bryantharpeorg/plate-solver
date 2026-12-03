# Implementation Plan: The Console Keeps a Setup Checklist

**Branch**: `062-console-keeps-a-setup-checklist` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: `specs/062-console-keeps-a-setup-checklist/spec.md`

## Summary

The console learns what kind of night it is and works out, from what it already holds, how
far setup has come. Sixteen stories, each merged on the one before (`depends_on_merged`) but
US13, on none, US14, on US5, and US15, on US14 and US12 (decision 8; spec.md § Work Graph):

- **US1** the finder camera's focus aid *holds* the automatic exposure and gain it found,
  through the scope link only, and gives them back however it ends.
- **US2** three of the finder camera's settings show their recommended values and whether
  they are overrides (`GET /api/overrides`); the tool's description and the README say
  what the aid holds.
- **US3** a new module, `finder::setup`, keeps the session kind and the **setup record**
  (`session.json`'s optional `setup` key) and answers `GET /api/setup`.
- **US4** the kind's steps in order: the equipment read from 071's status rows, the first
  solve judged.
- **US5** `finder_focus`, `improve_goto` and a failing first solve judged from the live
  solves and the second sync.
- **US6** `line_up`, `imaging_focus` and `darks_flats` judged from tonight's evidence.
- **US7** skip, keep, redo, and kept results from earlier nights re-opened by evidence.
- **US8** the switch that stops what holds the imaging camera's lease first, the two
  named resets, the README's section.
- **US9** three read-only MCP tools over the checklist and the overrides, and the MCP sim
  console every later MCP story's tests call.
- **US10** seven MCP tools that act through US2 to US8's route cores, and the README's
  paragraph for the ten.
- **US11** watch links, the server's instructions and `GET /api/activity`.
- **US12** warnings before a start.
- **US13** the pairing prompt that keeps the requested path (decision 5).
- **US14** the simulator's hands over HTTP: the finder camera's focuser, the ring screws and
  the light path.
- **US15** a power cycle the console sees, `--sim-visual` and `--sim-night`.
- **US16** the simulator's hands as sim-only MCP tools.

One rule runs through US3 to US8: **the checklist is computed on every read from the
observing session, the imaging state, 071's status and the setup record; what it reads
from a run-only view it records, and evidence against a kept result is recorded as a redo with its
reason.** Every part of the rig is judged once, by 071's status (its § Interplay with 062
and 063): the equipment step reads 071's rows and judges no part again. Nothing in this spec
decides a page layout: A2 draws this state.

## Technical Context

**Language/Version**: Rust (MSRV 1.96, the workspace's toolchain). No TypeScript changes.

**Primary Dependencies**: none new. No `Cargo.toml`, `Cargo.lock`, `package.json` or
`package-lock.json` change; rmcp 3.9.0 as locked (its `ToolRouter` adds with `+` and its
server info takes `with_instructions`).

**Storage**: `session.json` gains one optional key, `setup` (§ Interfaces, US3), written
only while a kind is set; the hold, the overrides' `auto_now`, the activity log and the
second sync's watch are run-only. `focus.json`, `relation.json` and the calibration
library are read as they are; US8's *Forget aim point* empties `relation.json`'s aim
readings through the imaging state.

**Testing**: `cargo nextest` in the `console`, `motion`, `mcp` and `cli` binaries, under
the `lint` and `test` gates. The page's Vitest and Playwright suites run under `test` and
pass unchanged: no story writes `crates/finder/web/`.

**Tonight**: from the last solar upper transit at the site at or before the read, the
instant the night's syncs expire at (`crates/finder/src/session.rs:1598-1619`), computed
as that function does: the transit of the read's UTC day, or of the day before when that
one is later than the read; the last 12 h without a site. The imaging focus step keeps
the focus record's own night (`crates/finder/src/imaging/focus.rs:221-223`).

**071's status**: `equipment` reads `finder::status::read(state, Viewer::default())` and
`StatusView::row` (071's FR-005; its plan's § Interfaces, `finder::status`): rows with a
`key`, a `state` (`up`, `look` or `down`) and `words`. 071 lands before this spec, so its
status is code at this spec's base, read here and never written (§ Prerequisites).

**Constraints**: no network, no hardware in any test; no `unsafe`; no new file under
`crates/finder/tests/support/`; nothing under `crates/finder/web/`.

**Scale/Scope**: sixteen stories, each under the size line by probe round 2's measure (US4,
US12 to US16) or round 1's per-file measures (§ Plan traps 2).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and the plate solver are untouched. Every number the checklist uses is a landed one: 032's 120″ outlier bound (`crates/finder/src/imaging/relation.rs:50`), the stale rule's 5 s (`crates/finder/src/pushto.rs:200`), the focus record's night, 054's verdicts and the solar transit of the night's model; the equipment step copies no line, reading 071's rows, which hold 053's field line (071's FR-013). Twilight's 18° is the definition of astronomical twilight. |
| II. Never weaken a gate | The only edits to existing tests are owner approvals 1, 5 and 7 (each as test, from, to, why) and each story's `mod` lines. 056's pinned tests pass unchanged (owner approval 6). No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` change. |
| III. Tests first, independent expectations | Oracles: the simulator's truth (its focuser, eyepiece pixel, light path, counts and true directions), the words FRs quote, today's refusals, 034's dark test, the recording's star frames, 032's relation, a low-precision Sun (Meeus, ch. 25) written in the test, and the route bodies the tools must equal. Time comes from paused tokio clocks and the simulator's virtual clock. Each story's tests fail on the story before it (§ What was run). |
| IV. Read the critical paths twice | None touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. `crates/scope-link`'s protocol is read, not changed. |
| V. Proven open source first | Looked for, in local sources only: **a setup checklist or readiness model** to adopt: none among the repository's `reference-solutions/` (tetra3, cedar-solve, cedar-detect: solving and detection only); the products the research note reviewed (`docs/research/2026-11-27-guided-session-start.md`: PiFinder, StarSense, ASIAIR, Seestar, N.I.N.A.) are applications whose checklists are their own code, read only for the owner's design (the plan's Q6, Q14′, Q15); the voice design's unbuilt `setup_next_step` (`docs/voice/02-tool-contracts.md:24`) is this spec's precedent. **Twilight and transit**: the console's own ephemeris (`crates/finder/src/ephemeris.rs`, the Sun and `Position::Daily`'s rising, transit and setting at an altitude), reused as the night's model uses it; no crate in either local cargo registry computes twilight (`chrono` 0.4 only keeps time). **HTML escaping and a safe redirect path**: `form_urlencoded` and `percent-encoding` are in `Cargo.lock` as transitive crates only; 056's decision 10 kept its own `form_field` rather than add a feature, and a four-character escape and FR-044's byte rule need none. **MCP**: rmcp as locked, its `ToolRouter` sum for the sim-only tools. Writing our own is chosen for the checklist because its rules are the owner's (Q16's table) over this console's own state; each part's state is 071's status, adopted, not judged again. |

## Project Structure

### Documentation (this feature)

```text
specs/062-console-keeps-a-setup-checklist/
├── spec.md
├── plan.md
└── tasks.md
```

### Source Code (repository root)

```text
crates/simulator/src/
├── optics.rs                                  # US14: Simulator::turn_ring_screws
├── mount.rs                                   # US15: SimMount::power_cycle_reported, resets
└── node.rs                                    # US15: SimNode::without_imaging
crates/finder/
├── README.md                                  # US2: the hold sentence; US8: ## Setup checklist;
│                                              # US10: the MCP paragraph; US14 to US16: the observer's hands
├── src/
│   ├── lib.rs                                 # US2: pub mod overrides; US3: pub mod setup;
│   │                                          # US11: pub mod activity
│   ├── link.rs                                # US2: LinkStatus::auto_now
│   ├── session.rs                             # US1: the hold; US2: auto_now; US3: the kind and
│   │                                          # the record; US5: live runs; US6: the aim's time;
│   │                                          # US8: forget centred
│   ├── finder_focus.rs                        # US1: no refusal, the hold
│   ├── overrides.rs                           # US2: new, with its route's core
│   ├── setup.rs                               # US3: new; US4 to US8: rules and route cores
│   │                                          # (US4 reads 071's status);
│   │                                          # US9: procedure; US15: FR-043's reason
│   ├── activity.rs                            # US11: new
│   ├── api.rs                                 # US2, US3: routes; US5: second sync's core and watch;
│   │                                          # US10: set_aim's core; US11: activity;
│   │                                          # US12: motion_refusal; US14 to US16: sim routes
│   ├── pairing.rs                             # US13: next, the one retry
│   ├── simulate.rs                            # US15: no imaging camera, night_start
│   ├── main.rs                                # US15: --sim-visual, --sim-night
│   ├── imaging/mod.rs                         # US6: Imaging::checklist_reads; US7: aim readings;
│   │                                          # US8: forget readings
│   ├── imaging/relation.rs                    # US8: Relation::forget_readings
│   └── mcp/tools.rs                           # US1: the session passed; US2: one description;
│                                              # US9: three read tools; US10: seven acting tools;
│                                              # US11: links, instructions, activity;
│                                              # US12: warnings; US16: sim tools
└── tests/
    ├── console/main.rs                        # US1 to US8, US13: mod lines
    ├── console/finder_focus_aid.rs            # US1: owner approval 1
    ├── console/finder_focus_hold.rs           # US1: new, the focus rig
    ├── console/overrides.rs                   # US2: new
    ├── console/setup_kind.rs                  # US3: new, the sim console
    ├── console/setup_steps.rs                 # US4: new
    ├── console/setup_live.rs                  # US5: new
    ├── console/setup_evidence.rs              # US6: new
    ├── console/setup_kept.rs                  # US7: new
    ├── console/setup_switch.rs                # US8: new
    ├── console/pairing_retry.rs               # US13: new
    ├── motion/main.rs                         # US5, US14, US15: mod lines
    ├── motion/setup_goto.rs                   # US5: new, the sim console
    ├── motion/sim_hands.rs                    # US14: new
    ├── motion/sim_power_cycle.rs              # US15: new
    ├── mcp/main.rs                            # US9 to US12, US16: mod lines
    ├── mcp/finder_focus.rs                    # US1, US2: owner approval 1
    ├── mcp/imaging_run.rs                     # US12: owner approval 5
    ├── mcp/setup_tools.rs                     # US9: new, the MCP sim console
    ├── mcp/setup_actions.rs                   # US10: new
    ├── mcp/watch_links.rs                     # US11: new
    ├── mcp/activity.rs                        # US11: new
    ├── mcp/advisory.rs                        # US12: new
    ├── mcp/sim_tools.rs                       # US16: new
    ├── cli/main.rs                            # US15: mod line
    └── cli/sim_flags.rs                       # US15: new
```

## Interfaces

Signatures are binding where given; private helpers are the builder's. Words in quotes are
copied exactly.

### US1: the hold

`crates/finder/src/session.rs`:

```rust
/// What the finder camera's focus aid holds while it runs (062 FR-001): each automatic
/// setting at the value it was using. Run-only: never written to `session.json`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize)]
pub struct Held {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exposure_ms: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gain: Option<f64>,
}
impl Session {
    /// Send the scope node these values as fixed, in place of the session's automatic
    /// ones, through the link's settings, a reconnection included.
    pub fn hold_camera(&self, held: Held);
    /// Send the session's own camera settings again.
    pub fn release_camera(&self);
    pub fn held_camera(&self) -> Option<Held>;
}
```

`Values` gains `held: Option<Held>`; `Values::link_config` builds `settings` from the
session's `camera_settings` with each **automatic** one replaced by `Fixed` at the held
value; a fixed one is never replaced, so an observer's change during the aid reaches the
node and ends the aid with today's words. `hold_camera` and `release_camera` call
`changes.send_replace(link_config())` (the link reconfigures; a reconnection pairs with
it; under `--simulate` the bridge in `crates/finder/src/simulate.rs` forwards it). The
view's `camera_settings`, `write_state` and `StoredSession` do not change.

`crates/finder/src/finder_focus.rs`: `FinderFocus::start(self: &Arc<Self>, link:
Option<Arc<LinkManager>>, session: Arc<Session>, clock: Arc<dyn Clock>) -> Result<FocusView,
Refusal>` in place of the `settings` argument; the automatic refusal
(`crates/finder/src/finder_focus.rs:395-403`) goes. At the start, for each of exposure and
gain automatic in `session.snapshot(..).camera_settings` (absent means both automatic),
the held value is the latest star frame's (`link.frames().borrow()`), or the first
frame's after the start when none has come; `hold_camera` is called before the run's
first raw frame is asked for. The run skips star frames only until the first whose
`settings` carry every held value (those before it were made before the hold reached the
node); from that frame on it compares every frame with today's change check (`:553-556`),
so a change of a held setting by the observer ends the run with today's words.
However the run ends (`stop`, a failure, the task's end, `Drop`), `release_camera` is
called once, and only for the run that held. The route and `set_finder_focus` pass
`state.session()`.

The focus rig's code (spec.md § User Scenarios) is US1's, in
`crates/finder/tests/console/finder_focus_hold.rs`: `pub struct Rig { pub app: Router, pub
sim: Simulator, pub node: Arc<SimNode> }`, `pub fn rig(folder: &Path, mount: bool) -> Rig`
(its session first holding the site and the scope node's address and token, as 051's rig
has them; `mount` false leaves out `connect_mount`) and `pub fn restart(sim: &Simulator,
node: &Arc<SimNode>, folder: &Path) -> Router`. 051's `rig_with_settings` is private, so
US1 builds its own as that one is built; later stories call these two and copy neither.

### US2: `auto_now`, the overrides and the words

`crates/finder/src/link.rs`:

```rust
/// The latest star frame's values made under automatic control (062 FR-004).
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct AutoNow {
    /// The exposure, in ms, of the latest star frame whose `settings` carry no exposure.
    pub exposure_ms: Option<f64>,
    /// The gain of the latest star frame whose `settings` carry no gain.
    pub gain: Option<f64>,
}
// LinkStatus gains `pub auto_now: AutoNow`, updated in `active()` for every frame before it
// is published. LinkStatus is not serialized; `NodeView` is unchanged.
```

`crates/finder/src/session.rs`: `pub fn auto_now(&self) -> crate::link::AutoNow`,
`LinkStatus::auto_now` as the session last received it.

`set_finder_focus`'s description (`crates/finder/src/mcp/tools.rs:1086`) loses "The finder
camera's exposure and gain must be fixed first, on Setup; a change of either ends the
run." and gains, in its place, "While it runs, the console holds an automatic exposure or
gain at the value it was using; a change made by the observer ends the run." Its "It
moves nothing and changes no setting" becomes "It moves nothing and changes no setting of
the observing session", and so does the README's at `crates/finder/README.md:195-196`.

The README's paragraph `crates/finder/README.md:1507-1511` becomes: "The aid holds the
finder camera's automatic exposure and gain while it runs, then returns them to automatic.
A run ends `failed` when the observer changes either during it: the scope node's automatic
exposure steps whenever the star count leaves 25 to 40, which turning the focuser does,
and the star count beside the reading means something only at one exposure."

`crates/finder/src/overrides.rs` (new, `pub mod overrides;` after `pub mod nudge;` in
`crates/finder/src/lib.rs`; `crate::overrides::routes()` merged in `console_routes` after
`crate::centre::routes()`):

```rust
pub const BY_FOCUS_AID: &str = "the finder camera's focus aid";
pub const SETTINGS: [&str; 3] = ["finder_camera.exposure_ms", "finder_camera.gain", "finder_camera.sigma"];
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Entry {
    pub setting: &'static str,
    /// A number, or "auto".
    pub value: serde_json::Value,
    pub recommended: serde_json::Value,   // "auto", "auto", 8
    #[serde(rename = "override")]
    pub is_override: bool,                // fixed exposure or gain; sigma other than 8
    #[serde(skip_serializing_if = "Option::is_none")]
    pub auto_now: Option<f64>,            // exposure and gain only, once a frame has come
}
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct HeldView { pub by: &'static str, #[serde(flatten)] pub held: Held }
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct OverridesView { pub overrides: Vec<Entry>, pub held: Option<HeldView> }
pub fn view(session: &Session, time: f64) -> OverridesView;
pub(crate) fn routes() -> Router<AppState>; // GET /api/overrides, DELETE /api/overrides/{setting}
```

`DELETE /api/overrides/{setting}` takes `SessionWrite` and calls `pub(crate) fn
clear(state: &AppState, setting: &str) -> Result<OverridesView, ApiError>` (§ Route cores),
which sets the setting to its recommended value through `api::edit_session`
(`camera_settings` `{"exposure_ms":"auto"}`, `{"gain":"auto"}` or `{"sigma":8}`) and answers
the view; an unknown setting answers 400 `unknown setting "<setting>"`.

### US3 and US4: the session kind, the setup record and the checklist

US3 writes every type below, the session's part and the routes `GET /api/setup` and `PUT
/api/setup/kind`, with `steps` empty, `next` null and `counts` `{"done":0,"of":0}` for
either kind; US4 lists and judges the steps (§ The steps' words and rules: `equipment` read
from 071's rows and `first_solve` judged, every other step not done with its `unavailable`
words as its reason)
and adds `POST /api/setup/steps/{id}` with `equipment`'s two actions.

`crates/finder/src/setup.rs` (new, `pub mod setup;` after `pub mod session;` in
`lib.rs`; `crate::setup::routes()` merged after the overrides' routes):

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind { Visual, Imaging }

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StepId { Equipment, FinderFocus, FirstSolve, ImproveGoto, ImagingFocus, LineUp, DarksFlats }

/// `session.json`'s `setup` key (FR-024). Every time is console Unix seconds.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Record {
    #[serde(default, skip_serializing_if = "Option::is_none")] pub kind: Option<Kind>,
    #[serde(default, skip_serializing_if = "Option::is_none")] pub kind_set_at: Option<f64>,
    /// The kind before the last switch, for FR-009's re-opening.
    #[serde(default, skip_serializing_if = "Option::is_none")] pub switched_from: Option<Kind>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")] pub push_to_only: bool,
    #[serde(default, skip_serializing_if = "Times::is_empty")] pub times: Times,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")] pub skips: BTreeMap<StepId, f64>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")] pub redos: BTreeMap<StepId, Redo>,
    /// The last *Start setup again*.
    #[serde(default, skip_serializing_if = "Option::is_none")] pub again_at: Option<f64>,
}
/// When each piece of evidence was made or first read; each absent until then.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Times {
    pub site: Option<f64>,          // the site set (US3)
    pub aim: Option<f64>,           // the aim point set: tapped, first measured or centred (US6)
    pub finder_focus: Option<f64>,  // a finder camera's focus aid ended stopped after a reading (US5)
    pub solving: Option<f64>,       // 30 s of live solves, FR-014's second way (US5)
    pub aligned: Option<f64>,       // the finder alignment read done (US6)
    pub imaging_focus: Option<f64>, // a verdict good or slightly_soft, or passed (US6)
}   // each field `#[serde(default, skip_serializing_if = "Option::is_none")]`
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Redo { pub at: f64, #[serde(default, skip_serializing_if = "Option::is_none")] pub reason: Option<String> }
```

The stored form, which a test may write by hand: `"setup": {"kind": "visual",
"kind_set_at": 1768269600.0, "times": {"site": 1768269600.0, "aim": 1768269700.0},
"skips": {"line_up": 1768528900.0}, "redos": {"line_up": {"at": 1768528900.0}}}`.

`crates/finder/src/session.rs`: `Values` gains `setup: setup::Record`; `StoredSession`
gains `#[serde(default, skip_serializing_if = "Option::is_none")] setup:
Option<setup::Record>`, written as `Some` only while `record.kind` is set, and read back
into `Values`. `SessionView` gains, after `field`, `#[serde(skip_serializing_if =
"Option::is_none")] pub session_kind: Option<setup::Kind>`. `Session::edit` records
`times.site` at its `time` when the edit sets a site and a kind is set.

```rust
impl Session {
    pub fn setup_record(&self) -> setup::Record;
    /// Change the record and persist it before committing, as `edit` does.
    pub fn update_setup<T>(&self, change: impl FnOnce(&mut setup::Record) -> T) -> Result<T, SessionError>;
}
```

`setup.rs`'s view and routes:

```rust
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Step {
    pub id: StepId,
    pub state: &'static str,            // "done", "not_done" or "skipped"
    pub reason: Option<String>,         // null when done
    pub unavailable: Option<String>,    // § The steps' words; equipment's is its reason, null when done
    #[serde(skip_serializing_if = "std::ops::Not::not")] pub optional: bool,
    #[serde(skip_serializing_if = "Option::is_none")] pub note: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")] pub check: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")] pub kept: Option<Kept>,
    #[serde(skip_serializing_if = "Option::is_none")] pub missing: Option<Vec<&'static str>>,
    #[serde(skip_serializing_if = "Option::is_none")] pub checks: Option<Vec<&'static str>>,
    #[serde(skip_serializing_if = "Option::is_none")] pub flats: Option<&'static str>, // "present" | "missing"
}
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Kept { pub what: &'static str, pub from: Option<f64> } // "site", "aim_point", "focus_record"
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Counts { pub done: usize, pub of: usize }
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Reset { pub what: &'static str, pub name: &'static str, pub clears: &'static str }
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct SetupView {
    #[serde(skip_serializing_if = "Option::is_none")] pub kind: Option<Kind>,
    #[serde(skip_serializing_if = "Option::is_none")] pub kind_set_at: Option<f64>,
    pub needs_kind: bool,
    pub simulated: bool,
    pub steps: Vec<Step>,
    pub next: Option<StepId>,
    pub counts: Counts,
    pub resets: Vec<Reset>,
}
/// The one computation the routes and the MCP tools read (FR-010). It reads the
/// session's snapshot and the imaging view one after the other, never one under the
/// other's lock (054's FR-009), and records what it reads from run-only views. From US4
/// it first awaits 071's `crate::status::read(state, crate::status::Viewer::default())`,
/// holding no guard across that await, and keeps the view for `equipment` and FR-025.
pub async fn checklist(state: &AppState) -> SetupView;
pub(crate) fn routes() -> Router<AppState>;
// GET /api/setup -> {"setup": SetupView}
// PUT /api/setup/kind {"kind", "stop"?} -> {"setup": SetupView} (SessionWrite)
// A bad body answers 400 with the JSON rejection's text, as `api::sim_json` makes it; a failed
// `session.json` write 500 with the storage error, as `PUT /api/session` answers it.
// POST /api/setup/steps/{id} {"action"} -> {"setup": SetupView} (SessionWrite)
```

`PUT /api/setup/kind` sets `kind`, and `kind_set_at` to now only when the kind changes (the
same kind keeps its time), with `switched_from` the kind before when there was one; it
accepts `stop` from US3 on and, until US8, ignores it. In US4, `POST
/api/setup/steps/equipment` takes `{"action":"push_to_only"}` and `{"action":"with_mount"}`
(which clears it); every other step or action answers 400 until US7 (`unknown action
"<action>" for <step>`; an unknown step `unknown step "<id>"`). `push_to_only` is cleared
when the checklist reads 071's `mount` row `up` (071's change 7).

`resets` lists, in this order: `{"what":"setup","name":"Start setup again","clears":"Re-opens
every step. Clears nothing."}`, `{"what":"aim_point","name":"Forget aim point","clears":"Clears
the aim point and its aim readings."}`, `{"what":"night","name":"Reset night's
model","clears":"Clears tonight's syncs, zero points and base tilt."}` and
`{"what":"fixed","name":"Reset fixed terms","clears":"Clears the mount's fixed terms and
backlash."}`; the last two are today's `POST /api/model/reset`.

### The steps' words and rules (US4 to US8, US15)

| Step | Kinds | `unavailable` | Done when (tonight, after `again_at`) | Reasons, notes, checks |
|---|---|---|---|---|
| `equipment` | both | its reason; null once done | 071's rows, `status.row(key)` (071's FR-005), read at every read and recorded nowhere: `site` and `star_database` `up`; `scope_node`, `mount` (or `push_to_only`) and, imaging only, `imaging_camera` present and not `down` | `missing` the keys not met, in order `site`, `scope_node`, `star_database`, `mount`, `imaging_camera`; the reason the first's row's `words`, or for an absent row: `star_database` (no star frame yet) the `finder_camera` row's words; `mount` (no mount described) "No mount answers: 12 V before USB, or choose push-to only"; `imaging_camera` (imaging view `off`, `no_service` or `no_camera`) "Turn the imaging camera on before INDI starts". No reason of this spec's own for a row 071 gives, and no copy of 053's field line: the star database's row is it. `checks` visual `["Covers off", "Level the base", "12 V before USB"]`, imaging the same and "Imaging camera on before INDI starts". 071's `scope_node` row is `up` whenever the node is connected, so a simulated node, paired privately, passes. `kept` `{"what":"site","from":times.site}` while the site was set before tonight (null with no time): US4 emits it; FR-021's `keep` and `redo` are US7's. |
| `finder_focus` | both | "Solves may fail." | `times.finder_focus` or `times.solving` tonight | note "Good enough · focus anyway?" when done by `solving` alone |
| `first_solve` | both | "No push-to; no GoTo." | a sync in the night's model made after `again_at`; with `push_to_only`, a live pointing tonight, note "Push-to only". Never kept | while `sync_needed`: reason "The mount was power-cycled: sync again first" (US15, FR-043); else while FR-025 holds: "Solves failing · " and each override "<exposure\|gain\|σ> is your <value>, recommended <recommended>", joined by " · " (US5) |
| `improve_goto` | both, not with `push_to_only` | "GoTos land a few degrees off before they correct." | the night's model holds a base tilt (`model.base_tilt`) | after a second sync this console started ends `failed` or `halted`: "The second sync failed: <reason>" or "The second sync was halted: <reason>", until another starts (US5) |
| `imaging_focus` | imaging | "The imaging run's focus check will pause." | the imaging aid's view (an aid or a focus check) started tonight, after the switch into imaging, with verdict `good` or `slightly_soft`, or the record passed through focus tonight; kept from the record's earlier part, `kept.from` its `at` | `clearly_out` tonight: reason "Focus judged clearly_out tonight" and a redo with it; `focus_left`: reason "the focus aid could not put the imaging camera's settings back: " and its words; note "Read with Track off: judged without its altitude" while tonight's part has no `alt_deg` |
| `line_up` | both | "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target." | visual: a tapped aim point with `times.aim` tonight; imaging: `times.aligned` and a measured aim point with `times.aim`, both tonight; either kind: kept (an aim point from before tonight, `kept.from` `times.aim` or null) | into imaging with a tapped aim tonight: done, note "Kept from the eyepiece; the first imaging solve or centring will refine it"; into visual with a measured aim point, or a kept tapped one: done, check "Is the star centred in the eyepiece?"; a measured kept aim point and an aim reading tonight over 120″ from it: a redo with reason "The aim reading of imaging frame <frame_id> is <n>″ from the kept aim point" (n whole arcseconds) |
| `darks_flats` | imaging, optional | "Subs stack uncalibrated." | `Library::select` of a key built from the imaging camera and its settings in force finds a dark: the key as `FrameKey::from_view` (`crates/finder/src/imaging/calibration/library.rs:171-191`) builds it, but from `view.settings` in place of the saved frame (width, height and origin the region's over the binning, `bits` and `bayer` the camera's, `set_temp_c` only while the cooler is on, `temp_c` from `view.status`) | `flats` `present` or `missing`, only once done |

A step not done with no reason of its own has its `unavailable` words as its `reason`; a
skipped one too. Every step but `equipment` carries its `unavailable` words, done or not.
`again_at` counts only when it is tonight, and a kept result stays done after *Start setup
again* (FR-023 clears no result). The aim reading's `n` is rounded to whole arcseconds. `next` is the first step neither done nor skipped; `counts.of` the
listed steps not optional, `counts.done` those of them done. With no kind, `steps` is
empty, `next` null, `needs_kind` true and `counts` `{"done":0,"of":0}`.

### US5 and US6: the evidence

US5 writes the live runs, `times.finder_focus` and `times.solving`, the second sync's watch
and FR-025's reason, and judges `finder_focus`, `improve_goto` and `first_solve`'s failing
reason; US6 writes the aim point's time, `times.aligned`, `times.imaging_focus` and the
imaging reads, and judges `imaging_focus`, `line_up` and `darks_flats`.

- `session.rs` (US6): `set_aim(Some(..))`, the measured aim point applied (`set_measured_aim`
  with Track off, the held one applied in `record_exposed_pointing`) and a centring's aim
  point (`crates/finder/src/session.rs:1815`) record `times.aim` at their time while a
  kind is set, the measured one only when no measured aim point was in force before it (a
  tap or none): an aim reading that refines a measured aim point keeps its time, so a kept
  one refined tonight stays kept; `set_aim(None)` clears it. (US5:) `receive_live_frame`
  keeps two run-only instants: `solving_since`, the first report since which every report found a live
  pointing at most 5 s old (`crates/finder/src/pushto.rs:200`'s rule), and
  `failing_since`, the first since which none did; each is reset when the other rule
  breaks. `pub fn live_runs(&self) -> (Option<f64>, Option<f64>)` answers both.
- `setup.rs` records what it reads (one rule): an imaging aid or check, started tonight,
  with verdict `good` or `slightly_soft` (`times.imaging_focus`, its `since`); the finder
  camera's focus aid `ended` `stopped` with `readings` at least 1 and `since` tonight
  (`times.finder_focus`, now); `solving_since` 30 s or more before now (`times.solving`,
  `solving_since + 30`); the finder alignment's view `last.done` true with `since` tonight
  (`times.aligned`, now); a `clearly_out` verdict tonight after the step's last evidence
  (a redo of `imaging_focus` with its reason, `at` the aid's or check's `since`).
- `api.rs` (US5): `AppState` gains `pub(crate) second_sync: Arc<Mutex<setup::SecondSync>>`
  (run-only; `SecondSync { reason: Option<String>, watch: Option<JoinHandle<()>> }`). The
  page's `second_sync` handler becomes a call of `pub(crate) async fn
  start_second_sync(state: &AppState, by: &'static str) -> Result<(), ApiError>` (§ Route
  cores): `start_motion(state, by, "second_sync", ..)` as today, then, once the start
  succeeds, it aborts the earlier watch, clears the
  reason and spawns a task that reads the GoTo's progress (`crates/finder/src/goto.rs:818`)
  every second until a state `done`, `failed` or `halted`, keeps "The second sync failed:
  <reason>" or "The second sync was halted: <reason>" (`crates/finder/src/goto.rs:680-698`)
  for the last two, and ends, so a later GoTo is never read as the second sync.
- `imaging/mod.rs` (US6): `pub(crate) fn checklist_reads(&self) -> ChecklistReads` with
  `focus_left: Option<String>` (`Imaging::focus_left`) and `focus_passed: bool`, the focus
  record's `passed` (`crates/finder/src/imaging/focus.rs:306-308`) read from its file as
  saved (`focus::Kept::new(root.join("focus.json"))`, `describe` the camera, then
  `record(now, scale).passed`), since the record keeps its parts private and saves on every
  change. US7 adds `aim_readings: Vec<relation::AimReading>`, the held and the set-aside
  readings of `relation::load(root.join("relation.json"), camera)`, oldest first (an unread
  field fails `-D warnings`, so it is not added before its reader).
- FR-025's guard, "while star frames arrive", is 071's `finder_camera` row not `down` (its
  FR-007), read from the checklist's status view. FR-025's override reason: overrides from
  `overrides::view`; the exposure's value and
  recommendation in ms (`1000 ms`), the recommendation `auto_now` when known, else
  "automatic"; numbers as Rust's `{}` writes an `f64`; with no override, "Solves failing"
  alone.

### US7 and US8: skip, keep, redo, the switch and the resets

US7 writes `skip`, `unskip`, `keep` and `redo`, the kept results' re-opening,
`ChecklistReads::aim_readings` and `POST /api/setup/reset` for `{"what":"setup"}` alone (its
core `reset` and body `ResetAsk`, in `setup::routes()`), since US7-S1 posts it; US8 the switch,
the `aim_point` reset and the README's section. Until US8, `reset` answers every other `what`
400 `unknown reset "<what>"`, and US7's tests assert nothing about `aim_point` (US8 makes it
work; a refusal pinned there would be US8's to undo). US7 edits US4's
`crates/finder/tests/console/setup_steps.rs:367` as owner approval 7 words it, and nothing else
there.

A checklist read writes only the times and redos this plan names: it never prunes or rewrites
`skips` or `redos` from before `again_at`, so `crates/finder/tests/console/setup_kind.rs:174` and
`:201`, which compare `session.json` byte for byte, pass unchanged. A switch of kind writes only
`kind`, `kind_set_at` and `switched_from`; FR-009's notes and checks are read-side and were
built with US6 (`crates/finder/src/setup.rs:447-466`), so US8-S2's test may pass before US8.
US7-S3's console that starts three days before `live::START` is US7's own builder in
`setup_kept.rs`; `setup_kind::sim_console` keeps its fixed start, and this is not a copy of it.

- `POST /api/setup/steps/{id}` takes `skip` and `unskip` (tonight's skip mark, any step),
  `redo` (a step with a kept result: a redo with no reason) and `keep` (takes away a
  redo with no reason). `keep` or `redo` on a step with nothing kept answers 409 `nothing
  is kept for <id>`; `keep` on a redo with a reason answers 409 `only tonight's result
  closes <id> now`; `keep` on a kept result with no redo answers the checklist and changes
  nothing. `equipment`'s kept result is the site: its redo needs the site set tonight, and
  until then `missing` holds `site` with the reason "Set the site again on Start" (FR-021).
  An evidence re-open (decision 2) is that redo with a reason, and a
  redo is met by evidence later than its `at`.
- `PUT /api/setup/kind` with a kind other than the one set, while `Imaging::holder()` is
  `the imaging run`, `the stack`, `the focus aid` or `the finder alignment`, answers 409
  `{"error": "<holder> is running: switch with stop true to stop it", "running":
  ["<holder>"]}` (the handler answers `axum::response::Response`, since the body has a key
  `ApiError` lacks and a large `Err` trips clippy's `result_large_err`); with `stop` true it stops that holder first (`Runner::stop`, which saves
  its stack; `Stacker::stop`, which waits for its files; `Imaging::focus_stop`;
  `Imaging::align_stop`), then switches. A set of darks or flats, the finder camera's
  focus aid, 057's centring and 058's preview frames are not asked about.
- `POST /api/setup/reset` `{"what":"setup"}` clears `skips` and `redos` and sets
  `again_at`; `{"what":"aim_point"}` calls `Session::set_aim(None, ..)`,
  `Imaging::forget_aim_readings()` (new: calls `Relation::forget_readings(&mut self)`, new in
  `crates/finder/src/imaging/relation.rs`, which empties the window, held and set aside, and
  saves `relation.json`; the window is private, `crates/finder/src/imaging/relation.rs:585`) and `Session::forget_centred()` (new: drops a running Track's
  `centred`). Each answers the checklist; any other `what` 400 `unknown reset "<what>"`.
- README (US8): `## Setup checklist` after `## Planets` and before `## Simulated night and live
  stream`, FR-026's six sentences, one for each of `GET /api/setup`, `PUT /api/setup/kind`, `POST
  /api/setup/steps/{id}`, `POST /api/setup/reset`, `GET /api/overrides` and `DELETE
  /api/overrides/{setting}`.

### Route cores (US2 to US8, for US10; US14 and US15, for US16)

Every route an acting tool passes through is a thin handler over a `pub(crate)` core,
written by the story that writes the route, so the tool answers with the route's own words
and US10 adds tools, not refactors (probe round 1: that refactor, done in the MCP story,
cost about 6 KB of its diff):

- US2, `overrides.rs`: `pub(crate) fn clear(state: &AppState, setting: &str) ->
  Result<OverridesView, ApiError>`.
- US3, `setup.rs`: `pub(crate) async fn set_kind(state: &AppState, edit: KindEdit) ->
  Result<SetupView, (ApiError, Option<&'static str>)>`, the holder `Some` only from US8 on,
  with the body `pub(crate) struct KindEdit { kind: Kind, #[serde(default)] stop: bool }`
  (`deny_unknown_fields`).
- US4, `setup.rs`: `pub(crate) async fn act(state: &AppState, id: &str, action: &str) ->
  Result<SetupView, ApiError>`, which US7 extends.
- US5, `api.rs`: `start_second_sync` (§ US5 and US6).
- US7, `setup.rs`: `pub(crate) async fn reset(state: &AppState, what: &str) ->
  Result<SetupView, ApiError>`, with the body `pub(crate) struct ResetAsk { pub(crate) what:
  String }`, `setup` alone; US8 adds `aim_point`.
- US14 and US15, `api.rs`: the sim routes' cores, `set_finder_focus`, `turn_screws`,
  `set_light` and `power_cycle`, each answering its route's body (§ US14, § US15); US16
  adds the cores of the two sim routes that exist today (§ US16).

### US9: the read tools and the MCP sim console

In `crates/finder/src/mcp/tools.rs`, after `get_imaging_run`, each with `read_only_hint`
and the route's body as `structuredContent`: `setup_status` (`{"setup": …}` as `GET
/api/setup`), `setup_next_step` and `get_overrides` (`overrides::view`, as `GET
/api/overrides`); and `fn host(context) -> String`, the request's own `Host`
(`context.extensions`' `Parts`, as `stop_result` reads them), which US11's links read too.
`setup_next_step` answers `{"next": null}` or `{"next": {"step": <the step as setup_status
gives it>, "do": [...], "hands": bool, "page": "http://<Host><path>"}}`, from `pub fn
procedure(id: StepId, kind: Kind) -> (&'static [&'static str], bool, &'static str)` in
`setup.rs`:

| Step | `do` | `hands` | path |
|---|---|---|---|
| `equipment` | `["set_session"]` | true | `/setup` |
| `finder_focus` | `["set_finder_focus"]` | true | `/tools` |
| `first_solve` | `["get_pointing"]` | false | `/` |
| `improve_goto` | `["start_second_sync"]` | false | `/setup` |
| `imaging_focus` | `["set_focus_aid"]` | true | `/imaging` |
| `line_up` visual | `["set_aim_point"]` | true | `/setup` |
| `line_up` imaging | `["set_finder_alignment"]` | true | `/tools` |
| `darks_flats` | `["take_darks", "take_flats"]` | false | `/imaging` |

The descriptions, copied exactly:

- `setup_status`: "Read the setup checklist, as GET /api/setup does: the session kind, its
  steps in order, each with its state (done, not_done or skipped), reason, what is
  unavailable without it and any result kept from an earlier night, the next step, the
  counts and the named resets. With no kind set it lists no steps and needs_kind is true."
- `setup_next_step`: "Read the setup checklist's next step: step, as setup_status gives it;
  do, the tools that start its procedure; hands, true when the observer's hands are needed,
  then point the observer to page, the link to the console's page for it. next is null when
  every step is done or skipped, or no kind is set."
- `get_overrides`: "Read the finder camera's exposure, gain and sigma, each with its
  recommended value, whether it is an override and, for the exposure and gain, auto_now, the
  value the automatic control last used; and held, what the finder camera's focus aid holds
  while it runs; as GET /api/overrides does."

**The MCP sim console** (062-R59): `crates/finder/tests/mcp/setup_tools.rs` holds it for
every MCP story of this spec: `pub struct Console { pub app: Router, pub state: AppState }`,
`pub async fn console(folder: &Path) -> Console` (spec.md § User Scenarios' sim console, its
`session.json` holding the site and `M42`, `with_imaging_run()` included), and `pub` methods
`route` and `ok` (a route's status and body; the body, asserting 200), `call_at(host, name,
arguments)` (the JSON-RPC `result`, its request's one `Host` the given one), `tool` (a
successful call's `structuredContent`), `until(path, check)` (the route read every 100 ms
until `check`, within 300 s) and `same(name, arguments, method, path, body)` (route, tool,
route until the two route reads agree, then the tool's `structuredContent` equal to the
route's body). Later stories call these, copy none, and write what more they need in their
own files: a call log through `state.clone().with_call_log(..)` and `support::app`, as
`crates/finder/tests/mcp/motion.rs:492-493` builds one.

### US10: the acting tools

In `crates/finder/src/mcp/tools.rs`, after US9's three, seven tools, each calling its
route's core (§ Route cores), so its answer and its refusal are the route's:
`set_session_kind` (`kind`, `stop`?: the arguments parsed as `setup::KindEdit` with
`api::sim_json`, then `setup::set_kind`; `{"setup": …}`), `set_setup_step` (`step`,
`action`: `setup::act`), `reset_setup` (`what`: `setup::ResetAsk`, then `setup::reset`),
`set_override` (`setting`, `value`: the edit `{"camera_settings": {<exposure_ms, gain or
sigma>: value}}` parsed as `PUT /api/session` parses it, then `api::edit_session`; it answers
the observing session as that route does (062-R49), an unknown setting `unknown setting
"<setting>"`), `clear_override` (`setting`: `overrides::clear`, the overrides view; no copy
of its setting map, 062-R50), `set_aim_point` (`frame_id`, `x`, `y`: `api::aim_tap(state,
frame_id, x, y)`, `set_aim`'s core made `pub(crate)` here with `AimTap`; the observing
session) and `start_second_sync` (`limit_move`, then `api::start_second_sync(state, "mcp")`,
the call logged with `log_call` as `goto_target`'s is; `{"started": true}`).

Two consequences, both intended (062-R57): `start_motion` is passed `second_sync`, the page
route's name, so 055's FR-008 refuses it while a direct axis move runs with no new name in
`start_motion`'s list (`crates/finder/src/api.rs:1028-1042`), and the page's note reads "Moved
by an MCP client · second_sync"; and `set_setup_step`, `set_override` and `clear_override`
take typed arguments (`Parameters`), so a missing key or a wrong type answers JSON-RPC
invalid params as every typed tool does today, while a well-formed call the route refuses (an
unknown step, setting or value) is a tool error with the route's words.

The descriptions, copied exactly (062-R56):

- `set_session_kind`: "Set the session kind, visual or imaging, as PUT /api/setup/kind does,
  and answer the setup checklist. It clears nothing. A switch while an imaging run, a stack,
  the focus aid or the finder alignment runs is refused, naming it, until called again with
  stop true, which stops it first, the run saving its stack."
- `set_setup_step`: "Act on one step of the setup checklist, as POST /api/setup/steps/{id}
  does: skip or unskip it; keep or redo a result kept from an earlier night; on equipment,
  push_to_only or with_mount. Answers the setup checklist."
- `reset_setup`: "Reset by name, as POST /api/setup/reset does: what setup, Start setup
  again, re-opens every step and clears nothing; what aim_point, Forget aim point, clears the
  aim point and its aim readings. Answers the setup checklist."
- `set_override`: "Set one of the finder camera's settings as an override, as PUT
  /api/session's camera_settings does: setting finder_camera.exposure_ms, finder_camera.gain
  or finder_camera.sigma, value a number, or auto for the exposure or gain. Answers the
  observing session."
- `clear_override`: "Return one of the finder camera's settings to its recommended value, as
  DELETE /api/overrides/{setting} does: setting finder_camera.exposure_ms, finder_camera.gain
  or finder_camera.sigma. Answers the overrides as get_overrides does."
- `set_aim_point`: "Set the aim point as the page's tap does, as POST /api/aim does:
  frame_id, a star frame whose preview the console still holds, such as get_pointing's
  frame_id (while the call answers that the console no longer holds that frame, read
  get_pointing again and call again), and x and y, a pixel of the finder camera's frame; the aim point becomes the star in that preview nearest it, within 10
  pixels. Centre a bright star in the eyepiece first. Answers the observing session."
- `start_second_sync`: "Move a real telescope to a spot a quarter turn or more round on the
  azimuth axis from tonight's syncs and solve once there, as POST /api/model/second-sync
  does, through the console's guarded GoTo, so the pointing model can fit the base tilt.
  Needs tonight's first sync. It is rate-limited and logged, and answers at once with started
  true."

README (062-R51): one paragraph, "The setup checklist has ten tools:", then one `- `
entry per tool, after the planets' paragraph (`crates/finder/README.md:229-232`) and just
before `### MCP under WSL2` (`crates/finder/README.md:234`).

The public docs (071's change 9, as its FR-022 counts its one): each count of MCP tools ten
more than it says at US10's base (40 with 071 landed, so 50), the sim-only tools not counted:
`README.md`'s `- **MCP.** <n> tools let`; `docs/architecture.md`'s `with <n> tools.` and `all
<n> MCP tools`; `docs/guide/quick-start.md`'s `with <n> tools for pointing, the mount, the`,
its list ending `, the status and the setup checklist.` in place of `and the status.`; and
`docs/guide/console.md`'s `The <n> tools fall into four groups:`, which becomes `The <n + 10>
tools fall into five groups:`, with the row ``| Setup checklist (10) | `setup_status`,
`setup_next_step`, `get_overrides`, `set_session_kind`, `set_setup_step`, `reset_setup`,
`set_override`, `clear_override`, `set_aim_point`, `start_second_sync` |`` after `Imaging`'s.
No test reads a count.

### US11: watch links, instructions, activity

- **One hook after every call**: `ServerHandler::call_tool` calls `self.tool_router` and
  then, for a result that is neither an error nor `started` false, adds the Watch block and
  records the activity (probe round 1 built it so).
- **Watch links**: a second content block `Watch: http://<Host><path> · <hint>`, `<Host>`
  from US9's `host`: `goto_target` `/` "the GoTo on the page"; `set_tracking` on `/` "Track
  on the page"; `start_second_sync` `/` "the second sync"; `start_imaging_run` `/imaging`
  "the imaging run and its stack"; `set_focus_aid` on `/imaging` "the focus aid" (a focus
  check, `on` and `check` true, among them); `centre` `/imaging` "the centring on the imaging
  camera"; `set_finder_focus` on `/tools` "the finder camera's focus aid";
  `set_finder_alignment` on `/tools` "the finder alignment". `structuredContent` and the
  first block are unchanged; `start_imaging_run`'s first block is its `run` field alone, as
  today's `field_result` answers (062-R62).
- **Instructions**: `get_info` adds `with_instructions` of FR-030's four sentences joined by
  one space.
- **Activity**: `crates/finder/src/activity.rs` (new, `pub mod activity;`), `AppState`'s
  `pub(crate) activity: Arc<Mutex<activity::Log>>`, `GET /api/activity` (merged after the
  setup routes) → `{"activity": [{"seq", "tool", "words", "target"?, "at", "watch"?}]}`,
  the last 8 oldest first, `seq` from 1. Every tool that is not read-only records its
  success but `take_preview_frame`; a refusal or a warnings answer records nothing
  (062-R64). Words per FR-033; `<target>` the session target's `messier`, else its `id`,
  as `crates/finder/src/session.rs:1053` and `crates/finder/src/imaging/run/console.rs:131`
  name it (062-R61); a stop (`on` false) "used <tool>", but `set_tracking` off "turned Track
  off"; a `set_target` that clears the target "used set_target".
- **Its tests' helpers** (062-R59): `crates/finder/tests/mcp/watch_links.rs` adds `pub`
  functions on US9's console that `activity.rs` and US12's `advisory.rs` call: the imaging
  camera `ready` and tonight's first sync; the page's stop with the mount at rest and the
  move limit's second past; an imaging frame taken and solved through the page
  (`POST /api/imaging/frame`, then `POST /api/imaging/solve`); and MCP `centre` after 30 s of
  Track and such a frame, taken again on the next frame up to five times while refused "the
  telescope moved after imaging frame <n>".

### US12: warnings

- **Warnings** (FR-031, FR-032): `start_imaging_run`, `goto_target` and `set_tracking` (on)
  take `anyway` (a bool, default false). `ImagingRunArguments` and `TrackingArguments` gain
  it, skipped when serialized while false, and `goto_target` gains a schema-only
  `GotoArguments { anyway: Option<bool> }` so a client can learn it (062-R67); it is removed
  before `RunRequest` is parsed. A value other than true or false: `start_imaging_run` and
  `goto_target`, which read their arguments as an object, answer the tool error "anyway must
  be true or false"; `set_tracking`'s typed arguments answer invalid params, as for its `on`
  today. While a kind is set and `anyway` is not true, after the hard guards (`limit_move`,
  then `goto_refusal` as `GET /api/session` answers it and `start_motion`'s three refusals
  through `pub(crate) fn motion_refusal(state, by, tool) -> Option<ApiError>`, split out of
  `start_motion` in `api.rs`, which still calls it; 067's page-only refusal of a second sync
  while Track is on, `crates/finder/src/api.rs:1011-1013`, may stay in `start_motion` or join
  `motion_refusal`, since no MCP call meets it), a step `not_done` among
  `imaging_focus`, `line_up` and `darks_flats` (`start_imaging_run`) or `line_up`
  (`goto_target`, `set_tracking`) answers `{"started": false, "warnings": [{"step", "words":
  <its reason>, "unavailable"}]}` as `structuredContent`, starts nothing and is not logged as
  a move. A skipped step is not warned (062-R65). When a hard guard would refuse, no warning
  is answered: the start goes on as today and refuses with its own words, which may differ
  from `goto_refusal`'s (062-R66). `start_imaging_run`'s description gains FR-031's
  sentence at its end, after one space.

### US13: the pairing prompt

- **The pairing prompt** (`crates/finder/src/pairing.rs`): `fn console_path(text: &str) ->
  bool`: true when `text` starts with one `/`, its next character is neither `/` nor `\`,
  it holds no `\`, and every byte is `0x21..=0x7e`. Every prompt the gate's `refusal`
  answers for a path outside `/api/` (401 or 429) carries the request's path and query,
  `pair_retry=1` taken out (the parameter removed with its `&` or `?`), as `next`,
  HTML-escaped (`&`, `<`, `>`, `"`); the 401 for a request that presents no token also
  carries, when `console_path(next)` and the query held no `pair_retry=1`, `<meta
  http-equiv="refresh" content="0;url=<next with pair_retry=1 added after ? or &>">`
  (escaped) in `<head>`; a wrong cookie's 401 and the 429 carry none (062-R68).
  `prompt_html(message, next: Option<&str>, retry: bool)`; `GET /pair` calls it with `None,
  false` and is unchanged. `POST /pair` reads `next` with `form_field` and answers `Location:
  <next>` when `console_path(next)`, else `/`; its wrong-token and limited prompts carry that
  `next` when `console_path(next)`, with no refresh.

### US14: the observer's hands over HTTP

- `crates/simulator/src/optics.rs`: `Simulator::turn_ring_screws(&self, eyepiece_px: (f64,
  f64))`: the eyepiece's true direction before, `set_optics` with the new pixel, then the
  camera re-pointed so the eyepiece points where it did (within 1″), the mount's counts
  untouched.
- `crates/finder/src/api.rs`, only under `--simulate`, beside `/api/sim/focus`
  (`crates/finder/src/api.rs:666-679`): `GET`/`POST /api/sim/finder-focus` `{"focus_error"}`
  (−100 to 100, else 400 "focus_error must be a number from -100 to 100"), `GET`/`POST
  /api/sim/ring-screws` `{"eyepiece_px":{"x","y"}}` (finite, else 400 "eyepiece_px must be a
  finite pixel") and `GET`/`POST /api/sim/light-path` `{"cover": bool, "flat_panel": null |
  {"electrons_per_s", "colour": [r, g, b]}}` (keeping `corner_light` and `dust`; a panel value
  not finite or below 0, 400 "flat_panel needs electrons_per_s and colour, finite and not
  negative"); each with `SessionWrite` and `sim_json`, each `POST` a thin handler over a
  `pub(crate)` core answering the route's body, `set_finder_focus`, `turn_screws` and
  `set_light`, which US16's tools call.
- README: `### The observer's hands` at the end of `## Simulated night and live stream`, just
  before `## Drawn sky on the real mount` (`crates/finder/README.md:861`), describing FR-035
  to FR-037.
- Tests: `crates/finder/tests/motion/sim_hands.rs`, on US5's `crate::setup_goto::sim_console`
  (spec.md § User Scenarios), the simulator from its `state.simulator()`.

### US15: the power cycle, `--sim-visual` and `--sim-night`

- `crates/simulator`: `SimMount::power_cycle_reported(&self)`: `power_cycle` and one more
  reset, which `SimMount`'s `Mount::resets` then answers; `SimNode::without_imaging(simulator,
  token, initial)`: `new` without `with_imaging`, so the node answers "no imaging camera".
- `crates/finder/src/api.rs`, only under `--simulate`, in the same block: `POST
  /api/sim/mount/power-cycle` → `{"counts":[az, alt]}`, a handler over `pub(crate) async fn
  power_cycle(state: &AppState) -> Result<Value, ApiError>`, which US16's tool calls:
  `power_cycle_reported` on the simulator's mount (409 "no mount is connected" without one),
  then each axis's count read back through the scope link, the link's mount client and its
  `axis_state`, as `get_axis_state` reads them (`crates/finder/src/mcp/tools.rs:416-433`; an
  error answers 502 with the link's words). The `finder` crate has `scope-node` only as a
  dev-dependency, so it cannot read the counts through `Mount::state` (062-R2-3).
  `AppState::with_simulation` keeps its signature, and `AppState::with_visual_simulation(start,
  transport)` starts the node `without_imaging`, both over one private builder that tells
  `Simulation::start` whether the node has an imaging camera.
- `crates/finder/src/main.rs`: `--sim-visual` (`requires = "simulate"`) and `--sim-night`
  (`requires = "simulate"`, `conflicts_with = "sim_start"`). `--sim-night`'s start is `pub fn
  night_start(site: Option<(f64, f64)>, now: f64) -> f64` in `crates/finder/src/simulate.rs`:
  the saved site or (40°, −75°); now when the Sun is 18° or more down there; else the next
  setting of the Sun through −18° (the console's `ephemeris` at altitude −18); else, with the
  Sun above −18° for 24 h, the next solar lower transit.
- `setup.rs`: FR-043's reason on `first_solve`. README: the power cycle and the two flags,
  added to US14's `### The observer's hands`.
- Tests: `crates/finder/tests/motion/sim_power_cycle.rs` (US15-S1, US15-S3), on US5's
  `crate::setup_goto::sim_console`, 071's `mount` row read from `GET /api/status`; and
  `crates/finder/tests/cli/sim_flags.rs` (US15-S2), which starts `finder --simulate
  --sim-visual`, then `--sim-night`, with `--listen` on port 0 of 127.0.0.1 and `--state` a
  scratch folder, as a process from the repository root as `command()` does
  (`crates/finder/tests/cli/simulate.rs:13-18`), where the console finds its database:
  started elsewhere the binary exits, and US15-S2 fails for that reason (062-R2-8). It reads
  the console's address from the `finder console: http://` line on its stderr
  (`crates/finder/src/main.rs:283`).

### US16: the sim-only tools

- `crates/finder/src/api.rs`: the cores of the two sim routes that exist today, `pub(crate) fn
  push_telescope(state, push: Push) -> Result<Telescope, ApiError>` out of `sim_push`
  (`crates/finder/src/api.rs:755`) and `pub(crate) fn set_imaging_focus(state, control:
  FocusControl) -> Result<Value, ApiError>` out of `sim_set_focus`
  (`crates/finder/src/api.rs:795`), `FocusControl` `pub(crate)`; both routes answer as at
  39ecb772.
- `crates/finder/src/mcp/tools.rs`: the seven in a second `#[tool_router(router =
  sim_tool_router)]` block, which `Console::new` adds (`Self::tool_router() +
  Self::sim_tool_router()`) only when `state.simulator()` is some. `sim_get_telescope`
  (read-only) and `sim_power_cycle_mount` take no arguments; each other takes a `JsonObject`
  parsed as its route parses its body (`api::sim_json` over the arguments' JSON), so a body
  the route refuses is a tool error with the route's words (062-R2-4). Each answers its
  route's body as `structuredContent` and a refusal as a tool error with its words:
  `sim_get_telescope` as `GET /api/sim/telescope`, `sim_push_telescope` through
  `push_telescope`, `sim_set_finder_focus` `set_finder_focus`, `sim_set_imaging_focus`
  `set_imaging_focus`, `sim_turn_ring_screws` `turn_screws`, `sim_set_light_path`
  `set_light` and `sim_power_cycle_mount` `power_cycle`. None takes `limit_move`.
- The descriptions, copied exactly (062-R2-4):
  - `sim_get_telescope`: "Simulator only: read the telescope's true directions, the finder
    camera's centre and the eyepiece's, as GET /api/sim/telescope does."
  - `sim_push_telescope`: "Simulator only: push the telescope by hand, as POST
    /api/sim/telescope does: {alt_deg, az_deg}, {turn_deg, tilt_deg} or {eyepiece_on_star:
    true}, which centres the brightest star of the finder camera's field in the eyepiece.
    Answers the true directions."
  - `sim_set_finder_focus`: "Simulator only: turn the finder camera's focuser, as POST
    /api/sim/finder-focus does: focus_error from -100 to 100, 0 in focus."
  - `sim_set_imaging_focus`: "Simulator only: turn the imaging camera's focuser, as POST
    /api/sim/focus does: focus_error from -100 to 100, 0 in focus."
  - `sim_turn_ring_screws`: "Simulator only: turn the finder camera's ring screws, as POST
    /api/sim/ring-screws does: eyepiece_px {x, y}, any finite pixel, where the eyepiece and
    the imaging camera's centre lie in the finder camera's frame. The eyepiece's direction
    and the axis counts stay."
  - `sim_set_light_path`: "Simulator only: put the telescope's cover on or off and a flat
    panel up or down, as POST /api/sim/light-path does: cover, and flat_panel null or
    {electrons_per_s, colour: [r, g, b]}."
  - `sim_power_cycle_mount`: "Simulator only: cut the mount's power and give it back, as
    POST /api/sim/mount/power-cycle does: both counts zero, the tube unmoved, and a sync
    needed before GoTo or Track."
- README: one sentence added to `### The observer's hands` naming the seven and the routes
  they pass through; they move nothing by motor and take no move limit.
- Tests: `crates/finder/tests/mcp/sim_tools.rs`, on US9's MCP sim console.

## Readers

What the checklist reads, where it lives at 39ecb772, and the story that first reads it.

| Read | At 39ecb772 | Story |
|---|---|---|
| Site, model, aim, track | `SessionView`, `crates/finder/src/session.rs:694-743` | US4 |
| The rows `site`, `scope_node`, `star_database`, `mount`, `imaging_camera` and `finder_camera` | `finder::status::read`, `crates/finder/src/status.rs:781`, and `StatusView::row`, `crates/finder/src/status.rs:81` (071's FR-005) | US4, US5 |
| The setup record | `StoredSession`, `crates/finder/src/session.rs:2274-2300` (new key) | US3 |
| Mount reset needing a sync | `Session::sync_needed`, `crates/finder/src/session.rs:1519` | US15 |
| Imaging state, focus, align, relation | `Imaging::view`, `crates/finder/src/imaging/mod.rs:541` | US4, US6 |
| Lease holder | `Imaging::holder`, `crates/finder/src/imaging/mod.rs:844` | US8 |
| Calibration match | `Library::select`, `crates/finder/src/imaging/calibration/library.rs:506` | US6 |
| GoTo's progress | `GoTo::progress`, `crates/finder/src/goto.rs:818` | US5 |
| The finder camera's focus aid | `FinderFocus::view`, `crates/finder/src/finder_focus.rs:372` | US5 |

## What was run and what was read

**Run, by probe round 1** (on `probe/062` from 21d5354a, fresh agents building as the
factory's builders would, from the first cut of this text alone; its seven stories are,
re-cut twice, the sixteen here, Clarifications, Sessions 2026-11-30 and 2026-12-01): six of the seven built, the simulator
story not; tests first, then the story. Each story's new tests failed on the story before
as the tasks say (the results said before each implementation in tasks.md are the round's,
by the re-cut's names). At every tip `cargo fmt --check`, `clippy -D warnings`, both `doc`
runs, `nextest` (1,677 to 1,707 tests, all passing) and the doctests passed; every existing
test passed unchanged but owner approvals 1 and 5's edits; 056's pinned
`crates/finder/tests/console/pairing_prompt.rs` passed unchanged before and after the
pairing change; trap 6's `session::` tests passed at each tip; no `Cargo.*` or `package*`
changed; no file was written outside its story's `writes` but
`crates/finder/src/imaging/relation.rs`, now declared for US8. The page's half was not run: no
story writes `crates/finder/web/`. The round's 68 defects (062-R1 to R68) are folded: 11
blocking (five stories over the size line, re-cut here; that undeclared write; three
scenarios not buildable as written, rewritten; the sim console without an imaging runner,
and the activity naming M42 by its `id`, both fixed) and 57 clarity.

**Run, by probe round 2** (on `probe/062-r2`, tip `f073fabd`, over 071's probe code at
`c780f619`, with US1 to US3 and US5 to US11 ported from round 1 as PROBE-ONLY commits
`3db35624`, `52863894` and `7f6258b2`): US4 (`f4241886`, `baf274cc`, `66def4ba`), the then US12
(`b1180848`, `d5fdd990`; now US12 and US13) and the then US13 (`3fcc74dc`, `3fa20034`,
`f073fabd`; now US14 to US16), built from this text, tests first. Each story's new tests
failed before it as tasks.md says (the then US13-S6's first before-run failed for 062-R2-8's
reason; a mutation confirmed the flag's refusal) and passed after it; every gate passed at
each tip (`nextest` 1,710 to 1,743 tests), every existing test unchanged but owner approval
5's edit, 056's pinned pairing tests among them; no write outside a story's `writes`, and no
`Cargo.*`, `package*` or `crates/finder/web/` change. Measures: US4 19,459 B; the then US12
29,109 B, 18 B under the line; the then US13 46,922 B, 161 % of it. One mutation per rule
found four rules no scenario bit (spec.md Clarifications, Session 2026-12-01). Its 11 defects
(062-R2-1 to R2-11) are folded: two blocking (the two sizes, cut again here) and nine clarity.

**Read, not run** (none is built again, under the owner's rule of 2026-12-01: § Prerequisites):
the cut of the then US12 and US13 into US12 to US16, each part's size the measure of its own
files and tests; the four scenarios added after the round (US4-S5, US12-S3, US13-S2 and
US15-S3, its 404 for the power-cycle route among them) and FR-038's and FR-039's README
sentences; the `motion` binary's sim console in US5's file, which round 2's simulator tests
copied; US5 to US11 as cut, ported by round 2 from round 1 as one base commit with these
differences from this text: the second sync's watch read at the checklist, not spawned;
US9's and US10's tests in one file; `times.aim` set at every measured aim point, not kept
through a refinement; the `motion` sim console without `with_imaging_run()`; the public
docs' counts not changed; so their sizes and before-results rest on round 1's measures
(US5-S4, US6-S5 and US10's grouped scenarios among them); `--sim-night`'s next-setting and
lower-transit branches (round 2 ran its "Sun already down" branch only); and the page's
half: no story writes `crates/finder/web/`.

## Read from the diff, not from a test

- The README's sentences beyond those US2's approval edit, US8-S4 and US10-S4 check; the module
  docs.
- FR-016's note "Read with Track off: judged without its altitude": no scenario takes an
  imaging focus reading with Track off (US6-S1 runs the aid with Track tracking).
- That the hold is released exactly once per run that held, on every end (US1-S2 and
  US2-S3 bite the stop and the restart; a failure's release is read from the diff).
- That the meta refresh is refused for a path that is not the console's own: US13-S1 bites
  `next` through `POST /pair`, and both use `console_path`; that a 429 carries no refresh (a
  wrong cookie's prompt is US13-S2's).
- `set_tracking`'s and `goto_target`'s warnings: US12-S1 bites `start_imaging_run`'s; the
  other two share its check.
- That the checklist reads the session and the imaging view without nesting their locks
  (054's FR-009), and awaits 071's read holding no guard.
- The public docs' counts of MCP tools (FR-034): no test pins a count (071's change 9).
- `equipment`'s words for an absent `star_database` row and for a redone site: no scenario
  reads either.

## Shapes that existing tests pin

- `session.json`'s keys with no kind: `crates/finder/tests/cli/session.rs:121-130` asserts
  three keys after a site, minimum altitude and target edit; the `setup` key is written
  only once a kind is set.
- `GET /api/session` exactly: `crates/finder/tests/console/session/edits.rs:53-63`;
  `session_kind` is skipped while none.
- `set_tracking`'s schema (`crates/finder/tests/mcp/tracking.rs:367-375`: `on` boolean,
  required `["on"]`) and description (`crates/finder/tests/mcp/push_tool.rs:15-30`):
  `anyway` is optional and the description unchanged.
- `start_imaging_run`'s description and keys (`crates/finder/tests/mcp/imaging_run.rs:131`,
  owner approval 5).
- `goto_target`'s and the moving tools' `structuredContent` and first block
  (`crates/finder/tests/mcp/motion.rs:43-50`); the call log's lines
  (`crates/finder/tests/mcp/motion.rs:489`).
- The README's MCP order (`crates/finder/tests/mcp/imaging_align.rs:193-213`).
- 056's prompt (`crates/finder/tests/console/pairing_prompt.rs`, owner approval 6).

## Decisions and the alternatives rejected

| Decision | Chosen | Rejected |
|---|---|---|
| The hold | the session's link config overlaid, run-only (Q27, owner approval 2) | writing the held values to the session (051 d3's flaw); a second link setting path |
| Run-only evidence | the checklist records what it reads | a watcher task per source |
| Evidence against a kept result | a redo with its reason (FR-021's own mark) | a separate re-open record |
| No kind set | nothing recorded, `session.json` unchanged | timing results before a kind (breaks `crates/finder/tests/cli/session.rs:121-130`) |
| The one retry (decision 5) | a meta refresh with `pair_retry=1` (056's FR-010 keeps "no script") | `location.replace` in a script (reverses 056's FR-010 and decision 9 for the prompt) |
| Failing solves (FR-025) | no live pointing within 5 s at any report for 30 s | `field.unsolved_s` (counts only frames of 10 stars or more, so a high σ never fails) |
| Second sync's failure | a run-only watch at the API, read at the checklist | a kind of run in `goto.rs` (067's file) |
| US13's and US14's order (decision 8) | US13 on no story, US14 on US5, each `concurrent_with` the stories that write apart in a file it writes | one chain of sixteen |
| The equipment step's parts (071's § Interplay) | 071's rows, read at every read; a later `No solve for …` look re-opens the step (decision 6) | judging the session's site, node, field, mount and imaging view again; recording the step done for the night |

## User Story 1 - The hold

`session.rs`'s hold and `finder_focus.rs`'s start; `set_finder_focus` passes the session.
Tests: `crates/finder/tests/console/finder_focus_hold.rs` (the focus rig; US1-S1 to US1-S3)
and owner approval 1's edits of the aid's start.

## User Story 2 - `auto_now`, the overrides and the words

`link.rs`'s `auto_now`, `overrides.rs`, the description and the README's sentences. Tests:
`crates/finder/tests/console/overrides.rs` (US2-S1 to US2-S3) and owner approval 1's edit
of the README's sentence.

## User Story 3 - The kind and the record

`setup.rs`'s types and its two routes, `session.rs`'s record and `session_kind`. Tests:
`crates/finder/tests/console/setup_kind.rs` (the `console` binary's sim console, which US4 to US8
call; US3-S1).

## User Story 4 - The steps

`setup.rs`'s steps, `equipment` read from 071's rows and `first_solve` judged, the other
steps listed not done;
`equipment`'s two actions. Tests: `crates/finder/tests/console/setup_steps.rs` (US4-S1 to
US4-S5).

## User Story 5 - The live evidence

The live runs, the finder camera's focus aid's and the solving times, the second sync's
watch, FR-025's reason. Tests: `crates/finder/tests/motion/setup_goto.rs` (the `motion` binary's
sim console, which US14 and US15 call; US5-S1, US5-S3)
and `crates/finder/tests/console/setup_live.rs` (US5-S2, US5-S4).

## User Story 6 - The line-up, the imaging focus and the darks

The aim point's time, the imaging reads, three steps' rules. Tests:
`crates/finder/tests/console/setup_evidence.rs` (US6-S1 to US6-S5).

## User Story 7 - Skip, keep and redo

Tests: `crates/finder/tests/console/setup_kept.rs` (US7-S1 to US7-S3).

## User Story 8 - The switch, the resets and the README

Tests: `crates/finder/tests/console/setup_switch.rs` (US8-S1 to US8-S4).

## User Story 9 - The read tools

`setup.rs`'s `procedure`; three read-only tools and `host`. Tests:
`crates/finder/tests/mcp/setup_tools.rs` (the MCP sim console; US9-S1 to US9-S3).

## User Story 10 - The acting tools

`api.rs`'s `aim_tap`; seven tools over the route cores; the README's paragraph. Tests:
`crates/finder/tests/mcp/setup_actions.rs` (US10-S1 to US10-S4).

## User Story 11 - Links, instructions, activity

`activity.rs`, the `call_tool` hook, the instructions. Tests:
`crates/finder/tests/mcp/watch_links.rs` (US11-S1, US11-S2, and the helpers US11-S3 and US12
call) and `crates/finder/tests/mcp/activity.rs` (US11-S3).

## User Story 12 - Warnings

`motion_refusal`, `anyway` and the warnings. Tests: `crates/finder/tests/mcp/advisory.rs`
(US12-S1 to US12-S3) and owner approval 5's edit.

## User Story 13 - The pairing prompt

The pairing prompt's `next` and its one retry. Tests:
`crates/finder/tests/console/pairing_retry.rs` (US13-S1, US13-S2).

## User Story 14 - The observer's hands over HTTP

The ring screws, the three sim routes and their cores, the README's section. Tests:
`crates/finder/tests/motion/sim_hands.rs` (US14-S1 to US14-S4).

## User Story 15 - The power cycle and the two starts

Tests: `crates/finder/tests/motion/sim_power_cycle.rs` (US15-S1, US15-S3) and
`crates/finder/tests/cli/sim_flags.rs` (US15-S2).

## User Story 16 - The sim-only tools

Tests: `crates/finder/tests/mcp/sim_tools.rs` (US16-S1, US16-S2).

## Verification (every story, before proposing)

The gates, copied from `ergane.yaml`:

- `lint`: `cargo fmt --all --check`, `cargo clippy --workspace --all-targets
  --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D warnings" cargo doc
  --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D warnings" cargo doc
  -p finder --no-deps`.
- `test`: `cargo nextest run --workspace --all-targets --all-features --locked`, `cargo
  test --workspace --locked --doc`, then in `crates/finder/web`: `npm ci --no-audit
  --no-fund`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run build`,
  `git status --porcelain -- dist` empty, and `CI=1 npm run e2e`.

## Prerequisites before this spec is flipped to `ready`

- 060 has landed and this trio is re-anchored on it. Met at 21d5354a (spec.md
  Clarifications, Session 2026-11-30): every `path:line` read again there.
- **`main` is still as read.** Met at cff604b0 (2026-12-01): 065 (the node answers the
  region it set) and 068 (the stack keeps solved subs and cores) have landed on 21d5354a.
  Every `path:line` here was read again there: none moved, none sits in a changed line.
  068's US2 last wrote the finder README and `tests/console/main.rs`, so 068 joins
  `depends_on_landed` and those shared writes name it. No test 065 or 068 added or changed
  reads a string, locator or line this spec changes: 068's README tests pin the stack
  section's sentences, which no story here writes.
- **071 has landed and this trio is re-anchored on it.** Not met: 071's trio is final, 065
  and 068 have landed, and its flip is in review. It lands first (its § Interplay with 062
  and 063). Then every `path:line` here is read again on that `main`, `reviewed_revision` moves to it, and the
  shared writes name 071's last writers of the files both write (its US3 `api.rs` and
  `lib.rs`, US5 `link.rs`, US8 `mcp/tools.rs` and `tests/mcp/main.rs`, US9 the finder
  README, `tests/console/main.rs` and the public docs). Until then `depends_on_landed`'s
  071 has no spec directory on `main`, and validate on a branch from `main` reports that one
  finding, the frontmatter's `dangling_dep` on 071, and no other. **Met at 39ecb772**
  (2026-12-01, the operator seat): 071 landed (its US9, #469), and 067 before it (42e241af).
  Every `path:line` here was read again there: 61 moved with their lines unchanged, and five
  sat in lines 067 changed and were read by hand (spec.md Clarifications, Session 2026-12-01,
  the re-anchor), none changing a decision. `reviewed_revision` moves to it; the shared writes
  name 071's US3 to US9 and 067's US4 as each last wrote a file this spec writes, but `lib.rs`
  (§ Risks); the as-today baselines read 39ecb772. MCP holds 40 tools there.
- **062 and 067 both write `crates/finder/src/session.rs` and `crates/finder/src/api.rs`.**
  Whichever of the two lands second is re-anchored on the first before its flip: its
  `path:line`s read again, its Refinement Record's shared writes naming the first's
  stories, and its probe's code replayed onto that `main`. **Met at 39ecb772**: 067 landed
  first and this trio is re-anchored on it, as the bullet before says. Probe round 1's
  `probe/062` merges onto that `main` with one conflict, in `api.rs`, where 067's page-only
  refusal sits at the head of `start_motion`, from which US12 splits `motion_refusal`
  (§ Interfaces says where it goes). Round 2's `probe/062-r2` stands on 071's probe code,
  not on 071 as landed, and was not replayed.
- The owner's nine decisions are answered. Met (spec.md § Owner decisions: 6 to 9 on
  2026-12-01, "all recs").
- A probe round from this text alone, folded. **Met under the owner's rule of 2026-12-01**
  (trial builds only for a story that is big and unmeasured, or that adds or changes a
  measure, pick or state rule; a part split out of a measured story counts as measured; no
  re-trial): US4, US12 and US13 as then cut (now US4 and US12 to US16) were built by probe
  round 2 on 071's probe code, and the rest rest on round 1's measures or on reading (§ What
  was run and what was read). Both rounds' defects are folded.
- No operator-staged file is needed. Met: every story writes code, tests and docs only.
- Defect D1 (the page's aim tap, spec.md § Assumptions) is fixed on its own before A2;
  062 taps through `POST /api/aim` and MCP and does not wait for it.

## Outside the factory

Written here and not run by any gate. **On the next field night**, with the owner's phone
paired to the console: send a watch link from an MCP client to the phone through another
app and open it; note whether the phone opens the page at once, after the one retry, or
shows the prompt (decision 5: not established for every browser). Run the finder camera's
focus aid on the automatic settings and note that the star frames' exposure and gain stay
fixed while it runs and are automatic again after.

## Plan traps

They bind every story.

1. **Gate evidence or nothing.** *Check:* every Then names a committed test the `test`
   gate runs.
2. **One evidence budget.** *Check:* each story's diff stays under 60 % of 65,536 B
   (39,321 B), measured with `git diff <base> -- . | wc -c` from the tip the story is built on.
   The house rule (056 to 060): 1.35 times a probe's measure must stay under 39,321 B, so a
   probe story must measure under 29,127 B. Probe round 1 measured the first cut's stories
   over it (44,224 B, 35,312 B, 47,128 B, 42,765 B, 40,894 B and 51,860 B), so they were
   re-cut; probe round 2 measured US4 at 19,459 B, the then US12 at 29,109 B (18 B under)
   and the then US13 at 46,922 B, so those two were cut again. Sizes in probe bytes
   (spec.md § Work Graph): by round 1's per-file measures US1 25.6 KB, US2 19 KB, US3 15.5 KB,
   US5 24.5 KB, US6 25.7 KB, US7 22 KB, US8 21 KB, US9 16.5 KB, US10 25 KB and US11 21 KB
   (US6's imaging read and US10's docs read in); by round 2's US4 19.5 KB, US12 18.5 KB,
   US13 10.6 KB, US14 16.5 KB, US15 21.5 KB and US16 12.5 KB, each of US12 to US16 the
   measure of its own files and tests, with US4-S5, US12-S3, US13-S2 and US15-S3 read in at
   about 0.5 to 1 KB each. US6 is the closest to the line, at 88 % of it.
3. **A spec fixed mid-epic needs a relaunch.** *Check:* no builder edits
   `specs/062-console-keeps-a-setup-checklist/` or `.specify/`.
4. **An earlier story's test file is an existing test.** *Check:* no story writes a test
   file an earlier one created; each adds its own.
5. **No new support file.** *Check:* nothing new under `crates/finder/tests/support/`.
6. **`session.json` unchanged with no kind.** *Check:* `cargo nextest run -p finder --test
   cli -E 'test(session::)'` passes at each story's tip.
7. **No lock under another.** *Check:* `setup::checklist` awaits 071's `status::read`
   first, holding no guard across it, then takes the session's snapshot and the imaging view
   one after the other.
8. **Not 067's or 071's files.** *Check:* no story writes `crates/finder/src/goto.rs`,
   `model.rs`, `live.rs` or `capture.rs`, `crates/finder/src/imaging/stack/`,
   `crates/scope-node/src/imaging/indi/` or 071's `crates/finder/src/status.rs`.
9. **"finder camera", never "finder" alone.** *Check:* every new message, word and
   description; and no word names a page "Setup" (071's change 6).
10. **071 is the one judge of every part.** *Check:* `crates/finder/src/setup.rs` reads the
   site, the scope node, the field, the mount and the imaging camera for `equipment` only
   through 071's rows: no `0.95 *` or `1.05 *`, and no read of `node.connected`, `fov_deg`,
   `mount.connected` or the imaging view's `state` for it.

## Risks

| Risk | Answer |
|---|---|
| A console built before 062 reads a `session.json` with `setup` (`deny_unknown_fields`) and keeps it as `.bad`. | Consoles are only upgraded; the README's section says so. |
| A browser withholds the `Strict` cookie on the retry too. | It shows the prompt after one retry; pairing then lands on the page (decision 5). The field night checks the owner's phone. |
| 067 landed first and moved `session.rs` and `api.rs`. | Re-anchored on it at 39ecb772 (§ Prerequisites). |
| 066 (one Focus button) builds beside 062 and has not landed: its US3 and US4 already wrote `crates/finder/src/lib.rs`, and its US7 writes the finder README, `crates/finder/src/mcp/tools.rs` and `crates/finder/tests/mcp/main.rs`. | 062 may build beside 066, and whichever lands second takes the other's lines; the shared writes name the last landed writers (071's), `lib.rs`'s too. |
| 071's rows differ from what this spec reads. | 071 landed at 39ecb772 and the re-anchor read its rows there; probe round 2 built on its code. |
| A part that comes and goes flips `equipment` (a `No solve for …` spell, a mount that drops out). | Intended (decision 6, the owner's answer): the step says what 071 says now. |
| Evidence read only when the checklist is read. | The page and MCP read it; a restart between evidence and any read loses a run-only fact, which the next aid, alignment or verdict gives again. |

## Refinement Record

Drafted 2026-11-27 as A1 by a refinement session, numbered 062 and folded on 2026-11-29 by
the plate-solver operator seat, and carried through stage 2 on 2026-11-30 by the seat's spec
agent at the owner's ask, and through stages 3 and 4 the same day: the owner's five answers
folded, this plan and tasks.md written against `main` at 21d5354a after a reading of the
session, the link, the finder camera's focus aid, the imaging state's views, the relation,
the calibration library, GoTo's progress, the MCP tools, the pairing gate and prompt, the
simulator, the constitution, the glossary and the ADRs, and in stage 4 the nine changes
071's spec asks of this one folded from 071's trio and its probe branch. Probe round 1 built
the first cut's stories from this text alone; its sizes re-cut them into thirteen and its
defects are folded. Probe round 2, on 2026-12-01, built US4 and the then US12 and US13 on
071's probe code; its sizes cut those two into US12 to US16, sixteen stories, and its
defects are folded. The other stories' sizes and before-results rest on round 1's measures
or on reading, under the owner's rule of 2026-12-01 (plan.md § Prerequisites). The same day
the owner's four answers (decisions 6 to 9) were folded and this record re-read at `main`
cff604b0, where 065 and 068 have landed; the operator seat re-read it at 39ecb772, where 067
and 071 have landed too. Writes come from the task text. Shared writes name the spec story
that last wrote the same file on `main` at 39ecb772, but `lib.rs`, last written there by 066,
not landed, whose entry names the last landed writer, 071's US3 (§ Risks); within the spec, each
story's files written by an earlier one are ordered by `depends_on_merged`, except where
US13 or US14 shares a file with a story neither waits on: that entry is `concurrent`,
matched by both stories' `concurrent_with` (decision 8). 067 and 071 landed before this spec: 067's US4 last wrote
`crates/finder/src/session.rs` and `crates/finder/src/api.rs`, and 071's stories `lib.rs`
before 066, `link.rs`, `mcp/tools.rs`, the READMEs, the console and MCP tests' `main.rs` and
the public docs, and the shared writes name them (plan.md § Prerequisites). Its `open_questions` are empty. Nothing in this record is an owner
approval: those are in spec.md, and flipping to `ready` gives them.

```yaml
version: 1
reviewed_revision: 39ecb77211f33fdadaf61c97f06abfb9530d647e
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/finder_focus_hold.rs
        status: new
        disposition: add
        assertion: "the focus rig (its automatic control settled: the last three recorded star frames at one exposure and gain), automatic settings, a recording on: the aid's start answers 200; with the simulated finder focuser stepped every 7.5 s through 1, 2, 3, 4, 3, 2, 1, 0 it stays running, readings growing, no error; every recorded star frame received 1 s or more after the start carries in settings the exposure and gain of the last frame before the start (exactly); GET /api/session still omits camera_settings"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/finder_focus_hold.rs
        status: new
        disposition: add
        assertion: "stopping that aid: within 5 s the recorded star frames' settings carry no exposure and no gain; the aid reads ended stopped"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/finder_focus_hold.rs
        status: new
        disposition: add
        assertion: "exposure fixed at 500 ms, gain automatic: the frames between the start and the put carry exposure 500 and the held gain (only the gain held); a PUT of a fixed gain other than the held one ends the aid failed with 'the finder camera's exposure or gain changed during the run'"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/finder_focus_aid.rs
        status: existing
        disposition: replace
        assertion: "refusals_origin_body_and_fifteen_seconds_without_frames: the automatic rig's start and the start after exposure auto each answer 200 with the aid running and are stopped; every other assertion of the file unchanged"
        decision: "spec.md:Owner approvals 1"
      - path: crates/finder/tests/mcp/finder_focus.rs
        status: existing
        disposition: replace
        assertion: "tools_run_the_finder_camera_focus_aid_and_keep_its_refusal_words: set_finder_focus {on: true} with the gain auto answers the aid running and {on: false} stops it; every other assertion unchanged"
        decision: "spec.md:Owner approvals 1"
    preserved_behavior:
      - "051's aid on fixed settings: its readings, its end on a change of exposure or gain and its refusals other than the automatic one, as at 39ecb772"
      - "the observing session's camera_settings and session.json never carry the hold"
      - "GET /api/session's node view is unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(finder_focus_hold::) | test(finder_focus_aid::)'"
        - "cargo nextest run -p finder --locked --test mcp -E 'test(finder_focus::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/session.rs
      - crates/finder/src/finder_focus.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/tests/console/finder_focus_hold.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/finder_focus_aid.rs
      - crates/finder/tests/mcp/finder_focus.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed session.rs (42e241af); this trio is re-anchored on it (plan.md § Prerequisites)"
      - path: crates/finder/src/finder_focus.rs
        other_spec: 052-node-keeps-saturated-stars
        other_story: US1
        disposition: merge_order
        reason: "062 depends_on_landed 052, whose US1 last changed finder_focus.rs (7fd47a79)"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed tools.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/tests/console/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console/main.rs (39ecb772)"
      - path: crates/finder/tests/console/finder_focus_aid.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US2
        disposition: merge_order
        reason: "062 depends_on_landed 051, whose US2 last changed finder_focus_aid.rs (f9706cc0)"
      - path: crates/finder/tests/mcp/finder_focus.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 051, whose US3 last changed finder_focus.rs (9424a371)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/overrides.rs
        status: new
        disposition: add
        assertion: "GET /api/overrides on the focus rig, its automatic control settled, lists finder_camera.exposure_ms, finder_camera.gain, finder_camera.sigma, none an override, recommended auto, auto, 8, auto_now equal to the latest recorded star frame's exposure and gain, held null"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/overrides.rs
        status: new
        disposition: add
        assertion: "the focus rig, PUT /api/session exposure 1000 and sigma 5: both overrides before and after a restart; with the aid started, held is {by: 'the finder camera's focus aid', gain: the gain the star frames then carry}, and null after its stop; DELETE /api/overrides/finder_camera.exposure_ms makes the exposure auto in the view and in GET /api/session, sigma still 5"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/overrides.rs
        status: new
        disposition: add
        assertion: "an aid holding, the console dropped without a stop and restarted over the same folder and SimNode: within 5 s of the new console's first connection the recorded frames' settings carry no exposure and no gain, session.json holds no camera_settings, GET /api/overrides reads held null"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/mcp/finder_focus.rs
        status: existing
        disposition: replace
        assertion: "readme_names_the_finder_camera_focus_aid_and_its_tools: the README's focusing section holds FR-003's sentence, compared with whitespace collapsed, in place of 'Set a fixed exposure and gain for the finder camera on Setup first.'; every other assertion unchanged"
        decision: "spec.md:Owner approvals 1"
    preserved_behavior:
      - "PUT /api/session and GET /api/session answer as at 39ecb772; the overrides are read from them"
      - "set_finder_focus's keys are unchanged; only its description's two sentences change"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(overrides::) | test(finder_focus_hold::)'"
        - "cargo nextest run -p finder --locked --test mcp -E 'test(finder_focus::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/link.rs
      - crates/finder/src/session.rs
      - crates/finder/src/overrides.rs
      - crates/finder/src/lib.rs
      - crates/finder/src/api.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/console/overrides.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/mcp/finder_focus.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/link.rs
        other_spec: 071-console-reports-every-component
        other_story: US5
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US5 last changed link.rs (4beee171)"
      - path: crates/finder/src/session.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed session.rs (42e241af); this trio is re-anchored on it (plan.md § Prerequisites)"
      - path: crates/finder/src/lib.rs
        other_spec: 071-console-reports-every-component
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US3 is the last landed spec story to change lib.rs (5ae74c5e); 066 (building, not landed) has since written it in its US3 and US4 (107b9562): plan.md § Risks"
      - path: crates/finder/src/api.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed api.rs (42e241af); this trio is re-anchored on it and on 071, whose US3 wrote it before (plan.md § Prerequisites)"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed tools.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/README.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed README.md (39ecb772); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/tests/console/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console/main.rs (39ecb772)"
      - path: crates/finder/tests/mcp/finder_focus.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 051, whose US3 last changed finder_focus.rs (9424a371)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/setup_kind.rs
        status: new
        disposition: add
        assertion: "fresh sim console: GET /api/session has no session_kind, GET /api/setup needs_kind true and no steps, session.json no setup key; PUT /api/setup/kind visual then a restart: both read visual, the checklist's kind_set_at the put's time, the site and the target's id as the first read, session.json's setup.kind visual"
        decision: "spec.md:US3-S1"
    preserved_behavior:
      - "with no kind set, GET /api/session, every route, tool and session.json are as at 39ecb772 (cli/session.rs's three keys, console/session/edits.rs's exact read)"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(setup_kind::) | test(session::)'"
        - "cargo nextest run -p finder --locked --test cli -E 'test(session::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/src/session.rs
      - crates/finder/src/lib.rs
      - crates/finder/src/api.rs
      - crates/finder/tests/console/setup_kind.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed session.rs (42e241af); this trio is re-anchored on it (plan.md § Prerequisites)"
      - path: crates/finder/src/lib.rs
        other_spec: 071-console-reports-every-component
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US3 is the last landed spec story to change lib.rs (5ae74c5e); 066 (building, not landed) has since written it in its US3 and US4 (107b9562): plan.md § Risks"
      - path: crates/finder/src/api.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed api.rs (42e241af); this trio is re-anchored on it and on 071, whose US3 wrote it before (plan.md § Prerequisites)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console/main.rs (39ecb772)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/console/setup_steps.rs
        status: new
        disposition: add
        assertion: "visual kind, mount connected: steps equipment, finder_focus, first_solve, improve_goto, line_up in order; equipment done once a live solve measured the field (071's star_database row up); first_solve done at tonight's first sync and not before; next the first step not done at every read; counts.of 5"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/setup_steps.rs
        status: new
        disposition: add
        assertion: "imaging kind: steps equipment, finder_focus, first_solve, improve_goto, imaging_focus, line_up, darks_flats, the last optional true; counts.of 6"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/setup_steps.rs
        status: new
        disposition: add
        assertion: "imaging kind, session.json without the site: after the first live solve with GET /api/imaging ready, equipment is first not done, missing [site], reason 'Not set · set it on Start' (071's site row); after PUT site it is done; checks lists the imaging kind's four physical steps exactly"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/setup_steps.rs
        status: new
        disposition: add
        assertion: "the focus rig without its mount, visual kind, after the first live solve: equipment reads 'No mount answers: 12 V before USB, or choose push-to only' (no mount row) before {action: push_to_only}; after it equipment done, improve_goto not listed, first_solve done noted 'Push-to only'; after a restart, again so once the new console's first live solve has come"
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/setup_steps.rs
        status: new
        disposition: add
        assertion: "the focus rig with its mount, no imaging camera, imaging kind, after the first live solve: equipment not done, missing exactly [imaging_camera], reason 'Turn the imaging camera on before INDI starts' (no imaging_camera row)"
        decision: "spec.md:US4-S5"
    preserved_behavior:
      - "with no kind set, GET /api/session, every route, tool and session.json are as at 39ecb772 (cli/session.rs's three keys, console/session/edits.rs's exact read)"
      - "071's GET /api/status and get_status answer as 071 lands them: the checklist reads its rows and judges no part again"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(setup_steps::) | test(setup_kind::)'"
        - "cargo nextest run -p finder --locked --test cli -E 'test(session::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/tests/console/setup_steps.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/tests/console/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console/main.rs (39ecb772)"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/motion/setup_goto.rs
        status: new
        disposition: add
        assertion: "visual kind, mount connected: after tonight's first sync, 31 s of live solves and POST /api/model/second-sync ending done, equipment, finder_focus, first_solve and improve_goto are each done at its evidence and not before; finder_focus noted 'Good enough · focus anyway?'; improve_goto done once the model holds a base tilt; at the end next line_up and counts {done: 4, of: 5}"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/setup_live.rs
        status: new
        disposition: add
        assertion: "visual kind, sigma 50 and the simulated finder focuser at 100 before the first frame, star frames arriving unsolved for 30 s: first_solve's reason reads exactly 'Solves failing · σ is your 50, recommended 8'"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/motion/setup_goto.rs
        status: new
        disposition: add
        assertion: "visual kind, tonight's first sync, the second sync started and POST /api/stop during its slew: improve_goto not done with reason 'The second sync was halted: the observer stopped it' until another second sync starts"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/setup_live.rs
        status: new
        disposition: add
        assertion: "the focus rig, visual kind, after the first live solve: finder_focus not done; after the finder camera's focus aid started, its first reading and its stop, done with no note"
        decision: "spec.md:US5-S4"
    preserved_behavior:
      - "GoTo and the second sync answer as at 39ecb772"
      - "the finder camera's focus aid and the live solve are read, never changed"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(setup_goto::)'"
        - "cargo nextest run -p finder --locked --test console -E 'test(setup_live::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/src/session.rs
      - crates/finder/src/api.rs
      - crates/finder/tests/motion/setup_goto.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/console/setup_live.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed session.rs (42e241af); this trio is re-anchored on it (plan.md § Prerequisites)"
      - path: crates/finder/src/api.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed api.rs (42e241af); this trio is re-anchored on it and on 071, whose US3 wrote it before (plan.md § Prerequisites)"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US5
        disposition: merge_order
        reason: "062 depends_on_landed 060, whose US5 last changed motion/main.rs (91fc4281)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console/main.rs (39ecb772)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/console/setup_evidence.rs
        status: new
        disposition: add
        assertion: "imaging kind, no focus record, a sync: imaging_focus not done with unavailable 'The imaging run's focus check will pause.'; after the imaging focus aid {find: true} with Track tracking reads good it is done; after the aid's stop, the simulated imaging focuser at 3 and a focus check {check: true}, not done with reason 'Focus judged clearly_out tonight'"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/console/setup_evidence.rs
        status: new
        disposition: add
        assertion: "054's put-back rig with a region left in force, imaging kind: imaging_focus not done, reason 'the focus aid could not put the imaging camera's settings back: ' followed by the scope node's words"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/console/setup_evidence.rs
        status: new
        disposition: add
        assertion: "imaging kind, the finder alignment ended done tonight, then DELETE /api/aim: line_up turns done at an imaging solve's aim reading; in a second run, at a 057 centring's aim point instead, Track tracking 30 s before the centring's frame and a refused centring taken again on the next frame, up to five"
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/console/setup_evidence.rs
        status: new
        disposition: add
        assertion: "imaging kind, no master dark, a sync: darks_flats not done; after darks at the settings in force with the simulated cover on, done with flats missing; after a change of the imaging exposure, not done again"
        decision: "spec.md:US6-S4"
      - path: crates/finder/tests/console/setup_evidence.rs
        status: new
        disposition: add
        assertion: "visual kind, after the first live solve: line_up not done with reason 'Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.'; after a tap, done"
        decision: "spec.md:US6-S5"
    preserved_behavior:
      - "the aim point, the relation, the focus record and the calibration library are read, never changed; 032's and 057's aim point rules are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(setup_evidence::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/src/session.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/tests/console/setup_evidence.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed session.rs (42e241af); this trio is re-anchored on it (plan.md § Prerequisites)"
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 060, whose US3 last changed mod.rs (fc5435f5)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console/main.rs (39ecb772)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/tests/console/setup_kept.rs
        status: new
        disposition: add
        assertion: "visual kind, skip line_up: skipped with reason 'Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.', next passes it, POST /api/goto to M42 starts as today and is stopped (halted); after POST /api/setup/reset {what: setup} line_up is not done and the model, the site, the target's id and the aim point are unchanged"
        decision: "spec.md:US7-S1"
      - path: crates/finder/tests/console/setup_kept.rs
        status: new
        disposition: add
        assertion: "a session.json with the visual kind, the site and a tapped aim point set three days before START: at the first live solve equipment and line_up done with kept.from that time, first_solve with no kept; after {action: redo} on line_up it is not done until a tap tonight"
        decision: "spec.md:US7-S2"
      - path: crates/finder/tests/console/setup_kept.rs
        status: new
        disposition: add
        assertion: "imaging kind; a measured aim point from three imaging solves with the eyepiece at (750, 420) three days before START, on a console with the imaging kind: line_up first done with kept.from within the three solves' span; one imaging solve at (700, 420): the reading set aside, the aim point unchanged, line_up not done with reason 'The aim reading of imaging frame <id> is <n>″ from the kept aim point', n over 120; {action: keep} answers 409"
        decision: "spec.md:US7-S3"
      - path: crates/finder/tests/console/setup_steps.rs
        status: existing
        disposition: replace
        assertion: "the refused-actions loop's line_up row: ('line_up', 'bogus', 'unknown action \"bogus\" for line_up') answers 400 with those words in place of the skip row; every other row and assertion of the file unchanged"
        decision: "spec.md:Owner approvals 7"
    preserved_behavior:
      - "POST /api/model/reset and DELETE /api/aim answer as at 39ecb772"
      - "observing and imaging stay reachable whatever is skipped or not done"
      - "setup_kind.rs's session.json byte comparisons (:174, :201) pass unchanged: a read prunes no skip or redo"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(setup_kept::) | test(setup_steps::) | test(setup_kind::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/tests/console/setup_kept.rs
      - crates/finder/tests/console/setup_steps.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 060, whose US3 last changed mod.rs (fc5435f5)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console/main.rs (39ecb772)"
    open_questions: []
  US8:
    tests:
      - path: crates/finder/tests/console/setup_switch.rs
        status: new
        disposition: add
        assertion: "imaging kind, a live stack running: PUT /api/setup/kind visual answers 409 with running ['the stack'] and changes nothing; with stop true it answers 200 once the stack ended with its files, kind visual, model, site, target and aim point equal to the first read's"
        decision: "spec.md:US8-S1"
      - path: crates/finder/tests/console/setup_switch.rs
        status: new
        disposition: add
        assertion: "visual kind and a tap tonight, then imaging, an imaging solve's measured aim point, then visual: in imaging line_up done noted 'Kept from the eyepiece; the first imaging solve or centring will refine it' and imaging_focus counting only verdicts at or after the switch; in visual line_up done with check 'Is the star centred in the eyepiece?'"
        decision: "spec.md:US8-S2"
      - path: crates/finder/tests/console/setup_switch.rs
        status: new
        disposition: add
        assertion: "imaging kind, Track tracking, a 057 centring's pending mark: POST /api/setup/reset {what: aim_point}, then the next steady live pointing: the aim point absent and staying absent, the relation's readings 0 and imaging/relation.json holding none, line_up not done"
        decision: "spec.md:US8-S3"
      - path: crates/finder/tests/console/setup_switch.rs
        status: new
        disposition: add
        assertion: "the README's '## Setup checklist' section holds FR-026's six sentences, one for each of GET /api/setup, PUT /api/setup/kind, POST /api/setup/steps/{id}, POST /api/setup/reset, GET /api/overrides and DELETE /api/overrides/{setting}, compared with whitespace collapsed"
        decision: "spec.md:US8-S4"
    preserved_behavior:
      - "a switch with nothing running, or to the same kind, answers at once; darks or flats, the finder camera's focus aid, 057's centring and 058's preview frames run on"
      - "POST /api/model/reset and DELETE /api/aim answer as at 39ecb772"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(setup_switch::) | test(setup_kept::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/src/session.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/relation.rs
      - crates/finder/README.md
      - crates/finder/tests/console/setup_switch.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed session.rs (42e241af); this trio is re-anchored on it (plan.md § Prerequisites)"
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 060, whose US3 last changed mod.rs (fc5435f5)"
      - path: crates/finder/src/imaging/relation.rs
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US5
        disposition: merge_order
        reason: "062 depends_on_landed 032, whose US5 last changed relation.rs (8729f317)"
      - path: crates/finder/README.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed README.md (39ecb772); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/tests/console/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console/main.rs (39ecb772)"
    open_questions: []
  US9:
    tests:
      - path: crates/finder/tests/mcp/setup_tools.rs
        status: new
        disposition: add
        assertion: "tools/list on the MCP sim console holds setup_status, setup_next_step and get_overrides, each with readOnlyHint true, and each of the 39 names listed at 21d5354a, written out in the test, with no total asserted"
        decision: "spec.md:US9-S1"
      - path: crates/finder/tests/mcp/setup_tools.rs
        status: new
        disposition: add
        assertion: "in each of six states (no kind; the visual kind before tonight's first sync; after it; line_up skipped; after Start setup again; the imaging kind), route then tool then route until the two route reads agree: setup_status's structuredContent equals GET /api/setup's body and get_overrides's equals GET /api/overrides's"
        decision: "spec.md:US9-S2"
      - path: crates/finder/tests/mcp/setup_tools.rs
        status: new
        disposition: add
        assertion: "visual kind, Host 192.0.2.5:8099, called as soon as GET /api/setup's next is finder_focus: setup_next_step answers that step with do ['set_finder_focus'], hands true, page 'http://192.0.2.5:8099/tools'"
        decision: "spec.md:US9-S3"
    preserved_behavior:
      - "the 39 tools of 21d5354a and 071's get_status, their descriptions, schemas and answers"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(setup_tools::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/mcp/tools.rs
      - crates/finder/src/setup.rs
      - crates/finder/tests/mcp/setup_tools.rs
      - crates/finder/tests/mcp/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed tools.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed mcp/main.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
    open_questions: []
  US10:
    tests:
      - path: crates/finder/tests/mcp/setup_actions.rs
        status: new
        disposition: add
        assertion: "visual kind, each tool between two reads of its route with the same input until they agree: set_session_kind {kind: visual}, set_setup_step {step: line_up, action: skip}, reset_setup {what: setup}, set_override {setting: finder_camera.sigma, value: 5} (against PUT /api/session camera_settings sigma 5, the observing session) and clear_override {setting: finder_camera.sigma} each answer the route's body; {kind: night}, keep on line_up, step bogus, {what: night}, exposure 'fast' and setting finder_camera.focus each err with the route's refusal word for word; the seven are listed, none read-only"
        decision: "spec.md:US10-S1"
      - path: crates/finder/tests/mcp/setup_actions.rs
        status: new
        disposition: add
        assertion: "visual kind, a held preview: set_aim_point with that frame's id and the centroid nearest the simulator's eyepiece pixel answers POST /api/aim's body for the same tap; a frame_id with no held preview errs with the route's refusal word for word"
        decision: "spec.md:US10-S2"
      - path: crates/finder/tests/mcp/setup_actions.rs
        status: new
        disposition: add
        assertion: "visual kind, a call log: start_second_sync {} right after the route before tonight's first sync errs with the route's words; while move_axis {axis: azimuth, deg_per_s: 0.5, duration_s: 10} runs it errs 'the mount is already moving'; at rest it answers {started: true} as the route does; the call log's start_second_sync lines are exactly the three, error with the first's words, error: the mount is already moving, {\"started\":true}, in order"
        decision: "spec.md:US10-S3"
      - path: crates/finder/tests/mcp/setup_actions.rs
        status: new
        disposition: add
        assertion: "the README's MCP section holds the paragraph 'The setup checklist has ten tools:' naming each of the ten after the planets' paragraph and before '### MCP under WSL2'; crates/finder/tests/mcp/imaging_align.rs:193-213 passes unchanged"
        decision: "spec.md:US10-S4"
    preserved_behavior:
      - "the 39 tools of 21d5354a, 071's get_status and US9's three, their descriptions, schemas and answers; the README's tool paragraphs of 21d5354a in their order"
      - "every route the seven pass through answers as before: their handlers call the same cores"
      - "the public docs change only their counts of MCP tools, each ten more, and console.md's groups; no test reads a count"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(setup_actions::) | test(setup_tools::) | test(imaging_align::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/mcp/tools.rs
      - crates/finder/src/api.rs
      - crates/finder/README.md
      - crates/finder/tests/mcp/setup_actions.rs
      - crates/finder/tests/mcp/main.rs
      - README.md
      - docs/architecture.md
      - docs/guide/quick-start.md
      - docs/guide/console.md
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed tools.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/src/api.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed api.rs (42e241af); this trio is re-anchored on it and on 071, whose US3 wrote it before (plan.md § Prerequisites)"
      - path: crates/finder/README.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed README.md (39ecb772); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed mcp/main.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: README.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed README.md (39ecb772)"
      - path: docs/architecture.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed architecture.md (39ecb772)"
      - path: docs/guide/console.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console.md (39ecb772)"
      - path: docs/guide/quick-start.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed quick-start.md (39ecb772)"
    open_questions: []
  US11:
    tests:
      - path: crates/finder/tests/mcp/watch_links.rs
        status: new
        disposition: add
        assertion: "imaging camera ready, tonight's first sync, Host 192.0.2.5:8099, each start stopped by the page before the next: goto_target's structuredContent {started: true} and its second text block exactly 'Watch: http://192.0.2.5:8099/ · the GoTo on the page'; start_second_sync, set_tracking on, centre, set_focus_aid on, set_finder_alignment on, set_finder_focus on and start_imaging_run each with FR-029's own path and hint and the first block unchanged (start_imaging_run's the run field alone); nudge and set_finder_focus off one block"
        decision: "spec.md:US11-S1"
      - path: crates/finder/tests/mcp/watch_links.rs
        status: new
        disposition: add
        assertion: "initialize's instructions are FR-030's four sentences joined by one space"
        decision: "spec.md:US11-S2"
      - path: crates/finder/tests/mcp/activity.rs
        status: new
        disposition: add
        assertion: "no target, then MCP set_target M42, get_session, start_imaging_run (ended by the page), nudge, centre, take_preview_frame and a page POST /api/goto: GET /api/activity holds exactly set_target ('An MCP client set the target to M42'), start_imaging_run ('An MCP client started an imaging run on M42', watch /imaging), nudge ('An MCP client nudged the telescope'), centre ('An MCP client centred M42', watch /imaging), M42 named by its Messier name (its id NGC 1976), seq 1 to 4, each at between the console's times read around its call"
        decision: "spec.md:US11-S3"
    preserved_behavior:
      - "every tool's structuredContent and first content block as at 39ecb772; nudge answers one block"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(watch_links::) | test(activity::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/mcp/tools.rs
      - crates/finder/src/activity.rs
      - crates/finder/src/lib.rs
      - crates/finder/src/api.rs
      - crates/finder/tests/mcp/watch_links.rs
      - crates/finder/tests/mcp/activity.rs
      - crates/finder/tests/mcp/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed tools.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/src/lib.rs
        other_spec: 071-console-reports-every-component
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US3 is the last landed spec story to change lib.rs (5ae74c5e); 066 (building, not landed) has since written it in its US3 and US4 (107b9562): plan.md § Risks"
      - path: crates/finder/src/api.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed api.rs (42e241af); this trio is re-anchored on it and on 071, whose US3 wrote it before (plan.md § Prerequisites)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed mcp/main.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
    open_questions: []
  US12:
    tests:
      - path: crates/finder/tests/mcp/advisory.rs
        status: new
        disposition: add
        assertion: "imaging kind, no focus record, no finder alignment, no master dark: start_imaging_run {} answers started false with warnings for imaging_focus, line_up and darks_flats each with its unavailable, and starts nothing; {anyway: true} starts the run (slewing); with no kind set {} starts it"
        decision: "spec.md:US12-S1"
      - path: crates/finder/tests/mcp/advisory.rs
        status: new
        disposition: add
        assertion: "no target: start_imaging_run {} with no kind set, then with the imaging kind and its steps not done {} and {anyway: true}, each a second after the one before: all three err with the first's words and none answers warnings"
        decision: "spec.md:US12-S2"
      - path: crates/finder/tests/mcp/advisory.rs
        status: new
        disposition: add
        assertion: "imaging kind, darks_flats skipped (POST /api/setup/steps/darks_flats {action: skip}), no focus record, no finder alignment, no master dark: start_imaging_run {} answers started false with warnings for imaging_focus and line_up only, and starts nothing"
        decision: "spec.md:US12-S3"
      - path: crates/finder/tests/mcp/imaging_run.rs
        status: existing
        disposition: replace
        assertion: "start_imaging_run's entry: its keys with anyway added and its description with FR-031's sentence added at its end; every other entry and assertion unchanged"
        decision: "spec.md:Owner approvals 5"
    preserved_behavior:
      - "every tool's structuredContent and first content block as at 39ecb772; with no kind set every start answers as today"
      - "set_tracking's schema and description (tracking.rs, push_tool.rs) and the moving tools' results and call log (motion.rs) pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(advisory::) | test(imaging_run::) | test(tracking::) | test(motion::) | test(push_tool::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/mcp/tools.rs
      - crates/finder/src/api.rs
      - crates/finder/tests/mcp/advisory.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/mcp/imaging_run.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed tools.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/src/api.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed api.rs (42e241af); this trio is re-anchored on it and on 071, whose US3 wrote it before (plan.md § Prerequisites)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed mcp/main.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/tests/mcp/imaging_run.rs
        other_spec: 042-imaging-run-page-and-mcp
        other_story: US10
        disposition: merge_order
        reason: "062 depends_on_landed 042, whose US10 last changed imaging_run.rs (c5f30038)"
    open_questions: []
  US13:
    tests:
      - path: crates/finder/tests/console/pairing_retry.rs
        status: new
        disposition: add
        assertion: "056's gated console, a phone with no cookie: GET /imaging?view=run answers 401 with next '/imaging?view=run' and one meta refresh to '/imaging?view=run&amp;pair_retry=1'; with pair_retry=1 the same next and no http-equiv; POST /pair with the token and next '/imaging?view=run' answers 303 Location '/imaging?view=run', with next '//evil.example/', 'http://evil.example/' and '/\\evil.example' (form-encoded) Location '/'; a wrong token with that next 401 with the same next and no http-equiv; GET /pair holds neither name=\"next\" nor http-equiv"
        decision: "spec.md:US13-S1"
      - path: crates/finder/tests/console/pairing_retry.rs
        status: new
        disposition: add
        assertion: "056's gated console, a phone peer with the wrong cookie console_token=NOPE: GET /imaging?view=run answers 401 with a prompt holding the hidden next '/imaging?view=run' and no http-equiv"
        decision: "spec.md:US13-S2"
    preserved_behavior:
      - "056's pairing_prompt.rs passes unchanged: GET /pair's page, the prompt's words and form, Location / for a form with no next, the cookie"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(pairing_retry::) | test(pairing_prompt::) | test(pairing::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/pairing.rs
      - crates/finder/tests/console/pairing_retry.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/pairing.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 056, whose US3 last changed pairing.rs (c7c8ebb3)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed console/main.rs (39ecb772)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US7
        disposition: concurrent
        reason: "decision 8: its mod pairing_retry lies apart from US7's mod setup_kept"
      - path: crates/finder/tests/console/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: concurrent
        reason: "decision 8: its mod pairing_retry lies apart from US8's mod setup_switch"
    open_questions: []
  US14:
    tests:
      - path: crates/finder/tests/motion/sim_hands.rs
        status: new
        disposition: add
        assertion: "a console without --simulate: GET and POST /api/sim/finder-focus, /api/sim/ring-screws and /api/sim/light-path each answer 404 with /api/sim/{*rest}'s words today; under the sim console each answers"
        decision: "spec.md:US14-S1"
      - path: crates/finder/tests/motion/sim_hands.rs
        status: new
        disposition: add
        assertion: "POST /api/sim/finder-focus 3 then GET reads 3 and Simulator::finder_focus_error reads 3; 101 answers 400"
        decision: "spec.md:US14-S2"
      - path: crates/finder/tests/motion/sim_hands.rs
        status: new
        disposition: add
        assertion: "Track off, ring screws to (1300, 100), the finder alignment, ring screws to (700, 420): at each turn the eyepiece's true direction moves under 1 arcsec and both axis counts stay; the alignment's centre within 2 px of each pixel, middle false then true, then done; after a GoTo the eyepiece points where the mount does within 1 arcmin"
        decision: "spec.md:US14-S3"
      - path: crates/finder/tests/motion/sim_hands.rs
        status: new
        disposition: add
        assertion: "light path {cover: true}: darks pass 034's dark test without anyway; {cover: false, flat_panel: {electrons_per_s: 20000, colour: [1,1,1]}}: a flats set takes its flats and stops at needs_darks; GET reads back what was set"
        decision: "spec.md:US14-S4"
    preserved_behavior:
      - "/api/sim/telescope, /api/sim/frames and /api/sim/focus answer as at 39ecb772; Simulator's existing items are unchanged"
      - "without --simulate every /api/sim path answers 404"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(sim_hands::) | test(simulate::)'"
        - "cargo nextest run -p simulator --locked"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/simulator/src/optics.rs
      - crates/finder/src/api.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/sim_hands.rs
      - crates/finder/tests/motion/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/simulator/src/optics.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US1
        disposition: merge_order
        reason: "062 depends_on_landed 051, whose US1 last changed optics.rs (4c39350e)"
      - path: crates/finder/src/api.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed api.rs (42e241af); this trio is re-anchored on it and on 071, whose US3 wrote it before (plan.md § Prerequisites)"
      - path: crates/finder/README.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed README.md (39ecb772); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US5
        disposition: merge_order
        reason: "062 depends_on_landed 060, whose US5 last changed motion/main.rs (91fc4281)"
      - path: crates/finder/src/api.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US10
        disposition: concurrent
        reason: "decision 8: its routes sit in the --simulate block; US10 makes set_aim's core aim_tap"
      - path: crates/finder/src/api.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US11
        disposition: concurrent
        reason: "decision 8: its routes sit in the --simulate block; US11 adds AppState's activity and its route's merge"
      - path: crates/finder/src/api.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US12
        disposition: concurrent
        reason: "decision 8: its routes sit in the --simulate block; US12 splits motion_refusal out of start_motion"
      - path: crates/finder/README.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: concurrent
        reason: "decision 8: its section ends ## Simulated night and live stream; US8's section comes before that heading"
      - path: crates/finder/README.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US10
        disposition: concurrent
        reason: "decision 8: its section ends ## Simulated night and live stream; US10's paragraph is in the MCP section"
    open_questions: []
  US15:
    tests:
      - path: crates/finder/tests/motion/sim_power_cycle.rs
        status: new
        disposition: add
        assertion: "visual kind, tonight's first sync and a GoTo to the target, then POST /api/sim/mount/power-cycle: both counts 0, the tube's true direction unchanged, first_solve not done with 'The mount was power-cycled: sync again first', POST /api/goto refused with those words, until the next live solve is taken as a sync and first_solve is done again"
        decision: "spec.md:US15-S1"
      - path: crates/finder/tests/cli/sim_flags.rs
        status: new
        disposition: add
        assertion: "finder --simulate --sim-visual with the imaging kind: GET /api/imaging state no_camera and equipment's missing holds imaging_camera (no imaging_camera row); finder --simulate --sim-night: GET /api/session's time has the Sun 18 degrees or more down at the site (0.1 degree, a low-precision Sun in the test), two reads 2 s apart at real rate"
        decision: "spec.md:US15-S2"
      - path: crates/finder/tests/motion/sim_power_cycle.rs
        status: new
        disposition: add
        assertion: "POST /api/sim/mount/power-cycle without --simulate answers 404 with /api/sim/{*rest}'s words; under the sim console with the visual kind and equipment done, 071's mount row reads look (a reset) and equipment stays done"
        decision: "spec.md:US15-S3"
    preserved_behavior:
      - "/api/sim/telescope, /api/sim/frames and /api/sim/focus answer as at 39ecb772; SimMount and SimNode's existing items are unchanged; with_simulation keeps its signature"
      - "finder --simulate without the new flags starts as at 39ecb772 (cli/simulate.rs)"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(sim_power_cycle::) | test(simulate::)'"
        - "cargo nextest run -p finder --locked --test cli -E 'test(sim_flags::) | test(simulate::)'"
        - "cargo nextest run -p simulator --locked"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/simulator/src/mount.rs
      - crates/simulator/src/node.rs
      - crates/finder/src/api.rs
      - crates/finder/src/simulate.rs
      - crates/finder/src/main.rs
      - crates/finder/src/setup.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/sim_power_cycle.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/cli/sim_flags.rs
      - crates/finder/tests/cli/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/simulator/src/mount.rs
        other_spec: 036-tracking-from-subs
        other_story: US1
        disposition: merge_order
        reason: "062 depends_on_landed 036, whose US1 last changed mount.rs (8b13dcaf)"
      - path: crates/simulator/src/node.rs
        other_spec: 030-imaging-camera-link
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 030, whose US3 last changed node.rs (209edcba)"
      - path: crates/finder/src/api.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed api.rs (42e241af); this trio is re-anchored on it and on 071, whose US3 wrote it before (plan.md § Prerequisites)"
      - path: crates/finder/src/simulate.rs
        other_spec: 014-goto
        other_story: US6
        disposition: merge_order
        reason: "062 depends_on_landed 014, whose US6 last changed simulate.rs (d5e8c0cb)"
      - path: crates/finder/src/main.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 056, whose US3 last changed src/main.rs (c7c8ebb3)"
      - path: crates/finder/README.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed README.md (39ecb772); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US5
        disposition: merge_order
        reason: "062 depends_on_landed 060, whose US5 last changed motion/main.rs (91fc4281)"
      - path: crates/finder/tests/cli/main.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US3
        disposition: merge_order
        reason: "062 depends_on_landed 056, whose US3 last changed cli/main.rs (c7c8ebb3)"
    open_questions: []
  US16:
    tests:
      - path: crates/finder/tests/mcp/sim_tools.rs
        status: new
        disposition: add
        assertion: "a console without --simulate: no sim_ tool is listed and calling sim_get_telescope answers a JSON-RPC error; under the MCP sim console all seven FR-039 tools are listed"
        decision: "spec.md:US16-S1"
      - path: crates/finder/tests/mcp/sim_tools.rs
        status: new
        disposition: add
        assertion: "the MCP sim console with the eyepiece off the middle: an MCP client alone, with the sim_ tools, FR-027's and FR-045's, centres a star with sim_push_telescope, turns the screws, taps with set_aim_point on get_pointing's frame_id after the push (read again until the console holds its preview) and starts the second sync, and setup_status reaches next null with every visual step done"
        decision: "spec.md:US16-S2"
    preserved_behavior:
      - "/api/sim/telescope and /api/sim/focus answer as at 39ecb772; every tool listed without --simulate is as before this story"
      - "without --simulate no sim_ tool is listed or callable"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(sim_tools::) | test(setup_tools::)'"
        - "cargo nextest run -p finder --locked --test motion -E 'test(simulate::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/api.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/mcp/sim_tools.rs
      - crates/finder/tests/mcp/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/api.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "062 depends_on_landed 067, whose US4 last changed api.rs (42e241af); this trio is re-anchored on it and on 071, whose US3 wrote it before (plan.md § Prerequisites)"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed tools.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/README.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US9 last changed README.md (39ecb772); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "062 depends_on_landed 071, whose US8 last changed mcp/main.rs (5792ce1a); 066 (building, not landed) writes it too in its US7: plan.md § Risks"
    open_questions: []
```
