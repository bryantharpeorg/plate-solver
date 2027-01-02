# The rulebook

This is the repository's rulebook: whoever writes a spec, builds a piece of one or
judges it reads and obeys this document. It distils the rules that already govern
`main`. Where it points at another file, that file is the detail and this is the
obligation. If the two disagree, stop and ask the maintainer rather than pick one.

A **piece** is one part of a spec's graph: one builder builds it, in one pull request,
and one judge judges it. Until 2027-01-01 this file was `.specify/memory/constitution.md`,
and older documents call it the constitution.

## Core Principles

### I. Agreeing with cedar is correctness (NON-NEGOTIABLE)

"Correct" means agreeing with the vendored references in `reference-solutions/`
(tetra3, cedar-solve, cedar-detect). The parity contract: RA/Dec within a few
arcseconds, centroids within ±0.1 px, identical matched catalog IDs. Those references
were not produced by the code under test, which is what makes agreement evidence.
Compute in f64 and store database vectors as f32. Take angles via `2·arcsin(d/2)`,
never `arccos`. Use the reference's false-alarm statistic and `_MAGIC_RAND`. The full
list of fixed numerics is `openspec/project.md` §5. A behaviour not grounded in
`reference-solutions/` (solver work) or in the cited sources (console work, feat-11
onward) is invented, and invented behaviour is a defect.

### II. Never weaken a gate

The checks are how anyone knows the product works, so a change that makes them pass
by making them weaker is worse than a red build. Do not:

- delete or skip a test case;
- broaden a tolerance;
- re-bless a golden to match new output;
- let missing data count as success;
- exclude a failure from a statistic;
- mark a test ignored;
- lower the 80% coverage floor of the manual `test-coverage` run;
- edit `scripts/ci/`, `.github/`, `CODEOWNERS` or `reference-solutions/` to get green.

The oracle rule from `openspec/project.md` §7 binds every piece: no piece may edit an
existing test, golden, `scripts/ci/`, `.github/workflows/ci.yml` or `CODEOWNERS`,
unless its spec names that edit for the owner's explicit approval. If a piece cannot
pass without one, it is `blocked`. Say so; do not route around it.

### III. Tests first, with independent expectations

Each piece lands the tests that prove it, in the same change. An expected value comes
from somewhere other than the code under test: a cedar golden, a worked example (Meeus
and others), a fixture, the simulator's truth, or a saved capture. Every scenario
states its oracle and an explicit tolerance. Time-dependent behaviour takes its clock
from outside. A virtual clock is allowed only in tests, `finder --simulate`, and
`finder --mount-sky --mount-sky-night` started with `--covers-on`, where the observer has
confirmed the telescope is covered and the Sun guard checks the virtual clock's Sun.

### IV. Read the critical paths twice

These paths can make a broken product look green, or break consumers, without failing
a test. A change to them needs a stated reason in the spec or the pull request, the
smallest diff that achieves it, and tests that would catch the regression.
`ENVIRONMENT.md` § Critical paths is the authoritative list:

- `crates/math-core/**`: the numerical-parity contract.
- Any `unsafe` block: the audited-site census must stay explicit.
- `crates/grpc-service/proto/**` and `crates/grpc-service`: the public API. gRPC `ImageCoord` is `(x, y)`
  and the solver works in `(y, x)`, swapped only at the service boundary.
- `crates/pattern-database` and `crates/database-generation`: the on-disk format is a
  compatibility contract.
- `Cargo.toml` and `Cargo.lock`: every dependency change.
- `build.rs` and `.cargo/**`: these decide what runs under a test's name.

### V. Proven open source first, with honest licensing

Before a plan designs a component, it looks for proven open-source software that already
does the job, and uses it where it fits cleanly. The plan names what it looked for, what
it found and why each candidate was taken or turned down: writing our own is the choice
that needs the reason. Adopting one is an owner approval in its spec.

The plate solver is the exception, and stays our own Rust. The references are oracles
for development and tests, never runtime dependencies, and their source is never copied
into `crates/`. Keep detection, numerics, database access, database generation, solving
and transports in their separate crates.

Reused software comes in one of three ways:

- **A crate:** a dependency change under Principle IV, under a license `deny.toml`
  allows, building on the MSRV.
- **A separate program or service,** such as ASTAP's command-line solver or INDI's server
  and drivers: called across a process or network boundary behind one of our ports, and
  never linked, so its license stays on its own side. The gates reach it through a
  simulated adapter and saved captures of its real output (Principle III), so they pass
  on a machine without it.
- **Copied source,** only under a permissive license that allows it, with its license
  text kept beside it and its credit in the crate's `THIRD_PARTY_NOTICES.md`.

Keep every license and credit intact. tetra3 and cedar-solve are Apache-2.0 and
cedar-detect is FSL-1.1-MIT. The README of a crate that calls a reused program names it,
its license and any credit its data asks for.

## Additional Constraints

- **Toolchain:** MSRV is Rust 1.96 (`rust-version` in `Cargo.toml`). New dependencies
  must build on it and pass `cargo-deny` and `cargo-machete`. Every cargo invocation
  uses `--locked`.
- **Commands:** the Install and Check commands stand in the Factory section of
  `CLAUDE.md`. Run Check exactly as it is written there. Its `setpriv` part matters in a
  container that runs as root, where some `scope-node` tests fail without it.
