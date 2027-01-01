# plate-solver

The vocabulary of plate-solver: the solver that works out where a camera points from the stars in its frame, and the finder console that uses it to find, reach and follow objects with a telescope.

## Language

### Observing

**Target**:
The one object the observer has chosen to go to next: a catalog object, a planet or a sky position. Objects the console proposes are suggestions until one is chosen.
_Avoid_: desired object, goal

**Planet**:
One of the seven planets, Mercury to Neptune, as a target: chosen by its name, with a place the console works out at each moment, since it moves against the stars.
_Avoid_: solar-system object, body (except in code), wanderer

**Sky position**:
A place on the sky given as J2000 coordinates, or as an offset from a catalog object, as a target. It does not move, and it is known by its canonical text, such as `05h33m00.0s -05d03m22s` or `M42 34' W 20' N`.
_Avoid_: custom target, waypoint, coordinate target

**Site**:
Where the telescope stands on Earth, as latitude and longitude (east positive).
_Avoid_: location, observer

**Observing session**:
One night's shared state at the telescope (the site, the target, and later the camera, mount and calibration), the same for every phone and laptop connected to the console.
_Avoid_: settings, per-device state

**Pointable**:
Of a target: at or above the minimum altitude and outside the Sun guard right now, so the console will point the telescope at it.
_Avoid_: reachable, visible

**Minimum altitude**:
The lowest altitude the observer will point at, one number for the whole sky (default 15°). Below it a target is too low; below 0° it is below the horizon.
_Avoid_: altitude limit, horizon limit

**Sun guard**:
The console's standing refusal to point at the Sun or move the telescope near it, and to make any motorised move while the Sun is up. Always on, with no override from the page or an MCP client. Under `finder --mount-sky --mount-sky-night`, started with `--covers-on`, it checks the Sun of the night clock: the observer has confirmed the telescope is covered.
_Avoid_: sun warning

**Push-to**:
Moving the telescope by hand, following the console's directions from where it points to the target.
_Avoid_: manual slew

**Turn**:
A direction of motion in azimuth: clockwise or anticlockwise, as seen from above. The
page prints a clockwise turn as "right" and an anticlockwise one as "left", as the
observer faces where the telescope points.
_Avoid_: pan

**Tilt**:
A direction of motion in altitude: up or down.
_Avoid_: raise, lower

**GoTo**:
The console bringing the target to the aim point with the mount's motors: slew, solve, correct, until the target is within tolerance.
_Avoid_: slew (a GoTo usually takes several)

**Slew**:
One motorised move of the mount toward a position.
_Avoid_: GoTo (the whole closed-loop procedure)

**Sync**:
Tying the mount to the sky with one plate solve: a solved star frame from the scope node together with the mount's axis positions at that moment, taken while both axes are nearly still. Frames uploaded by hand are not syncs.
_Avoid_: align, alignment (alone: the finder alignment turns the finder camera on the tube)

**Pointing model**:
The fitted relation between the mount's axis positions and where the telescope points on the sky. Every sync refines it, and it replaces the hand controller's star alignment.
_Avoid_: star alignment, mount model, alignment (alone: see Finder alignment)

**Base tilt**:
How far, and toward which azimuth, the mount's base is off level (TPoint's AN and AW). Fitted once two syncs of one zero-point epoch lie at least 90° apart on the azimuth axis, up to 6°.
_Avoid_: tilt (alone: that is a direction of motion), level error

**Zero points**:
The azimuth and altitude axis readings that correspond to true north and the horizon (TPoint's IA and IE).
_Avoid_: offsets, home position

**Zero-point epoch**:
A stretch of the night over which one set of zero points holds. A slip opens a new one.
_Avoid_: session, alignment (alone: see Finder alignment)

**Fixed terms**:
The pointing model's terms that belong to the telescope rather than the night (collimation, axis non-perpendicularity, tube flexure, the finder camera's rotation on the tube), kept across nights.
_Avoid_: permanent model

**Slip**:
A sync far enough from the model's prediction that the axes must have moved without their readings following, as after a push by hand or a power cycle. Before the base tilt is fitted, a sync a quarter turn round on the azimuth axis is one only when the tilt it fits is over 6°.
_Avoid_: lost alignment

