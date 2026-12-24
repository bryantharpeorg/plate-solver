---
name: Finder reading pages
description: The style for pages made to be read, such as plans, reports, explainers and design docs. Ink on paper, light only, set in Inter and JetBrains Mono.
colors:
  paper: "oklch(98.4% 0.003 250)"
  paper-2: "oklch(95.8% 0.005 250)"
  ink: "oklch(19% 0.02 262)"
  ink-2: "oklch(38% 0.02 262)"
  ink-3: "oklch(60% 0.015 262)"
  rule: "oklch(86.5% 0.008 262)"
  alert: "oklch(50% 0.19 27)"
typography:
  title:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title-phone:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.2
  section:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
  section-phone:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.2
  subhead:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "\"cv05\" 1, \"cv08\" 1, \"tnum\" 1"
  body-phone:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  small:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
  code:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.6
  diagram:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
  diagram-title:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 700
  diagram-pin:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "12.5px"
    fontWeight: 500
rounded:
  none: "0px"
  focus: "3px"
spacing:
  double-rule: "3px"
  section-gap: "3rem"
  section-gap-phone: "2.5rem"
  block-gap: "1.1rem"
  sheet-width: "50rem"
  prose-width: "66ch"
components:
  copy-button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "32px"
  copy-button-hover:
    backgroundColor: "{colors.paper-2}"
  code-block:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
  total-row:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
---

# Design System: Finder reading pages

## Overview

This file governs pages made to be read: build plans, reports, explainers, research
write-ups and design docs set as HTML. It covers everything under `docs/`, and pages
written for reading anywhere else follow it too. How the console's page looks is in
[`crates/finder/web/src/README.md`](../crates/finder/web/src/README.md); that one governs
everything the observer uses at the telescope.

The two share a family resemblance: ink on cool paper, hairline rules, square corners,
a double-ruled title block. They differ where a reader differs from an operator. A
reader sits with a page for minutes, reads part numbers and commands character by
character, and often reads on a phone. So the type is larger, the face is set to tell
look-alike characters apart, and there is one theme.

The owner chose these rules: light only (2026-12-02); a readable default for reading
material (2026-12-03, first set in Atkinson Hyperlegible); Inter and JetBrains Mono in
place of Atkinson, whose wide letter spacing read as "almost too legible", and no stat
tiles (2026-12-05).

## Colors

The console's day palette, with Second Ink and Alert a step darker so 17px text clears
contrast comfortably on paper.

### Primary
- **Chart Ink** (`oklch(19% 0.02 262)`): text, rules around figures and tables, diagram
  strokes, the title block.

### Neutral
- **Cool Paper** (`oklch(98.4% 0.003 250)`): the page.
- **Shaded Paper** (`oklch(95.8% 0.005 250)`): code blocks, inline code, total rows, new
  parts in diagrams.
- **Second Ink** (`oklch(38% 0.02 262)`): captions, notes, table heads, section numbers.
- **Third Ink** (`oklch(60% 0.015 262)`): metal parts and region outlines in diagrams.
  Never used for text.
- **Hairline** (`oklch(86.5% 0.008 262)`): dividers between sections, rows and list items.

### Alert
- **Alert** (`oklch(50% 0.19 27)`): the safety box ("Never do these") and nothing else.

### Named Rules
**The One Theme Rule.** Reading pages are light only. No `prefers-color-scheme: dark`
block, no theme switch, no night edition. Set `color-scheme: light`.

**The Alert Is Rare Rule.** Red marks a hazard to the owner or the equipment. A page
with red on every section has no alert left.

## Typography

**Text Font:** Inter (with ui-sans-serif, system-ui, sans-serif)
**Mono Font:** JetBrains Mono (with ui-monospace, SFMono-Regular, Menlo, Consolas,
monospace)

**Character:** A plain, even text face at normal letter spacing, with two of Inter's
character variants turned on for the whole page: `cv05` (a lowercase l with a tail) and
`cv08` (a capital I with serifs), so I, l and 1 differ. JetBrains Mono tells O from 0 and
1 from l. That matters when the text is part numbers, pin names, device paths and
commands. Tabular figures are on for the whole body:
`font-feature-settings: "cv05" 1, "cv08" 1, "tnum" 1`.

Inter is a common face. That is a deliberate choice for pages made to be read, not a
gap in the brand: the console carries the project's own look in Archivo.

