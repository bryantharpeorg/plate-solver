# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + TypeScript + Vite for the page, with its own stylesheets, served by the Rust `finder`
binary (axum). The page's production build is not committed: `npm ci && npm run build` in
`crates/finder/web` writes it, and a release build of `finder` embeds it. Cargo compiles
without it, so Rust-only work never needs Node, but such a binary serves no page. The user
ruled out plain HTML/CSS/JS ("bland, and scalability suffers")
and delegated the framework: React was chosen for the ecosystem the later pieces need (live
camera view, mount controls, an AI chat panel, offline use) and because v1's `ps-web` already
proved this shape in this repo.

## Users

One amateur astronomer, the project's maintainer, with a Sky-Watcher 400P (16-inch) GoTo
Dobsonian and a finder camera. They use the console at the telescope at night and indoors at a
desk, on an Android phone or a Windows laptop.

## Product Purpose

The finder console turns one camera frame into where the telescope is pointing, what is in
and near the field, and what to look at next. Paired with the scope node it solves the finder
camera's live stream, and over the API and MCP still frames as well. From those it gives push-to
directions, drives GoTo and Track, runs an imaging camera from focus to a live stack, and lets
an AI assistant steer over MCP. A SkySafari link and voice mode are still to come.

Its page leads through a night. Somebody comes outside with a phone, starts up, focuses, and
photographs a target or looks at one. The page works out what comes next, says it in one line
and offers one button for it, so that it is as easy as asking an assistant. Success: at a
glance, the user can see what the telescope is doing and what to do now.

## Positioning

The solver behind it gives cedar's answers on cedar's reference frames and runs fast enough
for a live camera stream (`docs/solver.md`), and the console goes past push-to to
closed-loop GoTo, tracking, imaging and AI-steered observing.

## Operating Context

- At the telescope: red light only, phone in one hand, glancing between eyepiece and screen.
  The internet is often there but never needed.
- Indoors: desk in normal light, a Windows laptop (WSL2) or phone browser.
- The Raspberry Pi 5 rig, at the telescope since 26 November 2026 (ADR-0001,
  `docs/architecture.md`):
  - a Raspberry Pi 5 riding on the telescope runs both the console and the scope node;
  - the scope node runs the finder camera (a ZWO ASI120MM Mini behind a 40 mm guide scope) and
    the imaging camera (a ZWO ASI071MC Pro), both through INDI, and a USB cable straight to the
    mount's motor controller; it finds the stars in each finder frame and carries out axis
    commands;
  - the console solves, keeps the pointing model, plans moves, runs imaging and serves the page
    and MCP;
  - a laptop opens the page over an SSH tunnel and a paired phone over the network, and they
    share one observing session.
- The first rig is still supported: the console runs in WSL2 on the laptop, and a scope node on
  a Raspberry Pi 3B+ runs an Arducam OV5647 finder camera with a 16 mm lens (on its CSI ribbon),
  the mount's USB cable and the imaging camera, all on one Wi-Fi network.
- The site is typed once (the console has no GPS); time comes from the console's clock.
- Out of scope for now: SkySafari's link, the voice assistant and the mobile app. They will
  use the same pointing state when they come. AI clients already reach it over MCP.

## Capabilities and Constraints

- Solve a frame: star detection and a lost-in-space solve with no pointing prior; RA/Dec,
  roll, field of view, matched catalog stars, residuals, timing.
- On the page the picture comes first: what the finder camera or the imaging camera sees, a star
  chart, or the photograph as it grows. Below it one line says what is going on, and one wide
  button is what comes next. The steps are Start, Focus, Choose and Shoot with a camera in the
  focuser, and Start, Align, Choose and Look with an eyepiece.
- A solve's answer over the API and MCP holds its proof: the detected stars, the matched catalog
  stars with names, and the Messier objects in the field. The page says how many stars the
  finder camera matches, and names what is in its picture.
- Next targets: the page has the best one for right now picked already, and lists what is up now
  and what comes up later tonight. At the eyepiece it names what is close by.
- Works offline: the page loads nothing from another host.
- The default database covers 10–30° fields; frames from other cameras need a matching one,
  and the console uses whichever loaded database fits (047). The Raspberry Pi 5 rig's finder
  camera sees 1.6° wide, or 2.6° with its reducer, with a database built for each; the first
  rig's 16 mm lens gives 13.0° × 9.8°, inside the default.
