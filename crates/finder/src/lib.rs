//! The finder console: it solves the finder camera's frames, points the telescope and
//! runs the imaging camera, for its web page, for MCP clients and over its JSON API.
//!
//! The `finder` binary serves the page and the JSON API over its loaded pattern
//! databases. The page is a React app in `web/`; `npm run build` writes its production
//! build (`web/dist/`, not committed), which a release binary embeds. The crate compiles
//! without it, so building it never needs Node; such a binary serves no page.
//!
//! * `GET /api/health`: the first database, every database, and how many samples there are.
//! * `GET /api/samples`, `GET /api/samples/{name}`, `GET /api/samples/{name}/thumb`: the
//!   sample frames, and previews of them.
//! * `POST /api/solve`: a multipart frame (an `image` file or a `sample` name) and
//!   options, answered with a [`solve::SolveReport`].
//! * `GET /api/similar?id=M42&lat=&lon=&time=`: objects like a given one, ranked for an
//!   observer, answered with a [`catalog::SimilarReport`].
//! * `GET /api/session`: the shared observing session's site, minimum altitude,
//!   canonical target, latest pointing (initially null) and console time in Unix seconds.
//! * `PUT /api/session`: a JSON partial edit with `site`, `min_alt_deg` or a target id
//!   such as `"M42"`. Omitted fields remain; `site: null` and `target: null` clear them.
//!   Invalid fields answer 400, unknown targets 404, with a JSON `error` and no changes.
//!
//! * `POST /api/goto`: no body; start a guarded GoTo to the session's target.
//!   Requires the console's own origin, a connected mount, a sync and a pointable
//!   target while the Sun is down; refusals answer 409 with a JSON `error`.
//! * `POST /api/stop`: no body or origin restriction; always answers 200 and
//!   ends tracking and cancels a GoTo concurrently, without taking the motion lock.
//!   Sends `StopAll` at once, with 200 ms per attempt and 50 ms between attempts
//!   in a bounded 2 s round. Its own task survives the request going away.
//!   The reply waits for that round: `{"stopped":true,"acknowledged":true}` when
//!   the scope node answers OK or there is no scope link; otherwise
//!   `{"stopped":true,"acknowledged":false}` means the scope node did not answer and
//!   the mount may still be moving. Call Stop again. MCP `stop` and `stop_all`
//!   return the same reply. Session reads retain `goto` progress and its final
//!   error in arcseconds or halt reason.
//! * POST /api/record: {"on":true} or {"on":false}; records star frames, live reports and previews to a folder.
//! * POST /api/record/raw: {"frames":N}, N from 1 to 10; saves the next N star frames' pixels into the recording on.
//! * GET /api/status: every part of the rig at once, each row's state (up, look or down) and its words (071).
//! * GET /api/accessories: what is plugged into the scope node's computer besides its cameras and the mount, each with its state and, while it is ready, its readings (099).
//! * PUT /api/accessories/{id}: {"names":{"A":"..."}}, {"seen":true} or {"tonight":true|false}, or several of these; what each socket warms, that somebody has looked, and whether it is left out for the night (099).
//! * POST /api/accessories/{id}/use: {} or no body; have it started once more, once the telescope rests (099).
//! * PUT /api/accessories/{id}/dew: {"auto":true} or {"percent":{"A":50}}; set the dew heaters to automatic, or by hand at whole percents, whatever the telescope is at (099).
//! * DELETE /api/accessories/{id}: no body; forget one that is not plugged in (099).
//! * GET /api/imaging: the imaging camera's state, description, status, settings and latest imaging frame.
//! * PUT /api/imaging/settings: a partial edit of exposure_ms, gain, offset, binning, roi, cooler_on, set_temp_c, forward_kib_per_s and save_at_node.
//! * POST /api/imaging/frame: no body; take one imaging frame and save it as FITS.
//! * POST /api/imaging/abort: no body; abort the exposure or the imaging frame in flight.
//! * GET /api/imaging/frames/{id}/preview.jpg: a colour JPEG of one of the last eight imaging frames.
//! * POST /api/imaging/solve: no body; solve the latest imaging frame and write its solve beside it.
//! * POST /api/imaging/focus: {} or any of check, find, tile, star and exposure_ms; start the focus aid, with star follow one focus star and keep the telescope following the sky (`focus.aid.follow`), or with check a focus check.
//! * POST /api/imaging/focus/pick: {}; pick another star while the focus aid follows one.
//! * DELETE /api/imaging/focus: no body; stop the focus aid and put the imaging settings back.
//! * POST /api/imaging/collimation: {}; start the collimation check, which photographs an artificial star out of focus and says how far off the main mirror is. Needs --aperture-mm and --focal-length-mm.
//! * DELETE /api/imaging/collimation: no body; stop the collimation check and put the imaging settings back.
//! * GET /api/imaging/calibration: the calibration library's masters, the set being taken and what matches the latest imaging frame.
//! * DELETE /api/imaging/calibration/{id}: remove a master dark or master flat, or stop or drop the set with that id.
//! * POST /api/imaging/calibration/darks: {"count":N}, N from 3 to 64, and "anyway":true to pass the dark test; take darks at the settings in force and add their master dark.
//! * POST /api/imaging/calibration/flats: {"count":N,"label":"..."} to take flats, then {"darks":true} to take their darks and add the master flat.
//! * POST /api/imaging/stack: a JSON object with optional reject, focus_gate, gains and stretch; start the live stack, or change the gains and stretch of the one running.
//! * DELETE /api/imaging/stack: no body; stop the live stack and save it as stack.json, and with a sub stacked stack.fits, stack.png and stack.jpg.
//! * GET /api/imaging/stack/preview.jpg: the stack's latest picture as a colour JPEG at most 1920 wide.
//! * GET /api/imaging/runs: the finished pictures on disk, newest first, at most the newest 200.
//! * GET /api/imaging/runs/{folder}/picture.jpg: a listed folder's picture as a colour JPEG, at most 1920 wide, or at most ?width=N.
//! * GET /api/imaging/runs/{folder}/stack.fits: a listed folder's saved stack.
//! * PUT /api/imaging/steering: {"on":true|false,"smear_px":N,"step_share":N,"rate_share":N}, any of them; whether the subs steer the tracker, the corner smear that caps the exposure, and the two shares of the control law.
//! * POST /api/imaging/run: {"subs":N,"duration_s":S,"keep_subs":true}, each optional; start an imaging run on the session's target.
//! * DELETE /api/imaging/run: no body; end the imaging run and save its stack. It stops the mount only while the run still slews.
//! * POST /api/imaging/run/continue: {"anyway":false} checks focus again, {"anyway":true} goes on; from a focus pause only.
//! * GET /pair: the pairing prompt; POST /pair: a form with the console token, answered 303 with its cookie (056; only with a console token).
//!
//! A fresh session has no site, target or pointing and a 15° minimum altitude. Site
//! coordinates are `lat_deg` (±90°) and `lon_deg` (±180°, east positive); the minimum
//! altitude accepts 0–80°. Unknown fields are refused, including Sun guard overrides.
//!
//! Writes (`PUT /api/session` and `POST /api/solve`) enforce the same-origin rule:
//! an `Origin` must match the request's scheme, Host and port. With an Origin, Host
//! must also be an IP literal, `localhost`, or a DNS name explicitly allowed with
//! repeatable `--allow-host NAME` flags (for example `--allow-host laptop.local`).
//! A rejected origin or host answers 403 with a JSON `error`. Requests without an
//! Origin remain allowed for curl and Rust clients. Session edits require a JSON
//! content type; other media types answer 415 with a JSON `error`.
//! `/mcp` checks the same allowed names on every request, even without an Origin.
//! Library servers configure names with [`AppState::with_allowed_hosts`].
//!
//! With a console token ([`AppState::with_console_token`]), every request must
//! name an allowed host, and one from a peer that is not loopback must also present the
//! token, as the `console_token` cookie or a bearer header, before any route but
//! `/pair` and `POST /api/stop` answers ([`pairing`]).
//!
//! Every successful solve records the latest pointing: its sequence, solved frame,
//! J2000 RA/Dec, console time, and altitude/azimuth when a site is set. Its report
//! carries the sequence as optional `pointing_seq`; a frame that does not solve
//! leaves the pointing unchanged. Site edits recompute altitude/azimuth at the
//! frame's original time; clearing the site drops only those horizontal coordinates.
//!
//! The binary keeps site, minimum altitude and target in `session.json` under
//! `--state DIR`, defaulting to `$XDG_STATE_HOME/finder` or `~/.local/state/finder`.
//! Writes are atomic; unreadable state is reported on stderr and retained with a `.bad`
//! suffix. The library defaults to memory only; opt into persistence with
//! [`session::Session::with_state_file`] and [`AppState::with_session`]. What is kept of
//! the accessories is in `accessories.json` beside it: [`AppState::with_accessories_file`].
//! [`AppState::with_clock`] accepts an injectable [`session::Clock`] for tests and
//! simulations. The binary always uses [`session::SystemClock`] and has no fixed-clock
//! option. Time-dependent API defaults use the same clock.

pub mod accessories;
pub mod activity;
pub mod api;
pub mod catalog;
pub mod centre;
pub mod constellation;
pub mod databases;
pub mod ephemeris;
pub mod finder_focus;
mod focus_follow;
pub mod grid;
pub mod link;
pub mod live;
pub mod mcp;
pub mod mount_sky;
pub mod nudge;
pub mod overrides;
pub mod planets;
pub mod pushto;
pub mod recording;
pub mod samples;
pub mod session;
pub mod setup;
pub mod simulate;
pub mod sky;
pub mod solve;
pub mod stars;
pub mod status;
pub mod targets;
pub mod tracking;
pub mod tube_up;

pub use api::{router, AppState};

/// Pointing model fitted from scope-node syncs.
pub mod model;

pub mod goto;

/// The imaging camera as the console holds it (031).
pub mod imaging;

/// The console token's gate for devices other than the console's own machine (056).
pub mod pairing;
