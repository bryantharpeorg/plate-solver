---
name: Finder
description: The finder console, a field atlas of your own frame, in a day desk edition and a red-on-black night edition.
colors:
  paper: "oklch(98.4% 0.003 250)"
  paper-2: "oklch(95.8% 0.005 250)"
  ink: "oklch(19% 0.02 262)"
  ink-2: "oklch(41% 0.02 262)"
  ink-3: "oklch(60% 0.015 262)"
  rule: "oklch(86.5% 0.008 262)"
  nebula: "oklch(49% 0.12 158)"
  cluster: "oklch(57% 0.13 76)"
  galaxy: "oklch(53% 0.19 27)"
  alert: "oklch(53% 0.19 27)"
  photo: "oklch(13% 0.01 262)"
  on-photo: "oklch(95% 0.012 95)"
  on-photo-2: "oklch(80% 0.015 95)"
  grid: "oklch(84% 0.03 250 / 0.42)"
  nebula-photo: "oklch(81% 0.14 158)"
  cluster-photo: "oklch(87% 0.14 88)"
  galaxy-photo: "oklch(74% 0.16 27)"
  night-ground: "#000000"
  night-ground-2: "#140000"
  night-ink: "#e00000"
  night-ink-2: "#d40000"
  night-ink-3: "#a80000"
  night-rule: "#5a0000"
  night-on-photo-2: "#c00000"
  night-grid: "rgb(168 0 0 / 0.45)"
typography:
  display:
    fontFamily: "Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 680
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "\"tnum\" 1"
  chart-title:
    fontFamily: "Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 640
    letterSpacing: "0.3em"
    fontVariation: "\"wdth\" 118"
  headline:
    fontFamily: "Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 650
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
  body:
    fontFamily: "Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "\"tnum\" 1"
  body-quiet:
    fontFamily: "Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    letterSpacing: "0.12em"
  object-label:
    fontFamily: "Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 620
  edge-label:
    fontFamily: "Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 520
    fontVariation: "\"wdth\" 82"
rounded:
  none: "0px"
  focus: "3px"
  skeleton: "4px"
  sheet: "12px"
spacing:
  double-rule: "3px"
  chip-x: "10px"
  button-x: "16px"
  frame-x: "14px"
  frame-x-wide: "20px"
  row-y: "10px"
  chart-margin: "30px"
  column-gap: "40px"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "44px"
  button-hover:
    backgroundColor: "{colors.paper-2}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.ink-2}"
  button-primary-night:
    backgroundColor: "{colors.night-rule}"
    textColor: "{colors.night-ink}"
  chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 10px"
    height: "38px"
  chip-off:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
  switch:
    backgroundColor: "transparent"
    rounded: "{rounded.none}"
    width: "44px"
    height: "24px"
  switch-on:
    backgroundColor: "{colors.rule}"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "44px"
  list-row:
    textColor: "{colors.ink}"
    padding: "10px 0"
  list-row-selected:
    backgroundColor: "{colors.paper-2}"
  sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    width: "640px"
---

# Design System: Finder

## Overview

**Creative North Star: "The Field Atlas"**

The console is an atlas chart of the observer's own frame. The solve proves itself by drawing the sky's RA/Dec graticule and the atlas's deep-sky symbols over the real photograph, labelled at the edges in a paper margin the way a printed star atlas labels a chart. Everything around the chart is set like the atlas's own furniture: a double-ruled title block, hairline rules between entries, square ruled boxes for controls, black ink on cool paper.

The system ships in two editions of the same chart. The day edition is the desk edition: cool paper, near-black ink in three strengths, hairline rules, and the atlas's object colours (green nebulae, gold clusters, red galaxies) kept to object symbols and labels. The night edition is the field edition read under a red torch: black ground and red ink in three brightnesses, every token on the red channel alone, and photographs passed through a luminance-to-red filter so not one white pixel reaches the screen. Density is that of a reference chart: dense facts, tabular figures, few surfaces, no decoration. The confirmed rejection is the planetarium-app default of navy glass cards, cyan glow and starfield wallpaper.

**Key Characteristics:**
- An RA/Dec graticule and atlas symbols drawn over the real frame are the signature.
- Square ruled boxes in 1px ink; the only rounded thing is the dialog sheet.
- Flat: no shadows anywhere; depth is rule weight and tone.
- One family, Archivo Variable, worked through its width axis and italic.
- Two editions from one token set: day paper and ink, night red on black.

## Colors

A paper-and-ink palette with three atlas object colours, remapped wholesale to red on black at night.

### Primary
- **Chart Ink** (`ink`): text, every 1px ruled box, the chart's neatline and margin ticks, the primary button fill, focus outlines and text selection.

### Secondary
- **Nebula Green** (`nebula`, `nebula-photo` over the frame): diffuse, planetary and supernova-remnant nebula symbols and labels.
- **Cluster Gold** (`cluster`, `cluster-photo`): open and globular cluster and star-group symbols.
- **Galaxy Red** (`galaxy`, `galaxy-photo`): galaxy ellipses and labels.

The paper variants sit on paper in lists; the `-photo` variants are lightened to read over the dark frame.

### Tertiary
- **Alert Red** (`alert`): the error rule and its heading, the no-match warning icon. It shares Galaxy Red's value but is its own role.

### Neutral
- **Cool Paper** (`paper`): page ground, chips, the top bar, sheets.
- **Shaded Paper** (`paper-2`): hover fills, the selected list row, thumbnail placeholders.
- **Second Ink** (`ink-2`): secondary text, units, group titles, quiet notes, edge labels, an off chip.
- **Third Ink** (`ink-3`): dimmed symbols for targets below the horizon, scrollbar thumb.
- **Hairline** (`rule`): dividers between list rows, the top bar's bottom rule, the pressed fill, the switch's on track.
- **Frame Black** (`photo`): the ground under and around the photograph, label casings.
- **Frame Ink** (`on-photo`, `on-photo-2`): matched-star rings and names, and the compass and scale furniture (full); expected stars and detected centroids (second).
- **Graticule** (`grid`): RA/Dec lines over the frame, translucent.