- Built in four steps (specs 012–015, landed 2026-10-30 to 11-03; `openspec/project.md` §3):
  1. Targets and push-to, with no hardware: search OpenNGC (Messier, NGC, IC, common names)
     for a target, learn whether it is pointable (above the minimum altitude, default 15°,
     and outside the Sun guard, which is always on), and get "34° right" and "12° up" from
     where the last frame points. The page asks for the site once, on Start. The site and the
     minimum altitude can be changed behind the dots, under **Mount**, **Place**.
  2. Live finder: the scope node streams star lists from the finder camera, the console
     solves them live, and the aim point (the eyepiece's spot in the finder camera's frame)
     is set by tapping a centred star.
  3. GoTo: no star alignment; every solve is a sync, a pointing model is fitted from them,
     and the console drives the 16-inch Dob's two axes in a closed loop to within 1′.
  4. Tracking: pointing-model rates corrected by solves every 1–5 s, with the field rotation
     and longest exposure reported for an imaging camera.
- MCP (016): an AI assistant gets the console's actions as tools, through the same guards.
- Imaging (030–043): an imaging camera through INDI; every frame saved as FITS, with ASTAP
  solving the subs and any frame asked about; a focus aid, darks and flats, a live stack placed
  sub by sub from each sub's own solve, tracking steered from the subs, and one-button imaging
  runs from GoTo to a saved stack. In red light every photograph is red as well. Up close it
  shows its own colours while a finger rests on **Hold for colour**, the one exception.
- Imaging plan (077, 079, 092): a list of imaging targets for one night, which starts one
  imaging run at a time. The page calls it tonight's list.
- Mosaics (095, 101): one item of the imaging plan becomes a grid of panels around a catalog
  object. Asked for without a step, the grid is laid along the camera's frame as it will lie
  while the panels are photographed. The first stacked photo fixes it; a panel is then
  photographed only while its cell lies inside the frame, and the night is planned around
  those hours. It can be asked for over several nights, each taking every panel. An ended plan
  can carry on another night with what is stacked (`carry_on`, over MCP and the route). The
  console does not join the panels: their saved stacks are joined outside it.
- Planets (060): Mercury to Neptune are targets by name, and GoTo and Track follow them. The
  page finds the Moon by its name, too, and sends the telescope to where it stands.
- Sky positions (094): J2000 coordinates, or an offset from a catalog object, are a target that
  GoTo, Track and the imaging plan take.
- Dew heaters (099): a Pegasus Pocket Powerbox Micro on the scope node's computer runs two
  heaters by itself from its own air sensor. The console finds it, says what is wrong with it,
  and sets the heat by hand or back to automatic over the API and MCP.
- A simulated scope node (`finder --simulate`) stands in for the telescope at the desk and in
  CI.
- Still out: named stars as targets, and the Moon by name over the API and MCP; a horizon that
  varies by direction; a field derotator (Track reports the longest exposure instead); SkySafari,
  voice mode, the mobile app.

## Brand Commitments

None yet. The repository is `plate-solver`; the app is the finder console.

## Evidence on Hand

- 21 cedar sample frames in `reference-solutions/cedar-solve/examples/data/medium_fov/`;
  20 solve at the default threshold, as they do in cedar; `roof.jpg` solves only at 5σ.
- The benchmark against cedar in `docs/solver.md`, given as ratios from one machine.
- Real-sky results from the first rig, 12 to 14 Nov 2026, in
  `docs/field/2026-11-13-first-light.md`: live solving, push-to by hand and eight small powered
  moves. Track was used on a later night, 20 Nov, for about 13 minutes at 14–24″ RMS
  (`docs/field/2026-11-20-driveway-track.md`).
- Real-sky results from the Raspberry Pi 5 rig (`docs/hardware.md`): GoTo and Track at the
  telescope since 26 Nov 2026, with imaging focus, imaging solves and live stacks; whole imaging
  runs since 7 Dec 2026, the longest so far stacking for 2 h 20 min on 15 Dec 2026. The
  imaging plan and the page as it is now have run only on the simulator.
- A real night frame from the finder camera is in `fixtures/scope-node/`. Never imply hardware
  results beyond the field reports and the hardware page.

## Product Principles

1. Prove, don't claim: the page shows what the telescope sees, and a solve's answer lists the
   stars it matched.
2. Night comes first: nothing on screen may break dark adaptation.
3. Glanceable first, detail on demand.
4. Every view is a client of the same pointing state that SkySafari, the mount and the AI
   will use.

## Accessibility & Inclusion

- Red light is red-only and dim, with no white flashes, photographs included.
- Large touch targets for one-handed use in the cold (inferred).
- Light and dark meet WCAG AA contrast; red light trades contrast for dark adaptation
  (inferred).
