# A tour of the console page

The console is one web page. A page bar at the bottom of the screen (in the top bar on a wide
screen) moves between its pages, and which pages it offers follows the session kind:

- **Start** (`/start`): the session kind and the setup checklist, step by step;
- **Observe** (`/`): where the telescope points, the target, GoTo, Track and what to look at next;
- **Image** (`/imaging`): imaging runs, the imaging camera, focus, centring, calibration and the
  stack. Imaging sessions only, once a scope node is paired.

Two more pages open from links:

- **Settings** (`/settings`), from the top bar: minimum altitude, chart rotation, the imaging run's
  centring limit, the scope node, the imaging camera's sensor, recording and MCP;
- **Tools** (`/tools`), from Start or Settings once a scope node is paired: aligning the finder
  camera, focusing either camera, and testing the solver on still frames.

An old `/setup` link opens Start.

A new page is being tried beside this one, at `/new.html`. This tour does not cover it:
[the console reference](../crates/finder/README.md#the-new-page) says what it does.

Every open copy of the page, on a phone or a laptop, shows the same observing session, as does
an AI assistant connected over MCP. A move made from one shows up on the others.

It is built for one hand in the cold, glancing between the eyepiece and the screen:

- Where the telescope points comes first, and the proof (the matched stars drawn on the frame)
  second.
- Night mode keeps everything red and dim.

To try every part without hardware, run `finder --simulate` ([quick start](guide/quick-start.md#2-the-whole-system-simulated)).

When the console listens on the network, another device first sees **Pair with the finder
console**: type the **Console token** once and press **Pair**. The browser keeps the pairing
for that address or name ([the console manual](guide/console.md#open-it-from-a-phone)).

## The top bar

Always visible, left to right:

| Control | What it does | When it shows |
|---|---|---|
| **Finder** | Home: the Start page. | Always |
| **Target** | Opens **Choose a target**: search Messier, NGC, IC and common names from OpenNGC, or a planet's name, or type a sky position such as `05h33m -05d03m`. Each result says whether it is pointable now, below the horizon, too low, inside the Sun guard, or needs a site. | Always |
| Site chip | Goes to Start, to set the site. | Until a session kind is chosen |
| **Settings** | Opens Settings. | Always |
| Page bar | **Start**, with how many steps are done (such as 3/6), **Observe** and **Image**. | Start always; Observe once a session kind is chosen; Image in an Imaging session with a scope node paired |
| "Moved by an MCP client" | Says that an AI assistant is moving the telescope, and with which tool. | While an MCP client moves the mount |
| **Stop** | Stops both axes, Track, GoTo and any MCP motion. If the node doesn't confirm, it tells you to press again, then to switch off the mount's power. | Whenever the mount may move |
| **Night** | Red-on-black night mode. It follows the device's dark setting until you choose, and is remembered per device, not per session. | Always |

Under it, the **status bar** reads the rig: Scope node, Mount, Finder camera, Imaging camera and
MCP, each up, worth a look or down. On a phone it shrinks to a count such as "All up" or "5 up".
Tap it for the **Status** panel: a row for every part, with what it is doing or what to try
([the console reference](../crates/finder/README.md#status)).

A **Drawn sky** banner appears on every page when the console runs with `--mount-sky`. It says
that the stars come from the mount's encoders, not the camera.

## Start

The page a night begins on, and the one the console opens on until the first live solve.

**Session kind** comes first: **Visual session** (an eyepiece at the focuser) or **Imaging
session** (the imaging camera at the focuser). The kind sets the checklist below it and the
pages in the page bar.

The **setup checklist** follows. Each step reads Done, Not done, Skipped or Next, and the next
step opens by itself; tap any other to open it. An Imaging session has seven steps. A Visual
session has five, without ⑤ and ⑦.

| Step | What you do there | Done when |
|---|---|---|
| ① **Equipment & site** | Reminders (covers off, level the base, 12 V before USB) and the **Site**: type latitude and longitude (east positive), or use this device's location (HTTPS or localhost only). **Open Status** checks the rig. **Push-to only** is for a night without a mount, and drops ④. | The site is set, and the scope node, the star database, the mount and (imaging) the imaging camera are up |
| ② **Focus the finder camera** | The finder camera's focus aid: turn the focuser one way until the star size has passed its lowest and risen again, then come back to the lowest. | Focus has been passed and come back, or ③ is done ("Good enough · focus anyway?") |
| ③ **First solve** | Watch the finder camera solve. **Camera field** and **Database range** warn when the live field is near or outside the pattern database's range. A finder camera setting you changed shows beside its recommended value, with a button to go back to it. | The first sync: with the mount still, a live solve becomes one. Push-to only: a live solve |
| ④ **Improve GoTo** | **Mount and pointing model**: the mount's state, the model's syncs, base tilt and RMS residual, and how many more syncs the fixed terms need. **Second sync** turns the telescope 90° or more in azimuth and solves again, to fit the base tilt. | The base tilt is fitted |
| ⑤ **Focus the imaging camera** | The imaging camera's **Focus** block, and Track. | The focus star has passed through focus and come back, or a focus check reads good |
| ⑥ **Line up** | Visual: the **Aim point**. Centre a star in the eyepiece and tap it on the live photo. Imaging: the finder alignment, as on Tools, which needs an imaging solve first. | The aim point is tapped, or measured with the alignment Done |
| ⑦ **Darks & flats** | The **Calibration** block. Optional. | A master dark matches the camera's settings |

A step can be skipped (**Undo skip** takes it back). A focus or line-up result from an earlier
night shows as kept: **Keep** it, or **Redo** the step. Below the list, links open Image and
Tools, and **More** holds the resets:

- **Start setup again**: re-opens every step and clears nothing;
- **Forget aim point**: clears the aim point and its aim readings;
- **I changed the optics**: re-opens the focus and line-up steps, sets aside their kept results,
  and forgets tonight's focus record and the imaging scale;
- **Reset night's model** and **Reset fixed terms**: start the pointing model over.

## Observe

### Where it points

With no target, the page opens on **Pointing at**: the constellation, RA and Dec (J2000), and
how long ago the frame solved. Before the first live solve it says "Waiting for the finder
camera's first live solve", and "Pointing stale" when no live solve has arrived for five
seconds.

### The chart

The live frame, drawn with its proof. **Layers** turns each layer on or off:

- **Grid**: the RA/Dec grid.
- **Matched**: catalog stars matched to the frame, with names.
- **Unseen**: catalog stars that should be visible but weren't detected.
- **Deep sky**: Messier, NGC and IC objects in the field.
- **Centroids**: the detected stars.

The chart also carries:

- a compass, a scale bar and the centre reticle;
- the target's reticle, or an arrow at the edge when the target is off the frame;
- the **aim mark**: where the eyepiece or imaging camera points in the finder's frame;
- an up and right mark, once a site is set;
- the imaging camera's field outline, once the aim point is measured.

### Target guidance

Takes the place of Pointing at once a target is chosen. It shows:

- what the target is, and whether it is pointable;
- **push-to directions** from where the telescope points now: which way to turn and tilt (for
  example "right 2.7° · down 1.4°"), how far away the target is and the pointing's age, then
  "On target" with the distance;
- or the reason it can't be pointed at: the Sun guard, no site, below the horizon or the
  minimum altitude (with rise, transit and set times).

With a mount connected, it adds **GoTo**, **Track** and **Nudge**:

- **GoTo**, named for the target (such as **GoTo M42**), slews to the target and corrects from
  fresh solves until it is within 60″. Its status reads Slewing, Solving, Correction n, then On
  target with the distance, or the reason it failed. When a guard refuses, the button is
  disabled and shows the reason. Once it lands, **GoTo again** and **Next target** follow.
- **Track** keeps the target where it is in the field. It shows its state (armed and waiting
  for GoTo, waiting at the keyhole near the zenith, or tracking), **Recenter** after a push by
  hand, and, when Track ends, the reason.
- **Nudge** opens arrows that move the telescope one step up, down, left or right: **Fine 30″**
  or **Coarse 4′**. **Arrows follow** sets whose up and right they mean: the mount, the finder
  camera or, with an imaging camera, the imaging camera. With Track on, Track holds the new
  place.

### Below the chart

- **In the field:** the named objects inside the frame, and the star count.
- **What to look at next:** objects just off the frame, and objects like the target ("Like
  M42: other diffuse nebulae") that are up now, each with its own GoTo.
- **Search every target** opens Choose a target.
- **More:** the solve's details (field of view, roll, scale, matched stars and residual), the
  turn and tilt, Track's readout (the tracking error over the last minute, the field rotation
  and, once the imaging camera's sensor is entered in Settings, the longest exposure before a
  pixel of smear), the full In the field list, and the finder camera's live photo.

## Image

A line under the title says when imaging isn't ready, for example "The scope node is not
connected" or "has no imaging camera". From the top:

1. **Imaging run.** One button runs the whole sequence: slew, track, check focus, solve, centre
   the target, then stack.
   - Before a run: choose **Subs to stack** or **Minutes to stack** (default 120) and whether to
     **Keep every sub**. The page estimates the disk the subs will take.
   - During a run it shows the stage, subs stacked and dropped, the time, and the tracking error,
     the focus and the sensor temperature.
   - **Stop imaging run** ends it, after a confirming second tap. Track stays on; the top bar's
     **Stop** stops the mount.
   - At a focus pause: **Check focus again** or **Go anyway**.
   - If the last run didn't finish, the block says so.
2. **Imaging frame.** **Take imaging frame** and **Abort exposure**, the frame's progress
   (exposing, receiving, saved), and a preview. In night mode, **Hold to see colour** shows the
   true colours for up to 10 seconds. This, and the same control on the stack, are the only
   exceptions to the red-only rule.
3. **Preview frames.** **Start preview frames** takes imaging frames one after another at the
   camera's settings, shown and never saved, to focus or frame by eye. **Stop preview frames**
   ends them.
4. **Stack.** **Start stacking** and **Stop stacking** run a live stack outside a run.
   - **Stop after (subs)** ends the stack by itself once that many subs are stacked.
   - **Track here** shows while the mount is connected, Track is off and no target is chosen.
     It turns Track on where the telescope points: it holds the place of the finder camera's
     latest live solve, with no GoTo.
   - Colour gains for red, green and blue, and a stretch, then **Apply colour**.
   - It counts dropped subs by reason (for example not solved, too few stars, soft, or taken
     while the mount was not steady).
   - The stacked picture, with Hold to see colour at night, and **Save picture** and **Save
     stack (FITS)**.

Then a list of rows, each with a one-line state. Tap a row to open it:

- **Focus.** Needs an imaging solver.
  - **Focus** follows one star: Rough shows the whole frame and a close-up until a star can be
    picked; Fine follows it in a window and shows the middle of its last five sizes.
  - **Pick another star** picks a different star and starts its history and best again.
  - **Stop focus aid** while Fine reads the field once, for at most fifteen frames, judging
    each settled reading against the focus record and noting in it the median of the last five
    readings held, once five are held, then puts the camera's settings back. A region fixed by
    hand stays fixed; a sparse field shows a whole-frame size and keeps nothing. Stopping while
    Rough reads no field.
  - The star's size is never judged and never the record; compare it with its own best.
- **Centre.** With Track on, take an imaging frame and solve it, then press the button that names
  the target (for example **Centre M42**), or tap a point of the solved frame. It needs no solve
  of the finder camera. It is hidden during a run, which centres by itself.
- **Calibration.** Take and manage master frames.
  - **Take darks** with the telescope covered.
  - **Take flats** with a label for the optical setup, then **Take the flats' darks**.
  - The block says which masters the latest frame would get. **Remove** a master you don't want.
  - **Take them anyway** overrides a dark test that thinks light is getting in.
- **Camera & settings.** The camera's model, sensor size, pixel size, bit depth and colour
  pattern, its sensor temperature and the cooler's state. Then exposure, gain, offset, binning,
  cooler and set temperature, showing only the controls the camera has, and two more:
  - a **forwarding limit** in KiB/s, which paces frames over the link;
  - **Also keep each imaging frame at the scope node**.

**More**, at the bottom, holds:

- **Nudge**: the same arrows as Observe's, following the imaging camera first.
- **Imaging solve.** **Solve imaging frame** gives the centre, orientation, scale and star
  count. The first solve keeps the scale and measures the aim point: where the imaging camera
  points in the finder's frame. A new aim point waits until Track is off.
- **Tracking from the subs.** Each sub's solve can steer Track.
  - It shows what is steering and why steering is paused, the tracking error and drift, and the
    longest exposure the tracking allows.
  - Settings: corner smear in pixels, **Steer the tracker from the subs**, and tuning.
- During a run, the Stack block's controls.

The Image page refreshes once a second.

### The imaging plan

An imaging plan is a list of targets for one night. It starts one imaging run at a time: of
the targets up now, the console starts the one that sets soonest.

Under the imaging run, while no run is in progress, a closed **Imaging plan** row reads "no
targets", or for example "3 targets · ready". Tap it to open it.

- **Adding targets.** Type a catalog id such as M42, a planet's name, or a sky position such
  as `M42 34' W 20' N`, in **Target**. Choose its share: **Time** (with **Minutes**, 5 to 720),
  **Until it sets** or **Subs**. Set **Keep every sub** and press **Add target**. The list shows
  each target's share and what it keeps, with **Remove**.
- **Adding a mosaic.** For a picture larger than one imaging frame, type a catalog object,
  press **Mosaic** and give **Columns** and **Rows**. A map of the panels appears, north up and
  east left, panel 1 at the north-east corner: press a panel to give it half the share, again for
  stars only (a quarter of the share, at least 5 minutes, mainly for its stars), and again to
  leave it out, which can leave a gap, mostly at a corner. Give each panel's **Minutes** or
  **Subs** and press **Add target**. The list shows the mosaic as one target with the sky it
  covers. The console makes it a grid of panels spaced by the imaging frame's size, so solve one
  imaging frame first, on any night.
- **Before the start.** The block shows the night ahead: each expected run with its times,
  astronomical dawn and sunrise, any target that falls short of its share, and the disk space
  the night needs. **Rest the telescope when the plan ends** is on for a new plan.
- **Start imaging plan** starts it. When Focus the imaging camera, Line up or Darks & flats is
  not done on Start, it asks first: **Start anyway** or **Not now**.
- **While it runs.** The block moves above the imaging run. It says what the plan is doing (the
  target it is imaging and until when, the next target and when it can start, or why it
  paused), then each target's stacked time or subs and status, and the plan's alerts. Image is
  laid out as during a run and hides what could end the night by mistake: the imaging frame,
  preview frames, the Stack block, Focus, Centre, Calibration and Nudge. The run reads "Started
  by the imaging plan" and has no stop of its own.
- **Stop imaging plan** ends it. When the plan is set to rest, it asks first:
  **Stop and rest the telescope**, **Stop and leave it where it is** or **Not now**. The top
  bar's **Stop** ends the plan with nothing moved.
- **The rest.** When no target can run again, or at astronomical dawn, the plan stops its run
  (saving the stack), turns Track off, moves the telescope to its rest and turns the cooler
  off. The rest points toward the visible pole, due north or due south, 1° above the minimum
  altitude. With **Rest the telescope when the plan ends** off, the telescope stays where it
  points with Track off: cap the tube before sunrise.
- **After it ends**, the block keeps the ending's words and the progress.
  **Plan this list again** sets the same list again, ready to start.
- **Carrying on.** A start begins every target from zero. To image only what is left of an
  ended plan, as for a mosaic that needs another night, start it with `carry_on` true: MCP's
  `start_imaging_plan`, or `POST /api/imaging/plan/start` with `{"carry_on":true}`. Changing
  the list, or planning it again, starts the count again; saved stacks stay.
- **Joining a mosaic.** The console does not join the panels. Each panel's runs save their own
  stacks, which the plan lists in `saved_runs`; join them outside the console, for example in
  Siril.

## Settings

In order down the page:

| Section | What you do there |
|---|---|
| **Minimum altitude** | The lowest altitude GoTo and Track will point at, 0–80°, default 15°. |
| **Chart rotation** | Turn the live chart and photos to match how the camera sits in its holder. |
| **Centring** | How many solves in a row an imaging run's centring waits without getting nearer before it gives up, 2–12, default 4. Raise it when the finder camera is slow; a console restart sets it back to 4. |
| **Scope node and camera** | Pair with a scope node (address, token) and set the finder camera's exposure, gain and detection threshold. Shows Connected or Disconnected, the camera model and stars per frame, and flags out-of-range values. |
| **Imaging camera** | The imaging sensor's size and pixel pitch, used only by Track's longest-exposure readout. |
| **Recording** | Record the night's star frames for later replay and, while recording, save three raw frames. |
| **MCP** | The address to give an MCP client. Says when it is reachable only from this machine, when MCP is off, and which host names are allowed. |

Once a scope node is paired, a **Tools** link under the title opens the Tools page. The site
is set on Start, in ① Equipment & site.

## Tools

Three blocks:

- **Align the finder camera.** Imaging frames show where the imaging camera points from the
  finder camera's centre. Turn Track off, press **Start aligning**, then turn the finder
  camera's ring screws until it says Done. Nothing moves the telescope.
- **Focus a camera.** Choose **Finder camera** or **Imaging camera**.
  - The finder camera's focus aid reads its live frames and says whether the stars are sharper
    or softer than before the last change, and when focus has been passed and come back.
  - The imaging camera's is the Image page's **Focus** block.
- **Testing.** Solve a sample frame or a picture of your own and chart it, to test the solver
  without the telescope: **Chart the Orion sample**, **Open your own frame** (JPEG, PNG, BMP or
  PNM, up to 32 MB, with the field of view and detection threshold to use), or a frame from
  **Sample frames**. When a frame doesn't solve, **Try again at 5σ** (or 3σ) retries with a
  lower threshold. A tested frame never replaces the live one. The last line names the pattern
  database in use.

Without a scope node there is no link to Tools; open `/tools` directly.

## Night mode

Night mode turns the whole page red on black and dims it, photos included, with no white
flashes. It protects dark adaptation at the eyepiece. Hold to see colour on the imaging frame
and the stack is the one deliberate exception.

## Notices

On every page:

- a session error (for example, a refused setting);
- in the top bar, "The mount did not confirm Stop" and **Moved by an MCP client**;
- the status bar, when a part is worth a look or down;
- the **Drawn sky** banner.

On their own page:

- **Pointing stale**, when live solves stop: Observe;
- the field warning: Start, in ③ First solve;
- "That frame did not go through", with **Try again**: Tools › Testing;
- "The last imaging run did not finish": Image.

## For the details

[`crates/finder/README.md`](../crates/finder/README.md) has the exact behaviour behind every
control: API routes, refusal messages, file formats, imaging-run states and endings.
[`GLOSSARY.md`](../GLOSSARY.md) defines the terms used on the page.