### Night edition
Under `[data-theme="night"]` every token above is reassigned. `paper` becomes Night Ground (`night-ground`), `paper-2` becomes `night-ground-2`, the inks become Night Ink, Second and Third (`night-ink`, `night-ink-2`, `night-ink-3`), and `rule` becomes `night-rule`. All three object colours, `alert`, `on-photo` and the object `-photo` colours collapse to Night Ink, and `grid` becomes `night-grid`. Object families are then told apart by symbol shape alone. Photographs and thumbnails take the `#red-only` SVG filter (luminance into the red channel, scaled so white lands just under Night Ink; then luminance at or below 3% is black and the rest rises as a square root to the same white, so a picture's faint half stays visible in red while its sky stays black), and the pre-paint script and inline style set a black ground before any stylesheet loads.

The dimmer inks sit close to Night Ink so that secondary text keeps at least 3.5 : 1 on black; `on-photo-2` uses `night-on-photo-2` (`#c00000`).

### Named Rules
**The Objects-Only Colour Rule.** Green, gold and red belong to deep-sky objects. Chrome, controls and text stay in ink.

**The Red Torch Rule.** At night every pixel is red or black: no white, no other hue, and no token brighter than Night Ink. Anything new, images and embedded views included, must take a night token or the red-only filter before it ships. There is one exception. A picture from the imaging camera, an imaging frame's preview or a stack's picture, shows its own colours while the observer holds the Hold to see colour control under it, for at most 10 seconds a hold, and is red again the moment the control is let go. Nothing else on the page changes, nothing keeps colour on, and no other picture has the control.

**The Dim Primary Rule.** At night the primary button is a Night Rule block with Night Ink text, never a solid Night Ink fill. A full-ink block would be the brightest thing on screen.

## Typography

**Display Font:** Archivo Variable (with Archivo, ui-sans-serif, system-ui, sans-serif)
**Body Font:** Archivo Variable
**Label/Mono Font:** Archivo Variable, with the `wdth` axis condensed for chart edge labels and tabular figures on everywhere

**Character:** A single grotesque used the way an atlas uses one face: expanded and letterspaced for the chart title, heavy and tight for coordinates, italic for object names, condensed for the margin scale. Self-hosted, so it renders offline.

At night, body text is weight 540 and small text is a step larger: `text-xs` is 0.875rem (14px) and `text-sm` is 1rem (16px), up from 12px and 14px by day.

### Hierarchy
- **Display** (680, 2.75rem on wide screens and 2.35rem on phones, line-height 1, -0.02em): RA and Dec, and the focus reading on the Image page. Unit marks (h m s, ° ′ ″) are set at 0.5em in Second Ink and raised as superscripts.
- **Chart Title** (640, wdth 118%, 0.3em tracking, uppercase, 1.05 to 1.3rem): the constellation name, and the title of the no-frame and no-match blocks. It is the atlas's chart title, not a kicker.
- **Headline** (650, 1.125rem, -0.01em): section titles ("In the field", "What to look at next") and sheet titles.
- **Push** (600, 1.5rem, line-height 1.25): the push line in the guidance block, the
  largest text there.
- **Title** (600, 0.875rem, Second Ink): group titles inside a section.
- **Body** (400, 1rem, 1.45, tabular figures): list entries and prose. Prose is capped at 60ch.
- **Body Quiet** (400, 0.9375rem): the fact lines (Clauses) and quiet notes.
- **Label** (600, 0.875rem, 0.12em, uppercase, Second Ink): the coordinate labels RA and Dec only. The epoch "J2000" uses 0.75rem at 0.18em.
- **Object Label** (italic 620, 13 chart units, cased in Frame Black): Messier IDs on the chart, and object IDs in lists (italic 600).
- **Edge Label** (520, wdth 82%, 11 chart units, Second Ink): graticule values in the paper margin.

### Named Rules
**The Italic Object Rule.** Deep-sky object identifiers are always italic, on the chart and in lists. Star names stay upright.

**The Tabular Figures Rule.** `tnum` is on for the whole body. Coordinates, magnitudes and counts line up in columns.

## Layout

One column on a phone. On Observe, with a target set, the reading order is the target line (the region `Target <name>`), the live chart with its legend chips, `In the field`, `What to look at next`, and More. Without a target it is the region `Pointing`, the live chart with its legend chips, `In the field`, `What to look at next`, and More; `Search every target` follows the rows. More holds the chart header, the whole-degree turn and tilt, Track's readout, the field list and the live photo. From 64rem the main grid becomes two columns, `minmax(22rem, 30rem)` on the left for the target line or `Pointing` and the lists, and the chart on the right. The chart spans the rows and sticks while the left column scrolls. The page width follows the frame. `.page-width` caps at `min(90rem, 30rem + 2.5rem + (100dvh − 11rem) × frame aspect + 5rem)`, so a wide window holds the left column plus the chart at window height, centred. The chart is likewise capped at `(100dvh − 11rem) × aspect`.

Gutters are 1rem on phones, 1.25rem from 40rem and 2.5rem from 64rem. Vertical gaps are 1rem, 1.25rem and 2rem across those widths, with a 2.5rem column gap. The top bar is 3.5rem tall on phones and 4rem from 40rem. Sections stack at 1.5 to 2.5rem, and list rows have 10px of vertical padding over a 4-track grid (`1.5rem 3.25rem 1fr auto`: symbol, ID, name and detail, measure). The chart keeps a 30-unit paper margin round the frame for edge labels. Facts in a line are joined by centred dots that wrap only between facts, and no line starts or ends with a dot.

Breakpoints in use: 40rem (`sm`, wordmark and target label appear), 48rem (sheet centres), 64rem (`lg`, two columns), 80rem (the page bar moves into the top bar).

## Elevation & Depth

The system is flat and uses no box-shadows. Depth is drawn the way a printed chart draws it: 1px ink rules, a doubled rule (two 1px boxes 3px apart) for the title block, hairline dividers, and tone steps from Cool Paper to Shaded Paper to Hairline. On the chart, labels and leaders lift off the photograph with a stroke casing in Frame Black (`paint-order: stroke`) rather than a shadow. Modal sheets sit over a translucent ink backdrop by day (`ink` at 42%) and black at 80% by night.

### Named Rules
**The Neatline Rule.** If something needs separation, rule it. Use 1px ink for a box, the doubled rule for the title block, and the hairline between rows. Never a shadow, never a tinted card.

## Shapes

Every box is square: buttons, chips, the switch and its thumb, inputs, the chart frame and the title block all have 0 radius and a 1px ink border. The exceptions are functional. The dialog sheet rounds its top corners at 12px as a bottom sheet on phones, and all four from 48rem where it centres. Skeleton bars round at 4px, and the focus outline at 3px. A dashed border means "not drawn", following the atlas convention: a legend chip whose layer is off, expected (unseen) star rings, and open-cluster symbols. Deep-sky symbols follow the atlas set: a square for a diffuse nebula, a dotted circle for an open cluster, a crossed circle for a globular, an ellipse for a galaxy, a rayed circle for a planetary nebula, and a crossed square for a supernova remnant. They are drawn at a 1.6 stroke. UI icons sit on a 20-unit grid with a 1.6 stroke, round caps, in currentColor, inline SVG only.

## Components

### Buttons
Ruled, square and quiet. The ink does the work.
- **Shape:** square (0), 1px ink border, at least 44px tall, 16px side padding, weight 560, optional 18px leading icon with a 0.5rem gap.
- **Primary:** an ink fill with paper text. Hover goes to Second Ink. At night it is a Night Rule fill with Night Ink text and a Night Ink border, and hover goes to Night Ground 2.
- **Default:** transparent with ink text. Hover fills Shaded Paper and press fills Hairline, in 160ms on the expo-out curve. Disabled is 45% opacity.
- **Quiet:** transparent border, used for "Close" in sheets.
- **Link:** ink text with a 1px underline offset 0.2em, weight 560.

### Chips
- **Style:** a ruled box, 38px tall, 10px side padding, 0.875rem at weight 520, with a 1px ink border on Cool Paper. Used for the top bar's frame and site controls, and for the chart legend's layer toggles with a symbol swatch and a count in Second Ink.
- **State:** an off toggle (`aria-pressed=false`) takes a dashed Second Ink border, Second Ink text, a transparent ground and its swatch at 35%. Hover fills Shaded Paper.

### Switch
- **Style:** a square 44 × 24px ruled track with a 16px square ink thumb. When on, the track fills Hairline and the thumb slides 20px in 220ms on the expo-out curve. It carries Night mode, labelled "Night" with a torch icon on phones, and Track in the guidance block.

### Cards / Containers
- **Chart header:** the doubled-rule title block. Its padding is 10px, 14px and 12px (top, sides, bottom) on phones, and 12px, 20px and 16px from 40rem. It holds the chart title and J2000 on one line, RA and Dec at display size, a hairline, then two lines of facts, the second led by a check.
- **Lists:** no cards. Rows are divided by hairlines inside a top and bottom hairline. The selected row fills Shaded Paper.
- **Corner Style:** square. **Shadow Strategy:** none (see Elevation & Depth).

### Inputs / Fields
- **Style:** a 1px ink box, 44px tall, with a transparent ground, 12px padding and a trailing unit (°, σ) in Second Ink. The label above is 0.875rem at weight 600 in Second Ink.
- **Focus:** a 2px ink outline offset 2px on the field box.

### Navigation
- **Top bar:** sticky, Cool Paper ground, a hairline bottom rule. It carries the reticle mark and "Finder" (weight 600), opening Start, then the target-sheet button, the site chip while no session kind is set (also opening Start), the Settings link, the page bar from 80rem, Stop while the mount may move, and the Night switch. Its row and the status bar below it each cap at 90rem. On phones the wordmark and target button label are hidden to leave room for the controls.
- **Page bar:** the navigation named Pages, fixed at the window's bottom below 80rem and inside the top bar's row from 80rem. It links to Start and the typed pages offered by the session kind, with a progress badge on Start and an underline for the current page.
- **Status bar:** under the top bar's row on every page, a single summary button opens the nonmodal Status panel. Shapes distinguish Up, Look at this and Down, including in red-only night mode.

### Sheets
- **Style:** a native `<dialog>`, Cool Paper ground, 1px ink border, up to 640px wide (448px for the site sheet). It rises from the bottom on phones and centres from 48rem. The header row has a headline title, a quiet Close button and a hairline below. It enters with a 280ms rise and fade on the expo-out curve. The built target sheet searches the catalog as typed and shows its ordered answers as hairline-divided rows: family symbol, italic catalog and Messier IDs, common names, kind, magnitude and pointability class. Picking or clearing saves the shared session before closing; a failed save keeps the sheet open with an ink error.

### Chart (signature)
The frame sits inside a 1.4-unit ink neatline with a 30-unit paper margin. The RA/Dec graticule is drawn over the frame in Graticule, animating on in 900ms. Ticks and condensed edge labels sit in the margin on all four sides. Matched stars get solid Frame Ink rings with upright names. Expected stars get dashed rings at 70%, and detected centroids get small rings at 55%. Under those marks, every catalog star is a steady dot sized by brightness, in the group `g.star-dots`; the dots stay on every frame whether or not its star is matched or its layer chip is on. Messier objects get atlas symbols in their object colour with italic labels, and leaders run to labels set off in open sky. Compass and scale-bar furniture are in Frame Ink. Labels are laid out to avoid each other (`src/labels.ts`). A picked object thickens to 2.4. Marks ink in over 500ms after a 250 to 300ms delay. With reduced motion all animation is off.

At night, matched rings are 2.2px at full opacity and unseen stars are plain 1.2px rings at 55%, with non-scaling strokes; a picked star thickens to 3.2px. Edge labels are 127% of their inherited size (14px on screen), weight 640, in Night Ink. Star and object labels keep their sizes at weight 680. Furniture uses 1.8px non-scaling strokes, and the grid sits at 45% so the stars lead.

On the live chart, the grid draws in and the furniture inks in once, on the first solved
live frame. After that, marks that persist from frame to frame update in place, and only
a star or object new to the chart inks in. Through up to two unsolved live frames in a
row, the chart keeps the last live solve.

A star keeps its solid ring on the live chart through a frame that misses it, if it
was seen in two of the three frames before, for at most 10 s after it was last seen.
Tapping a solid ring the solver did not use says why it is solid.

### Guidance block — built
On Observe the guidance block is the target line, the region `Target <name>`. An ink-only ruled block leads the page when a target is set, before the chart. It names the target and kind, and prints the session's pointability class in Second Ink. Pointable guidance leads with the push in the observer's own directions, "right 2.7°
· down 1.4°", in the Push style, to a tenth of a degree. Under it, in Body Quiet, are
the distance left on the sky ("2.8° away") and the latest pointing's age; when both
rounded axes are zero the line reads `On target`. Without a pointing it asks for a live
solve, and a frame solved on Tools counts as no pointing here. Down targets show the
session's rising, transit and setting in device-local time to the minute; a target that
never reaches the minimum altitude says so. The Sun guard refuses directions within 15°
of the Sun. Without a site the block links to `/start`. The whole-degree turn and tilt
now read in More. Track, `GoTo <name>`, `or push the tube there`, Nudge, Next target and
the MCP note follow the status, with the region `Nudge` only while it is open; while
Observe's GoTo runs or has stopped, its GoTo card sits inside the target line with its
progress, its counted pointing and its corrections. It uses no object colours, fill or
shadow; night uses the existing red ink tokens.

### Observe page — built
`App` at `/` shows one target first. With a target, the target line names the region
`Target <name>`, its status and what to do next, then the live chart with its steady
dots and legend chips, `In the field`, `What to look at next`, and More. Without a
target, the region `Pointing` says where the finder camera points and holds the waiting
line and `Open Start` until a live solve arrives; with a target those wait after the
target line. Each row of `What to look at next` carries `GoTo <id>` while a mount is
connected and `Choose <id>` without one, and `Search every target` follows the rows with
no target. More holds the chart header, the turn and tilt, Track's readout, the field
list and the live photo. While Observe's GoTo runs, its card holds the target line and
the chart column says `The chart comes back when the mount stops.` From 64rem the chart
column sits on the right, spanning the rows and sticky, with the target line or `Pointing`
and the lists on the left in the same document order.

### Testing section — built
The Testing section on Tools is last, after `Align the finder camera` and
`Focus a camera`. `Chart the Orion sample` charts `orion2.jpg`; `Open your own frame`
opens the dialog `Choose a frame`, and `Sample frames` lists the samples. Once a frame
is charted it shows a level-3 chart header, the field roster, the chart with its layer
chips, the field list and `Choose another frame`; a failed solve shows the error note
and `Try again`. The sample grid and the health line draw from a good answer only, so a
junk answer or a failed read leaves them out and throws nothing. Opening a sample stores
it as the last sample, and Tools restores it on its next visit. From 64rem Tools keeps
its two columns; Testing comes after both blocks in document order, so it sits in a
later row.

### MCP activity banner — built
Under the top bar, on every page and at every kind, the region `MCP activity` says what
an MCP client did, from 062's `GET /api/activity`. It holds the entry's words, a `Watch`
link to the page it names while that page is not open, and `Close`; closing keeps that
entry and older ones away, and a newer entry shows. The first good read only sets the
starting point, a junk answer or a failed read shows nothing, and nothing throws. The
banner is a region rather than a `banner` landmark, it adds no status or alert role, and
it uses the existing ink, paper and night tokens.

### MCP motion note — built
`McpNote` prints “Moved by an MCP client · <tool>” only while the session's `motion.by` is `mcp`. It is plain Second Ink text in the guidance block and beside the top bar's single Stop, with no status or alert role and no guidance Stop. While this note is present, the top bar adds a full-width ruled row for the wrapping note and the 44px Stop, keeping both readable on phones. Any `motion` keeps Stop enabled even before mount telemetry arrives, and disables the model actions on Start. The note uses the same red-only night tokens as other text.

### Setup MCP section — built
`McpSection` is Settings' last section, after Recording, so the optional address read moves no existing section. App reads `/api/mcp` only when entering Settings and leaves the section absent on a failed read. The section fetches nothing, uses a headline and hairline rules, and lists every endpoint URL in server order as selectable, wrapping ink text. Allowed host names appear below. Plain text says when MCP is off or reachable only from this machine; the latter explains that other devices need the console to listen on the LAN. The WSL NAT note names the README's “MCP under WSL2: portproxy or mirrored mode” section and explains the distinction between the WSL address and the Windows computer's LAN address. No status or alert role, added controls, fills or shadows; existing tokens make every pixel red or black at night.

### Target reticle — built
On the latest pointing's chart, the target's atlas family symbol sits at the supplied pixel coordinates inside four open square corner ticks in Frame Ink. Galaxy symbols retain the supplied axes and position angle. The italic object-colour label sits toward the interior of the frame. This is session furniture, outside the legend: the five chips and their counts stay the same, and hiding Deep sky leaves the target drawn. A missing or different `pointing_seq` suppresses the mark. Existing object and Frame Ink tokens collapse to red at night.

### Aim mark — built
On a live chart with an aim point set, a Frame Ink ring of 9 chart units with a centre
dot marks the pixel the eyepiece is centred on, with the upright word "aim" toward the
frame's middle, cased like a star name. It is session furniture, outside the legend,
and it leaves the centre reticle where it is. At night the ring is 2.2px and
non-scaling.

### Up mark — built
When the session has a site, the chart draws which way is up and which way is right
at the aim point (the frame's centre without one): two Frame Ink arms from 13 chart
units out, the longer toward the zenith with an arrowhead, the shorter toward growing
azimuth, with the upright words "up" and "right" beyond them. It is session
furniture, outside the legend, drawn only on the latest pointing's chart. The
compass's north and east stay as they are.

### GoTo — built
`GoToControl` sits inside the guidance block, under its directions, while mount telemetry is present. Its square 44px primary button uses the existing dim primary treatment at night. Only a connected mount with no running GoTo or second sync and no `goto_refusal` enables it. The refusal is the server planner's exact text, linked to the button and printed in Second Ink. The page does no motion planning. An ink status line shows Slewing, Solving, each numbered Correction, and On target with the final error rounded to 0.1″; failures and halts retain their reason. Requests refresh the session immediately, and mount sessions poll every 500ms, waiting for an outstanding read to finish.

### Stop — built
`StopButton` lives in the sticky top bar shared by the console and Setup. Mount motion or an active GoTo or second sync shows it, including settling and solving before moving telemetry arrives. With a connected mount, Track in `armed`, `tracking` or `keyhole_wait` also keeps Stop visible on every page, including Setup, even with both axes at rest; an absent or ended Track adds no Stop. It stays enabled through pending and failed requests and sends a bodyless `POST /api/stop`. The square ink button is at least 44px tall. With neither mount telemetry nor motion there is no GoTo or Stop, preserving the phone's existing first screen.

After a Stop request finishes, Stop stays visible regardless of `mountMayMove`, including when the mount disconnects. Only a new session mount object received after the reply, with `connected` true and `moving` false, clears this waiting state and its messages. The object current when the reply arrives cannot prove rest, nor can a disconnected reading. Pressing Stop again clears its error and leaves the waiting state in place while the request is pending. This state survives navigation between the console and Setup; a page reload loses it.

A reply with `acknowledged: false` shows the alert “The mount did not confirm Stop and may still be moving. Press Stop again. If it keeps moving, switch off the mount's power.” A failed request retains its existing error text. For a confirmed reply (anything other than `acknowledged: false`), when the latest mount reading is absent or `connected` is not true, the plain note says “Stop sent. Waiting for the mount to report that it has stopped.” The note has no `alert` or `status` role; a live moving reading shows neither message after a confirmed reply. Both messages occupy the existing error paragraph's absolute position below Stop, with the same ink border, paper ground and red-only night tokens.

With a mount, phone top-bar gaps tighten to 4px; below 380px the site chip yields to Stop, with the site set on Start. The bar fits at 320px without clipping Stop or the Night switch.

With mount telemetry present, both the target and frame sheets use nonmodal dialogs below the top bar (inset 4rem, layer 20 below the bar's 30). Native modal dialogs would make Stop inert even above their backdrop. These sheets leave the top bar interactive and close with Close or Escape; they never contain Stop. Errors use the existing ink tokens, red only at night.

### Track and tracking readout — built
`TrackControl` sits beside GoTo in the guidance block. Only a connected mount offers its labelled Track Switch, using the square 44 × 24px track and ink thumb above. It sends `POST /api/track` with `on`, then refreshes the shared session; the switch reflects the server's wanted state and turns off when tracking ends. An ink status names the tracked target, the wait for GoTo or the keyhole wait. Endings remain inside the labelled Track region: stopped by the observer, scope link lost, Sun up, target too low, or the server's GoTo reason. Refused requests stay readable as ink alerts.

While the session's `track` reports a push by hand — moving or followed — and the session's target is the tracked one, a Recenter button sits between the switch's label and the status, with the target named in italic as the status names it. It uses the existing `button` styling, not GoTo's primary, and sends `POST /api/track` with `on: true` to send the telescope back, refreshing the shared session and showing a refusal as an ink alert exactly as the switch does; while either request is pending, both are disabled. It adds no words to the status or the readout.

The tracking readout uses tabular figures and Second Ink labels: Tracking error (RMS, last minute) rounded to 1″, Field rotation to 0.01°/min, and, with an imaging camera set, Longest exposure (1 px smear) to 0.1 s or the exact text “no limit”. Values wrap on phones. The page only formats the session's readout. No mount means no Track region or added height above the chart. All parts use existing red-only night tokens.

### Imaging camera — built
Settings' `ImagingCameraSection`, below Scope node and camera, sets Sensor width and Sensor height in mm and Pixel pitch in µm. Its labelled transparent 44px fields have square 1px ink borders, trailing units in Second Ink and the existing 2px focus outline. The fields follow a two-column grid and retain unsaved drafts across session polls. Save imaging camera puts all three values in the shared session's `imaging_camera`; Forget imaging camera puts `null`. Successful saves restore the exposure readout when returning to the console. Each dimension must be finite, greater than 0 and at most 100 mm; pitch must be finite, greater than 0 and at most 50 µm. Invalid entries save nothing and print both allowed ranges in an ink alert, linked to the fields alongside the standing range help. Hairline rules separate the section, with the same red-only ink and ground at night.

### Mount and pointing model — built
`MountSection`, in Start's `Improve GoTo` card, uses hairline rules and ink text for four parts: the mount's Connected/Disconnected link, scope address, board and reported firmware; “base tilt 1.0° toward 130°” (magnitude to 0.1°, direction to whole degrees); RMS residual to 0.1″ and the sync count; Second sync and Reset night's model / Reset fixed terms. Missing board data says Board not reported, and an unfitted base tilt explains the two syncs at least 90° apart. Second sync sends `/api/model/second-sync`; the resets send `/api/model/reset` with `night` or `fixed`. Controls are square and at least 44px tall. Pending requests and motion disable model actions while top-bar Stop remains enabled. Successes and refusals remain readable alongside the controls, using the same red-only tokens at night.

### Edge arrow — built
An off-frame target uses the existing DirectionArrow, on the ray from the chart centre toward the supplied bearing (clockwise from up). It meets a neatline inset by 12 CSS pixels so the arrow stays in the frame, with an inward italic label giving the target ID and whole-degree distance. It shares the target family's object colour and the red-only night tokens, and is outside the legend like the reticle.

### Start page — built
`StartPage` at `/start` leads with a doubled-rule title and the Session kind group: Visual session or Imaging session, each with its explanatory line. With no kind, it asks what is at the focuser tonight. Once a kind is set, the Setup checklist follows with the server's done count and one hairline-divided card per step, numbered ① to ⑦. Each 44px header names its step, optional status and Done, Next, Not done or Skipped, with `aria-expanded` and a described state word. One card opens at a time; the first view and a changed kind open the next step. Its body holds the step's tool, reasons and kept evidence, with Skip, Undo skip, Keep or Redo as offered by the checklist. Equipment & site holds the site form and Open Status; the other cards hold the finder focus aid, first-solve checks, pointing model, imaging focus and Track, line-up tool, and optional darks and flats according to kind.

Start's foot links to Observe for a visual session or Image for a paired imaging session, and Tools while paired. More holds Start setup again, Forget aim point and the two model resets. Switching kind while a tool runs asks what stops in a nonmodal dialog, with focus on Keep and Escape to close; Stop stays available in the top bar. Before the session's first read, a typed path shows Start's body. With no kind it opens Start; a fresh tab also opens Start until the first good checklist read holds tonight's solving evidence. Navigation in that tab then opens pages by kind. Below 64rem the page is one column; from 64rem the checklist and foot sit in two columns over the same document order. Square ink controls, hairline rules and existing paper and ink tokens keep it red on black at night.

### Page bar — built
`PageBar` is the navigation named Pages. Its anchors offer Start alone with no session kind, Start and Observe with a visual kind, and Start, Observe and Image with an imaging kind; Image also needs a paired scope node. Start opens `/start`, Observe `/` and Image `/imaging`. The current page has `aria-current="page"` and an underline. Start's visible done/of badge has a hidden description naming the session kind and done count. Ordinary presses navigate in the tab; modified and middle presses retain the anchor's browser behaviour.

Below 80rem the bar spans the window's bottom, 3.5rem tall including its top border, plus bottom safe-area padding. Its links are at least 44px tall. From 80rem it joins the top bar's row before the MCP note and Stop. `--page-bar` reserves its height in the root's bottom padding and scroll padding, so page ends and sheets stay above it. The same ink, paper and hairline tokens apply by day and at night.

### Status bar and panel — built
`StatusBar` under the top bar's row is one 2rem button, the exception to the 44px rule because it is a summary; ①'s Open Status is the 44px way in. Its accessible name is Status followed by the server's summary, with `aria-haspopup="dialog"`; it adds no status or alert role at rest. `useStatus` reads every 5 s while visible and keeps the last good view. Up is a solid circle, Look at this an outlined warning triangle and Down a cross, so shape carries the state at night. From 80rem the bar shows group names and short reasons; Console appears only when it needs attention. On smaller screens the up groups become a count or All up, short reasons hide, and at three or more groups needing attention their names hide too, leaving their shapes and the up count in one clipped line.

The bar or ①'s Open Status opens `StatusPanel`, a nonmodal dialog titled Status, absent while closed. Its summary includes the read's age, followed by Scope node, Mount, Finder camera, Imaging camera, MCP and Console in server order, each with its rows, named state shapes, model and words. It fits between `--frame-top` and `--page-bar` with a scrolling body; Close and Escape dismiss it and restore focus. Stop remains outside the dialog and interactive. Hairline dividers, square controls and existing ink and paper tokens give the panel the same red-only night edition.

### Settings page — built
`SetupPage` keeps its component name but serves Settings at `/settings`, opened by the top bar's Settings link; `/setup` is replaced by `/start`, keeping its query and hash. The `/settings` page edits the shared observing session's minimum altitude from 0° to 80°, chart rotation and the imaging run's centring limit from 2 to 12 solves, followed by Scope node and camera, Imaging camera, Recording and MCP. The field warning, model and aim tools live on Start's cards; the site is set on Start's `Equipment & site` card. The page uses labelled 44px ruled fields, ink links and buttons, hairline separators and a doubled-rule title block. Validation and failed requests stay readable in ink. Back to console returns to Observe, and Tools is linked while paired. From 64rem the main grid has two columns with its title spanning both; sections keep their document order and MCP stays last. The same paper and ink tokens make it red on black at night.

### Live chart and preview — built
While the scope link is connected, live events feed the existing chart, its title block, stars and target guidance. The five legend chips are unchanged. Observe charts live frames only; an uploaded frame is charted in the Testing section on Tools. On Observe the chart header, the field list and the occasional JPEG preview sit under More, the preview inside `.photo` so the night edition passes it through the luminance-to-red filter. It keeps the last preview between photographs. Nothing is added above the phone's legend.

### Chart rotation — built
Setup's Chart rotation section, after Minimum altitude, holds one ruled degrees field
and a Save chart rotation action. An empty field clears the setting.

The live chart, the live photo and the aim-point photo turn counter-clockwise by the
session's chart rotation. The frame, the graticule, the compass and every mark turn
together inside a level paper edge, and the compass stays true. Star and object labels
are laid out where they are seen and read upright; edge labels read along their edges
and never upside down. A tap on the turned aim-point photo maps back to the frame pixel
under it. The "Just off the frame" arrows turn with the chart. Uploads and samples are
charted in the Testing section on Tools and are drawn as captured.

### Stale pointing — built
More than 5 s after a live pointing, the guidance block replaces its directions with “Pointing stale” and “Waiting for a live solve.” The chart title replaces its solved-time clause with “Pointing stale.” These replacements use existing lines and ink tokens. A 250 ms timer uses the console time supplied by session reads and live events; the next live solve restores guidance. Uploaded pointings keep their existing behaviour.

### Scope node and camera — built
Below minimum altitude and chart rotation on Settings, an ink-only section shows Connected or Disconnected, the camera model and the latest star count. Session reads update link and camera information; live events update the count. Labelled 44px ruled fields hold the address, a password token, exposure in ms, gain and detection threshold in σ. The token starts empty on every device, says “A token is set” when paired, is omitted from a save when left empty, and clears after a successful save. Exposure and gain accept `auto` or a positive value; the threshold accepts 1–50 or `auto` for cedar's 8 σ. One Save scope node and camera action writes all entered fields. Drafts survive live events, and failures stay readable beside the fields. Stored exposure or gain outside the connected camera's range names the value and range and explains that the camera uses automatic while the stored value is kept.

The camera's last solved field is printed beside the loaded database's range. Within 1° of either end or outside it, an ink warning says a database built for the camera's field may be needed. After 30 s without a solve from frames with at least 10 stars, the warning says the camera's field may be outside that range and a matching database may be needed. An unsolved field is labelled “not solved yet.”

### Aim-point tap — built
The Aim point section, in Start's `Line up` card of a visual session, asks the observer to centre a star in the eyepiece and tap it on the live preview. The full-width ruled photograph uses `.photo` in the night edition. Each tap scales from the displayed image rectangle to that preview's full-frame pixels and sends its frame id; later frames without a preview do not change that coordinate system. The console snaps to a star. A refusal such as “no star is close enough to the tap,” or an expired frame, stays visible in ink and leaves the aim point unchanged. Unloaded or failed photographs accept no tap. The saved pixel coordinates are printed above the preview; Reset aim point immediately returns them to “frame centre,” even before a preview arrives. Moving the finder camera is the cue to reset. Under the coordinates a quiet line says how the aim point was set: Set by tapping a star, or, when the console measured it, Measured from the imaging camera, with the imaging angle.

### Recording — built
On the Settings page, after Imaging camera, while a scope node is paired: a section titled Recording with one primary button, Start recording. While recording, one status line names the folder and counts, with Stop recording and Save 3 raw frames as secondary buttons; raw progress is a second line of the status and a failure is an alert, such as Raw frames stopped: the mount started moving. After a recording the status says what was saved, and why when it hit its frame limit or the scope node restarted, which asks for a new recording. Ink on paper with existing tokens only; at night it is red like every other section.

### Image page — built
`ImagingPage` at `/imaging` leads with Imaging and Back to console on one row, then the
region `Target <name>` or No target, with Track's control and no tracking readout. A retained
run supplies the target; otherwise it is the session's target. With no target and Track
holding here, the heading says `No target · pointing at <constellation name>`.

While the imaging camera is ready and no run is active, the order is the header, target,
Imaging run, Imaging plan, Imaging frame, Preview frames, Stack, the stack's picture when present,
the list Image tools and More. A retained ended run puts its picture directly after the
run's block. While a run is active, the picture comes after the target and before the
run's block; Imaging frame and Preview frames are hidden, and Stack moves into More.
While an imaging plan is active the page is laid out as during a run, with the Imaging plan
block right after the stack's picture and before the Imaging run block.
While the camera is not ready, the header, target, retained run and the console's line or
alert remain, with Nudge available in More when a session is given.

The list Image tools has ruled rows Focus, Centre, Calibration and Camera & settings,
with each available row's state beside its name and a chevron. Only one row opens at a
time; pressing it again closes it. Centre is absent during a run, Focus during a focus
pause, and Focus and Calibration require their view's data. The camera row holds the
camera model and sensor line and the Settings form: labelled 44px ruled fields for
exposure, gain, offset, binning, cooler, set temperature and forwarding limit, with only
the controls the camera has, saved by Save imaging settings. More is last and closed
until pressed; its region holds Nudge, Imaging solve, Tracking from the subs, then Stack
while a run is active. Nudge remains available with a session even when the camera is
not ready; the other blocks require the ready view.

The run's block adds a settings line for sub exposure, gain, sensor temperature and
whether it keeps every sub or just the stack. Run stages lists GoTo, Track on, Focus
check, `Centre <target>` and Stack, marking completed steps with ✓, the current step with
→ and later steps with ·. The focus step includes its reading and verdict; Centre names
its correction. A focus pause replaces the stages with Stars and best tonight, keeps
Check focus again and Go anyway, and puts the Focus block after Stop imaging run. While
stacking, Tracking, Focus and Sensor numbers follow the stacked and dropped counts. The
done card keeps the ending and Track reminder, adds dropped reasons and whether and
where subs were kept, and offers Save picture and Save stack (FITS) when those files are
available. The FITS link downloads `/api/imaging/stack/stack.fits`; saves for a stack
outside a run belong to Stack instead.

Stack picture is one figure with the subs and gathered exposure in its caption. Its
full-width ruled photograph uses `.photo`, red by luminance at night, and Hold to see
colour beneath it at night only, for at most 10 seconds a hold. Pinch, double tap or the
wheel zoom the picture the page holds up to four times; dragging pans within its bounds,
and another double tap resets the zoom. The page becomes two columns from 64rem over
the same document order: the figure and Imaging frame stand right, sticky below
`--frame-top`, and the controls and lists stand left.

Imaging frame keeps Take imaging frame, exposure and received byte progress, Abort
exposure, the saved file's name and how long after the exposure it was in hand. Its
preview stays a full-width ruled photograph under `.photo` with its own Hold to see
colour control at night. Preview frames and their crop follow it outside an active run.
Imaging solve in More keeps Solve imaging frame, the solved centre, angle of up east of
north, scale and star count, or its failure alert, and the quiet lines for the kept
scale and measured aim point. While Track is on, a newly measured aim point waits until
Track is off. Everything uses existing ink, paper and red-only night tokens; held colour
is the Red Torch Rule's one exception.

### Imaging field on the chart — built
While the aim point is one the console measured, the live chart draws the imaging camera's field as a thin ink outline centred on the aim point: a rectangle of the sensor's size on the sky, turned by the imaging angle, with a short tick on its up side. It is furniture, like the reticle and the compass: no fill, no label, not a chart layer, and red at night with the rest. A tapped aim point draws nothing.

### Focus block — built
On the Image page, inside the Focus row of Image tools while the console has an imaging solver, or inside Imaging run after Stop imaging run during a focus pause: a section titled Focus. The row is absent during that pause. The Focus block has one button, Focus, which follows one focus star, and a Focus frame time field. A standing quiet paragraph describes the focus reading and its comparison with this camera's own focus record. Rough shows the binned whole imaging frame and its brightest spot close up, one picture pixel to one screen pixel, with advice to shrink the spot by eye until Focus can measure a star. Fine shows the focus star's size in sensor pixels in the Display size, its middle of the last five frames, the best so far, and a history line from its smallest to its largest size, the smallest marked, drawn with currentColor, and a close-up of the focus star at a whole-number zoom of the preview's pixels, which belongs to the last measured star frame, even while a newer frame exposes. Lines say when the size rises past its lowest, when focus was passed and regained, when the star saturates, and when it is lost. Pick another star is available in Fine; Stop focus aid is available in both stages. A stop in Fine reads the field once, showing the focus region, record and verdict, or a sparse field's whole-frame reading with nothing kept. Rough's two pictures and the close-up use `.photo`, so all three turn red by luminance at night. Pictures and controls stay within a phone's width. Refusals, unexpected endings and failures to put back the camera settings remain alerts. Existing ink, paper and red-only night tokens; no colour of its own.

### Calibration block — built
On the Image page, inside the Calibration row of Image tools while the ready view carries calibration: a section titled Calibration. One ink line says which masters the latest imaging frame would get and what is missing, with an alert when the camera has turned since the flats. A ruled list names each master dark and master flat with its settings, frame count and date, each with a secondary Remove button. Two short forms follow, Dark frames with Take darks, and Flat frames and Flat label with Take flats, each of 44px ruled fields with a primary button and one quiet line saying what to do first. While a set is taken one status line counts its frames beside a secondary Stop button; flats in hand wait with Take the flats' darks and Drop these flats; a refusal or a failed set is an alert, and a set the dark test refused adds one quiet line and a secondary button to take the darks anyway. The block holds no picture. Existing ink, paper and red-only night tokens only.

### Stack block — built
On the Image page, after Preview frames while no run is active, or last inside More during a run: a section titled Stack. With a connected mount, Track off and no target selected, Track here sits after the block's lines and before its fields; it turns Track on at the finder camera's latest solved pointing. A refusal stays as an alert beside the button. Four ruled number fields set the red, green and blue gains and the stretch. One primary button, Start stacking, becomes a status of the subs stacked and taken and the exposure gathered, with Stop stacking and Apply colour as secondary buttons; quiet lines say how many subs were dropped and why, and which masters were missing. The page draws the picture separately in the Stack picture figure, with its caption, zoom and night hold; the Stack block keeps its picture and hold when rendered alone. After a stack the status names its folder and files. Save picture and Save stack (FITS) appear here for a stack outside a run, when available; an ended run keeps its saves in the run's done card. Existing ink, paper and red-only night tokens; no new class.

### Tracking from the subs — built
On the Image page, inside More after Imaging solve: a section titled Tracking from the subs. One status line says what steers the tracker, the subs or the tracker's own corrections, and why when it is not the subs, or that exposures are paused and for what. A short readout gives the tracking error and the drift per sub in arcseconds and pixels, the exposure, the longest exposure that keeps corner stars round and what a stack started now would take; an alert says when corner stars are trailing, and another when a stack is exposing with nothing tracking. A small form sets the corner smear in pixels and whether the subs steer, and under Tuning the two shares of the control law. Text only, with existing tokens; at night it is red like every other section.

### Imaging run — built
First on the Image page, while the imaging camera is ready or a run has been started: a block titled Imaging run. With no run on, one quiet line says what a run does, two optional ruled fields take a number of subs and of minutes, a checkbox keeps every sub, a quiet line estimates the size of the subs, and one primary button reads Start imaging run. While a run is on, one status line carries the run's own message, with the counts of subs stacked and dropped, the elapsed time and, once it stacks, the time stacked against the limit; a run an MCP client started says so in Second Ink, as the MCP motion note does. Stop imaging run is a secondary button on a row of its own, last, and asks for a second tap within five seconds. A focus pause turns the message into an alert, says how long the pause may still last, and adds Check focus again as the primary button and Go anyway beside it, on their own row. Every button is disabled while its request is out. After a run the block says why it ended, whether the stack was saved, and where: a status for a stop or a limit, an alert for anything else and for a stack that was not saved. While Track is still on it says so: the run's own stop stops the mount only while the run still slews, and the top bar's Stop does at any time. Ink on paper with existing tokens only; at night it is red like every other block.

### Imaging plan — built
On the Image page, after the Imaging run block, while the console serves imaging plans: a block titled Imaging plan. With no plan, or a plan that has not started, it is one closed row after Imaging run in a list of its own, described by `no targets`, `1 target · ready` or `<n> targets · ready`; it opens to the region. While a plan runs or after it ends the region stands on its own under its heading, stays open when the list is planned again, and the page is laid out as during a run: the block sits right after the stack's picture and before the Imaging run block, and nothing that would end the night by mistake is drawn (the run's start and stop, Centre, Nudge, the Focus and Calibration rows, a stack).

Before the start the region holds the table Targets, one ruled row per target with its share, whether it keeps every sub or only the stack, and a Remove button; removing the last clears the plan. Add sits under the table: a Target field, a Share group of three buttons, Time, Until it sets and Subs, one pressed, the Minutes or Subs field for the pressed share, Keep every sub, and a primary Add target. Its own words refuse an empty target or a number out of range, and the console's refusal shows as an alert. No radio inputs: the share is pressed buttons, as the Nudge step is.

A mosaic is registered in the same form. A Frames group, One frame and Mosaic, sits between Target and Share, One frame pressed at first. Mosaic adds the fields Columns and Rows side by side, both 2, a quiet line, and the Panels map, and takes Until it sets out of the Share group, Time standing in for it. The map is the grid as it lies on the sky, north up and east to the left, so panel 1 is the north-east corner: one square 1px-ruled button per panel, at least 44px each way, showing its number and full, half, stars or out. The fill says the share too: the whole cell in the hairline colour for full, its lower half for half, its lower quarter for stars only, and a dashed Second Ink outline with no fill for left out. A press goes from full to half to stars only to left out and round again; the quiet line says so, and that a panel left out can leave a gap. A change of columns or rows makes every panel full, and a grid too wide for the page (from 8 columns on a phone) scrolls inside its own box. The page asks for no spacing: when the console does not yet know the frame's size, the alert says to take and solve one imaging frame first, and the form keeps what was typed. In the table Targets and in the closed row's count a mosaic is one target: its row names it and its grid, says how many panels cover how much sky, and gives the share a panel; Remove and Plan this list again send it back whole.

The night ahead is the console's, never worked out on the page. The list The night ahead gives each expected run as its start and end, the target and how it ends: until its share is done, until it sets or until dawn, the times as time elements. One line follows with astronomical dawn and sunrise, then a line for each target that falls short, or Every target gets its share., then one line of what the night needs on the disk against what is free: a status, an alert when it needs more than is free, or a status that free space is unknown. A night the console refuses shows its words as an alert and no list. The runs of a mosaic are one line, from its first run's start to its last run's end, saying how many of the panels kept are expected to finish (`M42 mosaic · 6 of 9 panels`), and in place of a line a panel one sentence says how many are left for another night.

After the night, the rest choice: a checkbox Rest the telescope when the plan ends, checked at first. While it is cleared a quiet line says that at the plan's end the telescope stays where it points with Track off, so the owner must cap the tube before sunrise. Start imaging plan, the primary button, follows it. Pressed, it reads the setup first: when the session has a kind and the imaging camera's focus, Line up or Darks & flats is not done, the group Not done on Start names them and asks whether to start anyway, because the plan's runs will not ask again; Start anyway sends the start and Not now closes the group. Every refusal is an alert in the console's words. An ended plan offers Plan this list again in place of the start, which sends the same list, and no rest choice. An ended plan with a target not done offers Carry on first, the primary button, with Plan this list again beside it as a plain one and a quiet line saying that Carry on keeps what is stacked, while planning the list again, or changing it, starts the count again and saved stacks stay. Carry on asks about the setup steps as Start imaging plan does.

While a plan runs the region leads with one state line (a status, or an alert when the plan is paused or ended without the rest), then the table Progress: one ruled row per target with what has been stacked of its share, a status of done, imaging now or failed runs, the target in progress marked in ink alone with a heavier rule and weight. The list Alerts follows, newest first, each with its time and leaving out whatever the state line already says. The rest choice stays, and Stop imaging plan after it; with the rest choice on, Stop imaging plan asks Still rest the telescope? and offers Stop and rest the telescope, Stop and leave it where it is and Not now, while with it off the stop is sent at once. A run the plan started says Started by the imaging plan beside the run's own lines. No resume control is offered after a console restart.

A mosaic in a plan under way or ended is one row of the table Progress: its name and grid, the share a panel, how many of the panels kept are done, and imaging now while one of them is, marked as a target in progress is. The state line names the panel: `Imaging M42, panel 9 of 3 × 3.` Under the table, the list `Panels of <name>` is its map, laid out as the Add form's: one 1px-ruled cell per panel, at least 44px each way and wide enough for its words, which give the number and left out, waiting, imaging now or done, then for a panel begun and not done its stacked minutes or subs, its failed runs and its runs cut off. The look says the state too: the hairline fill for done, a heavy rule and weight for the one being imaged, a dashed Second Ink outline for left out. A map too wide for the page scrolls inside its own box. Where a run was cut off, one sentence under the maps says its subs are kept but it may have no stack.

Every button is disabled while its own request is out. Ink on paper with existing tokens only and no new class; the table's rows take the rows' own rule and 44px height; at night it is red like every other block, and a phone's width holds it.

### Drawn sky banner — built
Under `finder --mount-sky` a one-line status sits under the top bar on every page: “Drawn sky.” in semibold, then that the stars come from the mount's encoders and that the tube must not be pushed by hand; after a power cycle, that the drawn sky has stopped and the console must be restarted with a fresh `--tube-alt`; and on a night clock, that the covers must stay on. Ink on paper, with a rule below; no new token.

## Do's and Don'ts

### Do:
- **Do** draw new chart content as atlas furniture: 1px or chart-unit strokes, currentColor, cased labels, edge labels in the paper margin.
- **Do** give every new colour a night value on the red channel no brighter than Night Ink (`#e00000`), and put every new raster or embedded view under the `.photo` red-only filter.
- **Do** separate with rules: a 1px ink box for controls, the doubled 3px-gap rule for a title block, hairlines between rows.
- **Do** set object IDs in italic and keep figures tabular.
- **Do** keep controls square and at least 44px (38px for chips) tall.
- **Do** use the expo-out curve (`cubic-bezier(0.16, 1, 0.3, 1)`) at 160 to 280ms for state changes, with every animation removed under reduced motion.

### Don't:
- **Don't** use navy glass cards, cyan glow or starfield wallpaper.
- **Don't** show a white or non-red pixel in night mode, including in images, previews, embedded views and the first paint. The only exception is the Red Torch Rule's held colour.
- **Don't** use the nebula, cluster or galaxy colours on chrome, controls or text that is not an object.
- **Don't** use a box-shadow, or round a control's corners.
- **Don't** fill a night control with solid Night Ink.
