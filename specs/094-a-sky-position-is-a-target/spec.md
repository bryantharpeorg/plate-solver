---
state: ready
depends_on_landed: ["060-goto-and-track-follow-a-planet", "063-console-pages-share-a-frame", "069-observe-shows-one-target-first", "070-image-holds-the-run-first", "077-imaging-plan-runs-the-night", "079-image-holds-the-imaging-plan", "092-imaging-plan-safety-and-endings", "093-reversal-and-doubted-aim"]
---
<!--
Drafted 2026-12-21 by the plate-solver operator session at the owner's ask ("yes, we should add
something to allow navigation to an arbitrary sky position. seems that would be useful many other
places", then "start drafting the sky position spec now as well"). It came out of the mosaic
research: panel 3 of a mosaic of M42 is a place with no catalog entry, so today nothing can go
there. Read against `main` at 76ef5bb9; every `path:line` here was read there. Nothing was built
or run. Folded the same day with cynical review round 1. The owner answered
D1 to D5 and approvals 1 to 6 on 2026-12-22, each as recommended. The owner flipped it to
`ready` the same day. No story carries a `persona:` line: the default builder builds all three.
-->
# Feature Specification: A Sky Position Is a Target

**Feature Branch**: `094-a-sky-position-is-a-target`

**Created**: 2026-12-21

**Status**: Ready

**Input**: The owner's asks of 2026-12-21, quoted above.

## Clarifications

- **What is missing.** A target is a catalog object or a planet, found by its id
  (`crates/finder/src/targets.rs:316-325`). A place between objects, a comet's place tonight, or
  one panel of a mosaic has no id, so the telescope cannot be sent there by the page or by MCP.
- **Where target text comes in at 76ef5bb9.** All of it is text looked up by one function: the
  session's edit (`crates/finder/src/session.rs:2690-2695`), its stored target after a restart
  (`crates/finder/src/session.rs:2896`), the plan's guard on the session's target
  (`crates/finder/src/api.rs:1607`), the imaging plan's items
  (`crates/finder/src/imaging/plan.rs:97`) and their hours
  (`crates/finder/src/imaging/plan/console.rs:57`). MCP's `set_target` and `set_session` use the
  same session edit, and the page puts the id of a search result
  (`crates/finder/src/api.rs:2155-2163`).
- **The rule this spec chooses.** Target text that is a sky position is a target like any other:
  one lookup, `targets::lookup`, reads an object's id, a planet's name, coordinates, or an offset
  from a catalog object. Everything after the lookup already works on a target's place, so GoTo,
  Track, centring, imaging runs, the imaging plan, the Sun guard, the minimum altitude and the
  cable wind apply with no rule of their own.
- **The id is the position.** Coordinates typed in any accepted form become one canonical text,
  and that text is the target's id. The same place typed two ways is the same target, a restart
  finds it again, and what was understood is on screen before anything moves.
- **An offset stays readable.** `M42 34' W 20' N` keeps that text as its id, with the place worked
  out from it. A plan of nine such items, its runs' folders and the page's headings then say what
  each one is, with no separate name to store.
- **Mount-neutral.** A position is J2000 right ascension and declination. Nothing here knows what
  kind of mount follows it.

## Owner decisions

Five, each answered (a) by the owner on 2026-12-22, as recommended. The trio is written for them.