- **Product limits:** detection input is 8-bit grayscale. The database must stay
  memory-mappable. Any parallelism must be bounded and off or constrained on mobile.
- **Finder console:** `crates/finder/web/dist` is generated by `npm run build` and never
  committed (amended 2026-12-05: a committed build collided between page changes built
  side by side). A release binary embeds it, so build the page before a release build;
  `npm run e2e` does. cargo compiles without it, so Rust-only work never needs Node. The
  page adds no npm packages. UI work follows `crates/finder/web/src/README.md`, including
  the red light.
- **Secrets:** none, ever. Test tokens use low-entropy values, because `ripsecrets` scans
  the whole tree.

## Coding Standards

- **Warnings are errors:** CI builds with `RUSTFLAGS="-D warnings"`. clippy, coverage and
  docs build with `--all-features` on x86_64, and rustdoc denies warnings too.
- **Vocabulary:** use the terms in `GLOSSARY.md` exactly, in code, specs and messages.
- **Keep to the layout.** `docs/architecture.md` says what each crate does. Hardware and
  other programs stay behind a trait, so that the simulator and the tests can stand in.
- **The solver's coordinates:** in the solver crates, pixels are `(y, x)`, and the axes and
  angles follow `openspec/project.md` §4.
- **The API has two sides.** The types in `crates/finder/web/src/api.ts` mirror the Rust
  structs behind `crates/finder/src/api.rs`. Change both together.
- **No `unsafe` in `scope-node` and `simulator`.** Both forbid it. Elsewhere Principle IV
  holds.
- **Documentation changes with the behaviour it describes,** in the same piece. Tests read
  some sentences in the READMEs, `docs/` and `GLOSSARY.md`, so such a test is under the
  oracle rule too.
- **Before you change a rule in the code, find every caller and every place that shows its
  result,** and test each of them. A move, its rechecks on the way and Track can reach
  the same rule by different paths. From #791 and #794.
- **Test the hard cases of a night, not only the easy one.** For a move that means east
  and west, near the zenith, a leaning base, and Track on and off, each driven to its end.
  For a photo it means an uneven sky and hot pixels. From #772, #784 and #791.
- **A new finder test joins an existing test binary.** `crates/finder/tests` holds four
  test binaries, and a test goes in the one that matches what it needs: `motion/` if it
  moves or reads the simulated mount in paused time, `console/` if it calls the router in
  process, `mcp/` if it goes through the MCP endpoint, `cli/` if it starts the built
  `finder`. A piece adds the module file and one `mod` line to that binary's `main.rs`
  (or a folder's `mod.rs`), reaches shared helpers through `crate::support`, and cites
  the test as `--test <binary> <module>::`. The `layout` test fails on any test file at
  the top level of `crates/finder/tests`. Pieces that would add neighbouring `mod`
  lines to the same file collide, so the graph gives the lines separate places or puts
  that work in one piece.

## Specs and Pieces

These two rules are for whoever writes a spec or draws its graph.

- **What a piece must show has to be provable from the piece.** The judge runs the Check
  command and reads the code as it would be after the merge. A `done_when` point that
  names a CI observation, a running system or a night at the telescope asks for evidence
  the judge cannot see, so correct work fails it. Write these points as tests and code
  that the change contains.
- **Work arrives as vertical slices with tests first.** Pieces are built side by side, and
  a piece can count only on what it depends on being merged. So each one works, is tested
  and can be judged without the others. A piece that is not a testable slice cannot land.

## Development Workflow and Quality Gates

- **One piece, one PR.** The PR title, `[FEATURE/PIECE] title`, is the landing commit's
  subject: it is squashed onto `main` through the merge queue. Keep the diff to what the
  piece needs, with no drive-by refactors.
- **Before the pull request:** the Check command in `CLAUDE.md` must pass. It runs fmt,
  clippy, the docs, the page's build, typecheck, format check and unit tests, and all Rust
  tests and doctests.
- **GitHub runs the rest.** Of the required checks that test a change, Check does not cover
  these: `e2e-eval` (E1–E3 against cedar), `e2e-canary`, `finder-page` (its end-to-end
  tests in Chromium), `msrv`, `cargo-machete`, `cargo-deny`, `sbom`, `secret-scan` and
  `hold`. A change that passes Check but would fail one of these is not done. Apart from
  them, `factory gate` is required and waits for the judge's verdict. `test-coverage` (the
  80% workspace line-coverage floor) runs only when the maintainer starts it by hand and
  is not a required check. New code still needs tests.
- **Enforcement truth:** `ENVIRONMENT.md` states what `main` actually enforces. It must
  never claim more than is enforced.

## Governance

This rulebook sits above any plan, task list or graph. A conflict with one of them,
or with a spec, goes to the maintainer as a question, and the piece is `blocked` until the
answer comes. An agent never chooses.

Amending this document is the maintainer's act, in its own PR, never part of a piece.
So is amending the Factory section of `CLAUDE.md`, `.github/factory/bounds.json`,
`ergane.yaml`, `ENVIRONMENT.md` § Enforcement status, or the oracle files named in
`.github/CODEOWNERS`.

**Version**: 1.7.0 | **Ratified**: 2026-10-28 | **Last Amended**: 2027-01-01