Published pages may load both families from Google Fonts. A page meant to be read
offline self-hosts them or relies on the fallback stack.

### Hierarchy
- **Title** (700, 2rem, 1.75rem on phones, line-height 1.2, -0.01em): the page title in
  the title block. One per page.
- **Section** (700, 1.5rem, 1.35rem on phones): numbered section heads. The number sits
  before the head in Mono at 1rem, Second Ink.
- **Subhead** (600, 1.125rem): headings inside a section and inside boxes.
- **Body** (400, 1.0625rem (17px), 1rem on phones, line-height 1.6): prose, steps,
  checklists. Prose is capped at 66ch.
- **Small** (400, 0.9375rem, line-height 1.5): captions, table cells, the title block's
  values. Small is still a comfortable reading size, not fine print.
- **Label** (600, 0.875rem, Second Ink): table heads, title block field names, chips.
  The smallest text on the page.
- **Code** (Mono 400, 0.9rem in blocks, 0.9em inline): commands, file paths, pin and
  part names.
- **Diagram** (500, 13 drawing units; titles 700 at 14; pin names Mono 500 at 12.5):
  labels inside SVG figures. On a phone the figure keeps a minimum width of 720 units
  and scrolls sideways rather than shrinking its text.

### Named Rules
**The Sentence Case Rule.** Headings, labels and buttons are sentence case. No
uppercase kickers and no letterspaced labels; they slow reading and blur look-alike
letters.

**The Nothing Smaller Than 14px Rule.** Page text is never set below 0.875rem; only
diagram labels follow their own Diagram sizes. Notes and captions step back with
colour, not a smaller size.

## Layout

One centred sheet, 50rem wide, with the page padding following the safe area on
phones. Sections stack with 3rem between them (2.5rem on phones), and each opens with
a hairline above its numbered head. Inside a section, blocks sit 1.1rem apart. Steps
and checklists keep the 66ch measure; figures, tables and code blocks may run the full
sheet width, scrolling sideways inside their own frame when they need more.

## Elevation & Depth

None. The page is flat paper. Structure comes from rules: a 1px ink frame around
figures, tables and the title block, hairlines between rows, and the double rule
(two 1px frames 3px apart) on the title block only.

### Named Rules
**The No Shadow Rule.** No box shadows, no blur, no cards floating over the page.

## Shapes

Square corners everywhere. The only radius is the 3px on focus outlines.

## Components

### Title block
A double-ruled frame. Top cell: a Small kicker in Second Ink, the Title, one status
line. Below it, a grid of field names (Label) and values (Small, 600), divided by
hairlines.

### Section head
Hairline above, the Mono section number in Second Ink, then the Section head.

### Figures
A 1px ink frame, the drawing inside it, and a caption below a hairline in Small, Second
Ink. Drawings are ink on paper: new parts heavy-ruled on Shaded Paper, existing cables
dashed in Second Ink, metal in Third Ink. Labels never overlap a line or another label.

### Tables
A 1px ink frame, Label heads over an ink rule, Small cells divided by hairlines, a
total row on Shaded Paper with an ink rule above it.

### Steps and checklists
Numbered steps with bold ink markers. Checklists put a 1.3rem checkbox beside each
item, rows divided by hairlines; ticks may persist in the browser's local storage.

### Code blocks
Shaded Paper with a hairline frame, Mono text, and a Copy button in the top right
corner (Label weight, 32px tall, square, ink frame).

### Safety box
A 1px Alert frame with its subhead in Alert and a short bulleted list in Body. One per
page at most, placed before the first step that needs it.

### Chips
Inline, square, 1px ink frame, Label size and weight. Used for a status or a choice,
not decoration.

## Do's and Don'ts

### Do:
- **Do** keep commands, part numbers and device paths in Mono so every character can be
  checked.
- **Do** let wide figures and tables scroll inside their frame on phones.
- **Do** put the reason for a step next to the step.
- **Do** give key facts as a plain label/value list with hairline rules, or in prose.

### Don't:
- **Don't** add a dark theme, a theme switch or a red night edition to a reading page.
- **Don't** use uppercase or letterspaced labels.
- **Don't** set text below 0.875rem, or shrink a diagram's labels to make it fit a phone.
- **Don't** build rows of bordered big-number cards (stat tiles); they read as generated.
- **Don't** borrow the console's Archivo or its chart-title styling for a reading page.