1. **D1: which ways of typing coordinates count.** (a) **With units or colons:** `05h33m -05d03m`,
   `05h 33m 00s −05° 03′ 22″` (the page's own style), `05:33:00 -05:03:22.0`, or
   degrees marked as degrees, `83.25d -5.0561d`. (b) Also bare numbers, `83.25 -5.0561`.
   **Recommendation: (a).** `5.55 -5.06` could mean hours or degrees, and the wrong guess points
   the telescope 78° away. Bare numbers are refused as an unknown target.
2. **D2: offsets from an object.** (a) **Include them** (`M42 34' W 20' N`), read by the console,
   so nobody works out the coordinates by hand and a mosaic's panels are readable. (b) Coordinates
   only. **Recommendation: (a).**
3. **D3: no separate name field.** (a) **A position is known by its text.** (b) Let the observer
   name a position ("my comet"), which adds a field to the session, the plan, MCP and the page.
   **Recommendation: (a)** now; (b) can follow if the text turns out hard to read.
4. **D4: moving objects.** (a) **A position is fixed on the sky.** A comet's place typed tonight
   works for as long as the comet stays in the frame; following its motion is another feature.
   An offset from a planet is refused, since the planet moves. **Recommendation: (a).**
5. **D5: where it is typed.** (a) **The search box and the plan's Target field that exist now**,
   with no new control. Tapping a place on the chart is left for later. **Recommendation: (a).**

## Owner approvals

All six approved by the owner on 2026-12-22: these edits of landed tests, and no others. Each changes pinned words only, because the words now have a third kind of target to
name. No assertion is dropped, and no golden or fixture changes.

1. **MCP's `set_target` description** (US2), `crates/finder/tests/mcp/planets.rs:86`.
   From: `Set or clear only the observing session's target: a catalog id, or a planet's name such as Saturn.`
   To: `Set or clear only the observing session's target: a catalog id, a planet's name such as Saturn, or a sky position: coordinates such as 05h33m -05d03m, or an offset from a catalog object such as M42 34' W 20' N.`
2. **MCP's `search_targets` description** (US2), `crates/finder/tests/mcp/planets.rs:90`.
   From: `Search the target catalog by name or catalog id. The planets whose name the query begins come first, each at its place now.`
   To: `Search the target catalog by name or catalog id. The planets whose name the query begins come first, each at its place now. A query that is a sky position is answered first with that position.`
3. **The glossary's Target entry** (US2), `crates/finder/tests/mcp/planets.rs:143-150`.
   From: `a catalog object or a planet.` To: `a catalog object, a planet or a sky position.`
4. **The plan's refusal of a target that is not text** (US2),
   `crates/finder/tests/console/imaging_plan_rule.rs:318` and
   `crates/finder/tests/console/imaging_plan_rule.rs:533`.
   From: `target must be a catalog id or a planet's name`
   To: `target must be a catalog id, a planet's name or a sky position`
5. **The target sheet's hint** (US3), `crates/finder/web/src/components/PlanetTarget.test.tsx:51`.
   From: `Search by name, NGC, IC or Messier number, or a planet's name.`
   To: `Search by name, NGC, IC or Messier number, a planet's name, or a sky position such as 05h33m -05d03m.`
6. **The plan form's words for an empty target** (US3),
   `crates/finder/web/src/components/ImagingPlanAdd.test.tsx:104`.
   From: `Give a target: a catalog id such as M42, or a planet's name.`
   To: `Give a target: a catalog id such as M42, a planet's name, or a sky position such as 05h33m -05d03m.`

## User Scenarios & Testing *(mandatory)*

Shared by the stories:

- Every scenario gives its own time, site and place. The time, 2026-01-16T02:00:00Z, is the console
  tests' `START` (`crates/finder/tests/support/live.rs:34`).
- **Gate command**: `cargo nextest run --workspace --all-targets --all-features --locked`.
- **Oracles.** Places are worked out by hand from the typed numbers, or for offsets by adding
  tangent-plane vectors in three dimensions outside the code under test (M42 at 83.81867°,
  −5.38967° and NGC 188 at 11.86471°, 85.26964° in `crates/finder/data/openngc.csv`). Classes come
  from the altitude of the place at that time and site. The simulator's true directions judge GoTo
  and centring.

### User Story 1 - The console takes a sky position wherever it takes a target (Priority: P1)

As the observer, or a program working for me, I give coordinates or an offset from an object where
I would give `M42`, and GoTo, Track, an imaging run or the imaging plan goes there.

**Why this priority**: it is the whole feature for MCP and for the mosaic run that needs it.
**Independent Test**: `crates/finder/tests/console/sky_positions.rs` and
`crates/finder/tests/motion/sky_positions.rs`, both new, under `cargo nextest run`.

**Acceptance Scenarios**:

1. **Given** the target lookup, **When** it reads each of `05h33m00.0s -05d03m22s`,
   `5h33m -5d3m22s`, `05h 33m 00s −05° 03′ 22″` (U+2212 for the minus), `05:33:00 -05:03:22.0`,
   `5h33m, -5d03'22"`, `5h33m -5°03’22”` (typographic quotes), `83.25d -5.056111d` and
   ` 05H33M-05D03M22S `, **Then** each answers a target
   with the id `05h33m00.0s -05d03m22s`, right ascension 83.25° and declination −5.056111° within
   0.01″, no Messier number, no common names, kind `Sky position`, code `Position`, family
   `position`, constellation `Ori`, no size, no magnitude and no `body`; and looking up that id
   again answers the same id and the same place exactly.
2. **Given** the target lookup, **When** it reads `00h00m00s -00d30m`, `23h59m59.96s +10d`,
   `12h 45d59m59.6s` and `00h 90d`, **Then** the ids are `00h00m00.0s -00d30m00s`,
   `00h00m00.0s +10d00m00s`, `12h00m00.0s +46d00m00s` and `00h00m00.0s +90d00m00s`, and the
   declinations are −0.5°, 10°, 46° and 90°.
3. **Given** the target lookup, **When** it reads each of `83.25 -5.0561`, `5 33 00 -5 03 22`,
   `24h00m -05d`, `05h60m -05d`, `05h33m -05d60m`, `05h33m -90d00m01s`, `360d 0d`, `05h33m`,
   `-05d03m`, `05h33m -05d03`, `05h33.5m10s -05d`, `05h33m -05d03m22s N`, `-05h33m +05d`,
   `1e1d 5d`, `M42 34 W`, `M42 W`, `M42 0' W`, `M42 34' W 20' E`, `M42 34' NW`, `M42 601' W`,
   `M42 -34' W`, `M4234' W`, `05h10s -05d`, `+05h33m -05d`, `M999 34' W`, `Jupiter 5' W`, `34' W` and an empty text, **Then** each answers no
   target.
4. **Given** the target lookup, **When** it reads each offset, **Then** the ids and places (right
   ascension, declination, in degrees, within 0.2″) are: `M42 34' W 20' N` and
   `ngc1976 20’ n, 34m w` both answer `M42 34' W 20' N` at 83.24980, −5.05609; `M42 0.5d E`
   answers `M42 30' E` at 84.32089, −5.38946; `M42 0' E 33.04' N` answers `M42 33' N` at 83.81867,
   −4.83967; `NGC 188 60' E 60' N` answers itself at 26.88060, 86.13815; and `NGC 188 300' N`
   answers itself at 191.86471, 89.73036; each with kind `Sky position`, code `Position` and family
   `position`.
5. **Given** a console whose clock is 2026-01-16T02:00:00Z, at latitude 40° and longitude −75°, whose session is kept in a file, **When** a client puts
   `{"target":"5h33m -5d03m22s"}` to `/api/session`, **Then** the answer is 200 with `target.id`
   `05h33m00.0s -05d03m22s`, `target.kind` `Sky position` and `target.family` `position`; and a
   session reopened from that file has the same target id, right ascension and declination.
6. **Given** a console whose session's target is M42, **When** a client puts
   `{"target":"83.25 -5.0561"}`, **Then** the answer is 404 with the error
   `unknown target "83.25 -5.0561"`, and `GET /api/session` still has the target `NGC 1976`.
7. **Given** a console whose clock is 2026-01-16T02:00:00Z, at latitude 40° and longitude −75°, with a minimum altitude of 15°, **When** a client
   searches `/api/targets` for each of `5h33m -5d03m22s`, `5h33m -40d`, `12h -60d` and
   `19h51m -21d`, **Then** each answers exactly one result, whose id is that position's canonical
   text and whose `class` is, in turn, `pointable`, `too_low`, `below_horizon` and `sun_guard`; a
   search for `M42 34' W 20' N` answers one result with that id; and a search for `M42` still answers
   `NGC 1976` first with no sky position in the list.
8. **Given** a console with a simulated mount, synced, at latitude 40° and longitude −75° at
   2026-01-16T02:00:00Z, whose session's target is `M42 34' W 20' N`, **When** a client posts
   `/api/goto`, **Then** the GoTo ends `done` with `target_id` `M42 34' W 20' N`, and as it ends the
   simulated telescope's true direction is within 60″ of right ascension 83.24980°, declination
   −5.05609°.
9. **Given** a console with a simulated mount, synced, at latitude 40° and longitude −75° at
   2026-01-16T02:00:00Z, whose session's target is `12h -60d`, **When** a client posts `/api/track`
   with `{"on":true}`, **Then** it is refused with the error
   `12h00m00.0s -60d00m00s is below the horizon`, and the mount's axes have not moved.
10. **Given** a simulated imaging camera and mount, with the session's target `M42 34' W 20' N`,
    **When** a client starts an imaging run, **Then** the run reaches `stacking` with the imaging
    sensor's true centre within 110″ of right ascension 83.24980°, declination −5.05609° (the
    run's own centring tolerance is 90″, and M42 itself is 39′ away).
11. **Given** a synced console with an imaging plan of one item,
    `{"target":"m42 20'n 34'w","duration_s":3600}`, **When** the plan is started and its run begins,
    **Then** the plan's item has the `name` `M42 34' W 20' N` and at least one span of hours, the
    session's target id is `M42 34' W 20' N`; and, while the plan runs, putting the target
    `M42 34' W 20' N` answers 200, and putting `M42 34' E` answers 409 with
    `an imaging plan is running: stop it first`.

### User Story 2 - MCP, the README and the glossary say what a sky position is (Priority: P2)

As someone driving the console through an MCP client, I learn from the tools and the README that a
target can be a sky position, and how to type one.

**Why this priority**: a client that is not told will not try it. **Independent Test**:
`crates/finder/tests/mcp/sky_positions.rs`, new, under `cargo nextest run`.

**Acceptance Scenarios**:

1. **Given** a console over MCP, **When** a client calls `set_target` with
   `{"target":"M42 34' W 20' N"}` and then `search_targets` with `{"q":"05h33m -05d03m22s"}`,
   **Then** the first answers a target whose id is `M42 34' W 20' N`, and the second answers
   `targets` equal to the JSON that `GET /api/targets` answers for the same query, one target with
   the id `05h33m00.0s -05d03m22s`.
2. **Given** the list of MCP tools, **When** a client reads it, **Then** the description of
   `set_target` is `Set or clear only the observing session's target: a catalog id, a planet's name such as Saturn, or a sky position: coordinates such as 05h33m -05d03m, or an offset from a catalog object such as M42 34' W 20' N.`,
   the description of `search_targets` is `Search the target catalog by name or catalog id. The planets whose name the query begins come first, each at its place now. A query that is a sky position is answered first with that position.`,
   the description of
   `set_imaging_plan` contains `each a catalog id, a planet's name or a sky position`, and that
   tool's schema describes an item's `target` as `A catalog id, a planet's name or a sky position.`
3. **Given** the imaging plan's request check, **When** an item's `target` is the number 42,
   **Then** it is refused with `target must be a catalog id, a planet's name or a sky position`.
4. **Given** the README, **When** it is read, **Then** it has a section `## Sky positions` after
   `## Planets` and before `## Setup checklist` that contains each of `05h33m00.0s -05d03m22s`,
   `05:33:00 -05:03:22.0`, `83.25d -5.0561d`, `M42 34' W 20' N`,
   `Bare numbers are refused, because they could be hours or degrees`, `at most 600′ each way` and
   `A sky position does not move`.
5. **Given** the glossary, **When** it is read, **Then** its Target entry says
   `a catalog object, a planet or a sky position`, and a `**Sky position**:` entry stands after
   `**Planet**:` and before `**Site**:`, beginning
   `A place on the sky given as J2000 coordinates, or as an offset from a catalog object, as a target.`
6. **Given** `PRODUCT.md`, `docs/console-tour.md` and `docs/guide/console.md`, **When** they are
   read, **Then** `PRODUCT.md` lists sky positions among what is built and no longer lists
   `typed RA/Dec` as out, the tour's Target row and its *Adding targets* entry each name a sky
   position, and the guide says ``A sky position is a target too: `set_target` takes `M42 34' W 20' N`.``

### User Story 3 - The page takes and shows a sky position (Priority: P2)

As the observer at the telescope with a phone, I type a position in the target search, see how it
was understood and whether it is up, and choose it.

**Why this priority**: MCP can already do it after US1; the page needs its hint and its symbol.
**Independent Test**: `crates/finder/web/src/components/SkyPosition.test.tsx` and
`crates/finder/web/e2e/sky-position.spec.ts`, both new.

**Acceptance Scenarios**:

1. **Given** the target sheet with an empty search, **When** it opens, **Then** its status reads
   `Search by name, NGC, IC or Messier number, a planet's name, or a sky position such as 05h33m -05d03m.`
2. **Given** the target sheet and a console that answers a search with one sky position of the id
   `05h33m00.0s -05d03m22s`, class `pointable`, **When** the observer types `5h33m -5d03m22s` and
   presses the result, **Then** before the press the result shows `05h33m00.0s -05d03m22s` and
   `Sky position · Pointable`, no `mag`, and an icon of class `icon-position` drawn as one path
   `M-8 0H8M0 -8V8`; and the press puts `{"target":"05h33m00.0s -05d03m22s"}`.
3. **Given** the chart of a solved frame with a session target of the family `position` on it,
   **When** it is drawn, **Then** the target's mark has the class `object-position`, one plus-shaped
   path in its symbol, and the target's id as its label.
4. **Given** the plan's Add form with an empty Target field, **When** the observer presses
   *Add target*, **Then** the alert reads
   `Give a target: a catalog id such as M42, a planet's name, or a sky position such as 05h33m -05d03m.`
   and nothing is sent.
5. **Given** the simulated console with the site set and a 390 by 844 page, **When** the observer
   searches the target sheet for `M42 34' W 20' N` and presses the first result, **Then** the sheet
   closes, `GET /api/session` has the target id `M42 34' W 20' N`, the page shows a region whose
   name begins `Target M42 34' W 20' N`, and the page is no wider than 390 pixels.
6. **Given** the simulated console's page at 390 by 844 with the target `M42 34' W 20' N` chosen,
   **When** full-page screenshots are taken by day and in night mode, **Then** the day one has more
   than 10,000 pixels with some green or blue, or red above 226, and the night one has none.

### Edge Cases

- **A position half typed in the search box** is either not a position yet, and the search answers
  what the catalog has, or already a shorter one: `05h33m -05d` on the way to `-05d03m`. The row
  shows the canonical text, `05h33m00.0s -05d00m00s`, before it can be chosen.
- **A valid position that is the wrong one** cannot be detected. The result's row shows the
  canonical text and its class, and choosing a target moves nothing: GoTo is a separate press.
- **A position that never rises, is too low, or is near the Sun** is a target like any other, and
  is refused by the same checks with the same words, with the position's text as its name.
- **The same place as a catalog object** is still a sky position: choosing it is a change of target.
- **Rounding.** Canonical coordinates are kept to 0.1 s of right ascension and 1″ of declination,
  at most 0.9″ from what was typed; offsets to 0.1′, at most 4.3″. Both are well inside an
  imaging run's 90″ centring tolerance. The place is always worked out from the canonical text.
- **Offsets near a pole** are true distances on the sky, measured on the plane that touches it at
  the object, not differences in right ascension. NGC 188 in US1-S4 pins it.
- **Run folders** replace every character that is not a letter or digit with `-`
  (`crates/finder/src/imaging/run.rs:452-456`), so `+` and `-` look alike in a folder's name. The
  UTC start still makes each folder's name its own, and the run's record holds the id.
- **Putting an older console back.** An older build does not know a stored sky position, and sets
  the whole session file aside as `.bad` (`crates/finder/src/session.rs:2624-2632`), losing the
  site and the pointing model with it. The README says to choose a catalog object first.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Wherever the console looks up a target from text (the session's edit and its stored
  target, the plan's guard on the session's target, the plan's items and their hours), it SHALL use
  one lookup that answers a planet or catalog object as today, then a sky position given as
  coordinates (FR-002), then one given as an offset (FR-004). Text that is none of these SHALL be
  refused with today's words, `unknown target` and the text quoted as today, and change nothing.
- **FR-002**: Coordinates SHALL be a right ascension and then a declination, J2000, separated by
  spaces, a comma, or nothing where a unit ends the first. Right ascension is hours with optional
  minutes and seconds (`h`, `m`, `s`), or two or three numbers joined by colons, or a number of
  degrees with `d` or `°`. Declination is an optional sign (`+`, `-` or U+2212), then degrees with
  optional minutes and seconds (`d` or `°`; `m`, `'`, `’` or `′`; `s`, `"`, `”` or `″`), or two or three
  numbers joined by colons. No sign means north. Case does not matter; spaces may stand between
  parts written with units and between a number and its unit; seconds need minutes; right ascension
  takes no sign; each of the two may be written in any of its forms; and only the last part of each may
  have a decimal fraction. Right
  ascension SHALL be from 0 to under 24 h (360°), minutes and seconds under 60, and declination
  from −90° to +90°. Numbers with neither units nor colons are not a position (D1).
- **FR-003**: Coordinates' id SHALL be `HHhMMmSS.Ss ±DDdMMmSSs`, in ASCII, rounded to 0.1 s and 1″
  with carries, right ascension wrapped at 24 h and a zero declination written `+`; and the
  target's place SHALL be the one that id says, so that looking up an id answers itself.
- **FR-004**: An offset SHALL be a catalog object's id (any that is found today), then a space or
  comma, then one or two distances, each a number with a unit (`'`, `’`, `′` or `m` for arcminutes, `d` or `°` for degrees) and
  a direction `N`, `S`, `E` or `W`, at most one east or west and one north or south, in either
  order. Spaces and commas are optional elsewhere. Each distance, rounded to 0.1′, SHALL be at most 600′,
  and one at least SHALL not be zero. An offset from a planet is not a position (D4). Its id SHALL
  be the object's Messier number, or its id when it has none, then the east or west distance, then
  the north or south one, in arcminutes with no trailing `.0`, a zero one left out, as
  `M42 34' W 20' N`.
- **FR-005**: An offset's place SHALL be the point on the plane tangent to the sky at the
  object's place that lies the tangent of each distance from it, east toward increasing right ascension and north toward the pole.
- **FR-006**: A sky position's target SHALL have kind `Sky position`, code `Position`, the new
  family `position`, the constellation that holds its place, and no Messier number, common name,
  size, position angle, magnitude or `body`. It does not move with time.
- **FR-007**: A search whose whole query is a sky position SHALL answer that position first, with
  its class now, then what it answers today, within the same limit.
- **FR-008**: GoTo, Track, centring, imaging runs and the imaging plan SHALL take a sky position as
  they take a catalog object, with the same checks and refusals. No check SHALL be skipped or added.
- **FR-009**: The MCP descriptions, the plan's refusal, the README, the glossary, `PRODUCT.md`, the
  console tour and the console guide SHALL name a sky position beside a catalog id and a planet's name, in the
  words US2 gives, and the README SHALL say how to type one, its limits, that it does not move, and
  to choose a catalog object before putting an older console back.
- **FR-010**: The page SHALL say in the target sheet's hint and the plan form's empty-target words
  that a sky position can be typed, and SHALL draw the family `position` as a plus, in lists and on
  the chart, in the colour group of stars and planets by day and red at night. No new control is
  added (D5).

### Key Entities

- **Sky position**: a J2000 place given as coordinates or as an offset from a catalog object, and
  a target known by its canonical text.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The observer sends the telescope to a place with no catalog entry with the same
  presses as for M42, on the page and over MCP.
- **SC-002**: The nine panels of a mosaic of M42 can be set as nine items of one imaging plan, each
  named so that the observer can tell which panel it is.

## Assumptions

- Catalog places are J2000, and the few arcseconds a catalog may change by between releases do not
  matter to an offset.
- No catalog id begins with a digit, so coordinates never hide an object: the first column of
  `crates/finder/data/openngc.csv` has none, and planets are looked up first.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/targets.rs::lookup, crates/finder/src/imaging/plan.rs]}
  implements: [FR-009]
US3:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/targets.rs::lookup, crates/finder/src/catalog.rs::Family]}
  implements: [FR-010]
```

Three stories, width 2, longest chain 2 (US1 → US2, US1 → US3). US2 and US3 build side by side and
write no file in common. US1 alone already serves MCP clients and the plan. Between US1's merge and
US3's, a position's row on the page has no icon; everything else about it works.