**Apparent altitude**:
The altitude with atmospheric refraction added, where the telescope must actually point. Pointability is judged on the geometric altitude.
_Avoid_: refracted altitude

**Latest pointing**:
Where the most recent solved frame points: its J2000 RA and Dec at the aim point, the frame's time on the console's clock, and its altitude and azimuth at that time when a site is set.
_Avoid_: current position, last solve

**Counted pointing**:
Where the pointing model puts the telescope from the axis positions alone, read about four times a second: it follows a slew while no frame solves, and it is only as good as the model.
_Avoid_: live position, mount position

**Tracking**:
The mount following the target across the sky so that it stays at the aim point.
_Avoid_: tracking mode (that is the solver's hinted solving)

**Tracking error**:
How far the sky at the set point is from the target, as east and north arcseconds at a stated time. While a stack runs it comes from each sub's imaging solve and steers the tracker; otherwise the tracker steers on the finder camera's live pointing.
_Avoid_: guide error, guiding, drift (that is how far the target moves during one sub)

**Followed push**:
A push by hand of more than the push threshold while Track is on, after which Track holds the place the telescope was left at until the observer turns Track on for the target again, or an imaging run goes back to its target by itself once the telescope has been still for 1 minute. For a planet, that place moves on with the planet.
_Avoid_: drift, pushed target

**Aim point**:
The spot in the finder camera's frame where the main telescope is looking: the centre of the imaging camera's sensor, or of the eyepiece's view when no imaging camera is attached. The console measures it from an imaging solve and a live pointing of the same moment; without an imaging camera the observer sets it by tapping a centred star. Moves bring the aim point, not the boresight, onto the target.
_Avoid_: telescope boresight, frame centre

**Chart rotation**:
How far a nudge turns the finder camera's frame, in degrees counter-clockwise, before its arrows are read in it, to match how the camera sits in its holder: `chart_rotation_deg` in the session, which only the API sets. Taps and the aim point stay in the frame's own pixels.
_Avoid_: turn (the base's motion in azimuth), roll (the solve's angle to north)

**Imaging angle**:
How far the imaging camera's frame is turned from the finder camera's frame, about the line of sight. Measured together with the aim point.
_Avoid_: camera rotation (the finder camera's rotation on the tube is a fixed term), roll (that is a solve's angle from celestial north)

**Set point**:
Where on the imaging camera's sensor the imaging run wants the target, and where a sub's tracking error is measured from. The sensor's centre unless the run names another place.
_Avoid_: lock position, guide position, aim point (that is a spot in the finder camera's frame)

**Imaging run**:
The console's whole procedure from a chosen target to a saved stack: GoTo, tracking, the focus check, centring the target on the imaging camera's sensor, and stacking subs until it is stopped. On the page it is a photograph.
_Avoid_: session (that is the observing session), sequence, capture, job

**Imaging plan**:
An imaging plan is a list of imaging targets for one night. It starts one imaging run at a time: of the targets up now, the one that sets soonest. A mosaic's panel may have to end before it sets, when the camera's frame no longer lies along its cell, and the plan keeps the time the panels need. On the page it is tonight's list.
_Avoid_: night plan, schedule, sequence, queue

**Mosaic**:
A picture larger than one imaging frame, made of panels. In the imaging plan it is one item that becomes a grid of panels around a catalog object, each imaged by its own imaging runs; the console does not join the panels, whose stacks are joined outside it.
_Avoid_: panorama, mosaic (for the sensor's colour pattern: that is the Bayer mosaic)

**Panel**:
One imaging frame's place in a mosaic, numbered from the upper left of the camera's picture, along each row, the upper row first; a mosaic with a typed step lies with north up and is numbered from its north-east corner. In the imaging plan it is one target, a sky position offset from the mosaic's object.
_Avoid_: tile, pane

**Cell**:
A panel's own piece of the mosaic's grid, as wide and high as the grid's two steps. On a grid that is fixed and was not typed as a step, a panel is photographed only while its cell lies inside the camera's frame.
_Avoid_: square (a cell need not be one), tile

**Rest**:
The direction where an imaging plan leaves the telescope at its end, toward the visible pole, with Track off, before sunrise.
_Avoid_: park

### Equipment

**Finder console**:
This project's app: it shows where the telescope points and what is there, and moves it to targets. "The console" for short.
_Avoid_: Finder (alone), the app, the server

**Page**:
What the console serves at `/`, the same night on every phone and laptop: it says in one line what is going on and offers one button for what comes next. It has its own plain words for some of the terms here, and those entries say so.
_Avoid_: UI, front end, web app

**Finder camera**:
The camera that gives the console its view of the sky, attached to the scope node, whether it looks through the finder scope or through its own lens.
_Avoid_: guide camera, finder (alone)

**Finder scope**:
The small optical scope on the telescope tube. Named only when the optics matter.
_Avoid_: finder (alone)

**Imaging camera**:
A camera at the main telescope's focuser, used for photographs. The scope node takes its exposures and relays them; the console saves, solves, calibrates and stacks them.
_Avoid_: main camera

**Scope node**:
The small computer riding on the telescope that runs the finder camera and the mount link: it finds the stars in each frame and carries out the console's axis commands.
_Avoid_: the Pi (that is just today's hardware), agent, rig

**Simulator**:
A stand-in scope node, for a desk or CI: a simulated mount, deliberately off level and with an aim-point offset, and star fields drawn from the catalog for wherever it points.
_Avoid_: mock, emulator

**Scope link**:
The token-paired gRPC link (`scope_node.v1`) between the finder console and the scope node.
_Avoid_: agent link, RPC

**Star frame**:
One exposure as the scope node sends it: its id, exposure start and end on the node's clock, the settings it was made with and its centroids.
_Avoid_: frame (alone), image

**Preview**:
An occasional small JPEG of a star frame's image, which the page shows as the finder camera's picture, or a colour JPEG of an imaging frame, for the page and MCP clients.
_Avoid_: thumbnail, live view

**Recording**:
One folder of what the console saw between the observer's start and stop: each star frame's centroids, settings and axis counts, each live solve and each preview, kept for later tests.
_Avoid_: capture, log, session

**Raw frame**:
The 8-bit gray pixels of one star frame, exactly as the scope node's detector read them, saved on request as a PNG next to that frame's line, or measured by the finder camera's focus aid.
_Avoid_: raw (alone), RAW file, full-resolution preview

**Imaging frame**:
One exposure from the imaging camera as the scope node relays it: its samples exactly as the camera delivered them, before any colour processing, with its exposure start and end on the node's clock and the settings it was made with.
_Avoid_: frame (alone), image, star frame (the finder camera's), raw frame (the finder camera's 8-bit pixels)

**Preview frame**:
An imaging frame taken only to be looked at, while the observer focuses or frames by eye: the console makes its preview and its crop, keeps them in memory, and saves nothing of it, at the console or at the scope node.
_Avoid_: live view, snapshot, test frame

**Crop** (of a preview frame):
The 200 × 200 cells of a preview frame around its brightest part, one picture pixel a 2 × 2 cell of the Bayer mosaic or one sample of a mono frame, for the eye to judge focus on.
_Avoid_: zoom, close-up, full-resolution preview, region of interest (that is the camera's)

**Sub**:
An imaging frame taken for a stack. On the page it is a photo.
_Avoid_: light, light frame, subframe

**Dark**:
An imaging frame taken with the telescope covered, to record the sensor's own signal. A **master dark** is the average of a set taken with the same settings.
_Avoid_: dark frame (in code and specs; fine in prose to the observer)

**Flat**:
An imaging frame of an evenly lit field, to record vignetting and dust shadows. A **master flat** is the average of a set, less its own dark. One from before the optics last changed is set aside: it is kept, and no imaging frame gets it.
_Avoid_: flat field

**Offset level**:
What a sample reads with no light and no time to gather any: the median of the **offset frame**, a dark of the camera's shortest exposure that the console takes before the darks it means to average. Those darks are checked against it.
_Avoid_: bias (alone), bias frame, pedestal, black level

**Flat label**:
The short name the observer gives the flats taken through one optical train, kept with their master flat.
_Avoid_: flat name, profile, train (alone)

**Calibration library**:
The console's master darks and master flats, each kept with a record of how it was made: the camera, gain, offset, binning and set temperature, and for a master dark its exposure.
_Avoid_: calibration set, dark library

**Bad-pixel map**:
The samples of an imaging camera's sensor that read high whatever the light, found in a master dark and kept with it. A sub's bad pixels are replaced from neighbours of their own colour before the sub is turned into colour.
_Avoid_: defect map, hot-pixel list, cosmetic correction

**Stack**:
The picture built from a run's subs: each calibrated, turned into colour, rotated and shifted into place by its imaging solve, and averaged with outliers rejected.
_Avoid_: live view, integration, master light

**Reference sub**:
The first sub a stack accepts. Every later sub is rotated and shifted onto its grid by the two subs' imaging solves.
_Avoid_: reference frame, key frame, master

**Imaging solver**:
The part that works out where an imaging frame points. Today it is the ASTAP program.
_Avoid_: plate solver (alone: the finder camera's solver is this project's own)

**Solver port**:
The hardware-neutral way the console asks an imaging solver for an imaging solve or a star measure. A **solver adapter** speaks one solver's own interface behind it, such as ASTAP's or the simulator's.
_Avoid_: driver, backend

**Imaging solve**:
Where an imaging frame points: the J2000 RA and Dec of its centre, the angle of its up direction east of celestial north, and its scale in arcseconds per pixel.
_Avoid_: plate solve (alone), WCS

**Focus reading**:
The median size of the stars in an imaging frame's focus region, as a half-flux diameter: in arcseconds, or in sensor pixels until the console knows the scale; for the finder camera, of the stars the scope node found in one of its raw frames, in the finder camera's pixels. Smaller is sharper.
_Avoid_: focus score, HFD (alone), FWHM

**Focus region**:
The part of the imaging camera's frame where focus readings are taken: the tile of a full frame with the smallest reading. A tile asked for is read for that run only.
_Avoid_: focus box, ROI (alone)

**Focus record**:
The smallest reading noted for this imaging camera on this telescope: tonight's, and the earlier nights', each with the altitude it was read at when known. It is noted from the median of the last five readings held, once five are held, not from a settled reading. A reading is judged against tonight's part whenever tonight has one, else the earlier nights', carried to the reading's altitude when both altitudes are known; never against an absolute number; a pass through focus on the focus aid or the focus star marks tonight's part passed.
_Avoid_: best focus, focus target

**Focus aid**:
A loop of short exposures following one focus star, reading the focus region, or reading the finder camera's raw frames beside the live solve, with the size, the best so far and the trend shown while the observer turns the focuser.
_Avoid_: autofocus (there is no motor), focus mode

**Focus star**:
The one star the observer turns the focuser by, followed in a small window of the imaging camera's frame. Its size is the middle of the last five measured window frames, never a focus reading and never the focus record.
_Avoid_: guide star, focus reading (for this star's size)

**Field read**:
The one search and read of the focus region that ends a focus star's run the observer stops while Fine: search for the sharpest tile, then read it for at most fifteen frames, judging each settled reading and noting in the focus record the median of the last five readings held, once five are held. With five never held, show the last settled reading and note nothing. On a sparse field, show the whole frame's reading and keep nothing.
_Avoid_: focus check (which notes nothing)

**Clock offset**:
Node time less console time, taken from the least-delay heartbeat exchange of the last 8 s.
_Avoid_: clock skew, drift

**Live pointing**:
A latest pointing made from a star frame, timed at its mid-exposure mapped to the console's clock.
_Avoid_: live position

**Mount port**:
The hardware-neutral way the console moves a mount: two axes, each able to report its position and capabilities, go to a position, move at a rate and stop.
_Avoid_: driver, mount API

**Mount adapter**:
The part that speaks one mount's own protocol behind the mount port, such as Sky-Watcher's motor-controller protocol or the simulator's.
_Avoid_: driver

**Camera port**:
The hardware-neutral way the scope node takes frames from a camera: a stream of star frames from the finder camera, and exposures on request from the imaging camera.
_Avoid_: driver

**Camera adapter**:
The part that speaks one camera's own interface behind the camera port, such as the Arducam's, the simulator's, or INDI's for an imaging camera.
_Avoid_: driver, plugin, provider

**Axis position**:
An axis's own reading of where it is, in the mount's frame rather than the sky's. The pointing model turns axis positions into a direction on the sky.
_Avoid_: mount alt/az, encoder alt/az

**MCP client**:
A program that calls the console's MCP tools, such as a Claude session on the owner's laptop or an app on the phone. On the console's own machine it needs no token; from another device it presents the console token. It passes the same guards as the page, so it can move the telescope nowhere the page could not.
_Avoid_: agent, the AI (alone), bot

**Console token**:
The secret every device other than the console's own machine presents before the console answers it: typed once into the console's pairing prompt, which the browser then keeps in a cookie, or sent by an MCP client as a bearer token. The console keeps it in `console-token` in its state folder. Typing it into a browser pairs that device with the console, which is not the scope link's pairing of the console with a scope node.
_Avoid_: password, PIN, API key, node token

**MCP tool**:
One action the console offers MCP clients, passing through to one of the console's own actions or one of the scope link's mount calls.
_Avoid_: command, endpoint

**Direct axis move**:
Moving an axis to an axis position, or at a rate for a set time, asked for by axis rather than by target, or both axes by one nudge's step. MCP clients ask for the first two; a nudge with Track off is the third. Each needs a sync and passes the same guards as a GoTo.
_Avoid_: raw move, manual slew

**Nudge**:
One press of a nudge arrow: the telescope moves one step on the sky, fine 30″ or coarse 4′, up, right, down or left in the view the arrows follow: the mount's own, as the page's do (up is higher altitude, right a clockwise turn), the finder camera's frame turned by the chart rotation, or the imaging camera's frame from its latest solved imaging solve. With Track off it is a direct axis move; with Track on the place Track holds moves by the step and Track makes it. A nudge is never a sync, never a slip and never read as a push.
_Avoid_: jog, slew, manual move

**Centring from an imaging solve**:
Bringing a place, the session's target or a point of the latest solved imaging frame, to the imaging camera's set point from that frame's imaging solve alone: the place Track holds becomes that place, and Track steps the telescope by what the solve says lies between them. It needs no live pointing and is never a sync; the finder camera's first solve within a minute after it takes the aim point from the place Track holds. Once the relation has measured the aim point, a centring leaves it as it is.
_Avoid_: recentre (the imaging run's Track off and on to a new aim point), slew to solve, plate-solve sync

**Purpose label**:
The short word an exposure is asked for with, saying what it is for: `frame` and `probe`, and later `focus`, `dark`, `flat`, `sub`, `run`,
`align` and `preview`.
_Avoid_: frame type (that is INDI's), kind

**Lease** (on the imaging camera):
The console's record of which one of its procedures is taking exposures with the imaging camera: the focus aid, a set of darks or flats, the stack, the imaging run or the finder alignment. A second taker is refused with the holder's name. A single imaging frame holds none.
_Avoid_: lock, reservation, mutex

**Finder fix**:
One live solve of the finder camera as the console's history keeps it: when its star frame was taken, and how it maps the sky onto the finder camera's frame.
_Avoid_: sample, sync (that ties the mount to the sky)

**Star measure**:
The median half-flux diameter, in pixels, and the star count that a solver adapter reports for an imaging frame or a region of one.
_Avoid_: focus reading (that is in arcseconds, for the focus region), HFD (alone)

**Aim reading**:
One reading of the aim point and the imaging angle, taken from an imaging solve and the finder camera's live solves of the same moment. The console smooths the last few into the aim point it uses.
_Avoid_: measure (that is the star measure), sample, calibration

**Relation** (between the cameras):
What the console keeps between the finder camera and the imaging camera: the scale an imaging solve measured, the aim readings held, and from them the aim point and the imaging angle.
_Avoid_: alignment (the finder alignment is the procedure, not what is kept), calibration, offset

**Solve hint**:
What the console tells the imaging solver before an imaging solve: where to look, how far around it, and how tall the field is, each when known.
_Avoid_: seed, guess, prior

**Solve sidecar**:
The file beside a saved imaging frame that records its imaging solve, or why it failed. The imaging frame's own file is never rewritten.
_Avoid_: header update, WCS file

**Finder alignment**:
Imaging frames taken while the observer turns the finder camera's ring screws, with Track off, each showing where the imaging camera's centre lies from the finder camera's centre, also off the finder camera's frame, until it holds in the middle of the frame.
_Avoid_: relation (that is what the console keeps between the cameras), collimation, calibration

**Focus check**:
A verdict against the focus record from imaging frames taken without the observer, 1 s each, as the focus aid's are, unless the request names another exposure. It reads the focus region; the whole sensor, its stars allowed 10% wider, when the region shows too few; and, for a request that names no exposure, the whole sensor at the imaging camera's exposure, at most 10 s, when 1 s shows too few there too. Each of the three takes up to nine frames, judged at the first settled reading, else by the middle size of the nine. In frames longer than 1 s it never reads `clearly_out`.
_Avoid_: autofocus (there is no motor), focus test

**Collimation check**:
Photos of an artificial star out of focus, taken without the observer, each showing as a ring how far the main mirror's axis misses the middle of the picture, read once on each side of focus, and whether the last turn of a knob helped. Not the pointing model's collimation term, which is a fixed term of where the telescope points.
_Avoid_: collimation (alone: see Fixed terms), star test

**Settled reading**:
The median of three focus readings taken one after another at one focuser position. The focus aid shows it and judges it against the focus record; the record is noted instead from the median of the last five readings held, once five are held.
_Avoid_: average, smoothed HFD

**Status**:
Every part of the rig read at once, each a row with its state, up, look or down, and its words: what it is doing, or what to try, in groups such as the mount or the finder camera. The console judges every row in one place, by one rule; `GET /api/status` and the MCP tool `get_status` read it.
_Avoid_: health (alone), dashboard

**Node health**:
What the scope node reads of the computer it runs on, through the scope link's health service: its uptime, the firmware's throttled bits now and at boot, the temperature, the free space of its data folder, whether its clock is synchronised, its INDI servers and its UPS board.
_Avoid_: telemetry, the Pi's status

**Accessory**:
A device plugged into the scope node's computer besides its cameras and the mount, such as the dew heaters. The scope node knows it by its USB name, lists it with its kind and model, and runs it only when the console says so. A night never waits for one.
_Avoid_: peripheral, add-on, gadget, plugin

**Dew heaters**:
The kind of accessory that keeps optics clear of dew: a box with an air sensor and sockets, each with a heater that keeps one surface just above the dew point. On **automatic** the box sets both heaters from its own sensor; **by hand** each keeps the level it was given.
_Avoid_: dew controller, dew straps (those are the heaters alone), heating

### Solving

**Centroid**:
Sub-pixel `(y,x)` location of a detected star.

**Saturated star**:
A star whose brightest pixels read 250 or more, the finder camera's one saturation level, so its top is flat. 051's focus aid measures none; the scope node's detection keeps one that cedar-detect's gates set aside, by its brightness, when it is round or lies along the frame's trail, dark around and whole in the frame.
_Avoid_: blown star, overexposed star

**Pattern**:
A group of 4 stars used as a matching unit.

**Pattern key / geometric hash**:
The 5 sorted, quantized, normalized edge ratios of a pattern; the content-addressable, rotation- and scale-invariant fingerprint.

**Edge**:
Angular distance between a pair of pattern stars (6 per pattern).

**Largest edge**:
Max of the 6 edges; the normalizer and an angular-size (→FOV) proxy.

**Hash table / pattern catalog**:
Open-addressed array mapping pattern-key hash → pattern.

**Probing**:
Open-addressing collision resolution: quadratic (`hash+c²`) or linear (`hash+c`).

**Verification star**:
A catalog star kept densely for Stage-B match counting.

**Attitude / rotation matrix**:
3-axis orientation relating camera and sky frames.

**Boresight**:
The camera optical axis direction (image center). The eyepiece's centre is the aim point, not the boresight.

**Roll**:
Rotation about the boresight relative to celestial north.

**FOV**:
Field of view (horizontal unless stated); **diagonal FOV** = `fov·√(w²+h²)/w`.

**Proper motion**:
Slow apparent stellar motion; catalogs give epoch position + annual rate.

**Lost-in-space**:
Solving with no prior attitude (the mode implemented here).

**Hinted solving**:
Solving a frame with a prior estimate of where it points, such as the previous frame's attitude; the opposite of lost-in-space.
_Avoid_: tracking mode

**Hot pixel**:
Defective sensor pixel bright in isolation; must not be mistaken for a star.

**Cluster-buster**:
Density thinning so dense clusters (e.g. Pleiades) don't monopolize pattern generation/selection.
