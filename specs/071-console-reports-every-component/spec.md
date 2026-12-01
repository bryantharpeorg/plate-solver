---
state: ready
depends_on_landed: ["013-live-finder", "014-goto", "016-mcp", "024-mount-link-recovery", "030-imaging-camera-link", "031-imaging-frames-on-console", "032-imaging-solve-and-aim-point", "045-node-runs-finder-over-indi", "047-console-uses-the-database-that-fits", "048-node-detects-stars-on-a-dark-sky", "052-node-keeps-saturated-stars", "053-second-sync-fits-base-tilt", "056-console-opens-to-a-paired-phone", "060-goto-and-track-follow-a-planet", "065-node-answers-the-region-it-set", "068-stack-keeps-solved-subs-and-cores"]
# Drafted 2026-11-30 against `main` at 21d5354a, at the owner's ask of 2026-11-30 (the
# readings behind the status bar and Status panel of the mockups of that day, which 063
# draws), from a probe of that day on the branch `probe/071` cut from 21d5354a; folded
# the same day through a cynical review (round 1: 8 majors, 14 minors), each changed
# rule built on the probe (5cdcda53 to 5a65ef83) with a test that fails before it and a
# mutation it bites, and cut into nine stories; then probed from this text alone (round
# 1 on `probe/071-r1`, tip a6091f4e: 2 blocking, 18 clarity) and folded, each new case
# committed there with a mutation it bites (ccf38042 to c780f619; plan.md § What was run
# and what was read). Every `path:line` here was read at 21d5354a, and re-anchored on
# `main` at cff604b0 on 2026-12-01 after 065 and 068 landed (one line moved). The owner answered
# all eleven decisions with their recommendations and flipped it to `ready` on 2026-11-30,
# every story built by GPT 6.1 Sol. 013 is
# named for the scope link's heartbeat, star frames and the 5 s live line, 014 for the
# mount's firmware, 016 for MCP, 024 for the mount's resets, 031 for the imaging view,
# 047 for the field report's databases, 053 for the sync line the star database row
# reads and 056 for the pairing gate and MCP's door, each read by a row; 030, 045, 048,
# 052 and 060 because each last changed a file this spec writes (plan.md § Refinement
# Record).
---

# Feature Specification: The Console Reports Every Component

**Feature Branch**: `071-console-reports-every-component`

**Created**: 2026-11-30

**Status**: Draft

**Input**: The owner's mockups of 2026-11-30 show a status bar on every page, one item
for each part of the rig (the scope node's computer, the mount, the finder camera, the
imaging camera and MCP), each drawn by its shape (a filled circle up, a warning
triangle worth a look, a bold × down) with a short word for a problem, and a Status
panel: every reading in a row, each up, to look at or down, with what it is doing or
what to try, and a line such as `14 up · 1 to look at · nothing down`. 063 draws them.
This spec gives the console the readings behind them, each row's state and words
decided in one place by one rule, one route, `GET /api/status`, and one MCP tool,
`get_status`. It changes no page. On a field night the scope node's computer reported
its firmware's throttled bits as `0x50000` from the first reading to the last, an
under-voltage and a throttling that had happened since it booted, and nothing on the
page said so. The owner asked for "a status panel that could show that all components
are up: MCP, Pi, ASI071, ASI120mm, and if i forgot anything else".

## Clarifications

### Session 2026-11-30 (the probe on `main` at 21d5354a)

- Q: What does the console already know of each part? → A: The scope link's state:
  `LinkStatus` (`crates/finder/src/link.rs:251`) with `connected` (`crates/finder/src/link.rs:253`, a heartbeat
  answered within `SILENCE`, 1 s, `crates/finder/src/link.rs:32`, of heartbeats every
  250 ms, `crates/finder/src/link.rs:31`), `last_frame_at` (`crates/finder/src/link.rs:255`), the finder camera's description `camera`
  (`crates/finder/src/link.rs:259`), its star count and its settings outside the camera's ranges, read by
  `LinkManager::status` (`crates/finder/src/link.rs:334`); the latest star frame, whose `exposure_ms` is the
  exposure it was taken at (`LinkManager::frames`, `crates/finder/src/link.rs:338`). The session's node view
  (`crates/finder/src/session.rs:417`: `connected` `crates/finder/src/session.rs:423`, `last_frame_age_s` `crates/finder/src/session.rs:425`,
  `offset_s` `crates/finder/src/session.rs:427`, `stars` `crates/finder/src/session.rs:431`, `out_of_range` `crates/finder/src/session.rs:433`), its field report
  (`crates/finder/src/session.rs:548`: `fov_deg` `crates/finder/src/session.rs:550`, the range of the database in use
  `db_min_fov_deg` and `db_max_fov_deg`, `unsolved_s` `crates/finder/src/session.rs:556`) and its mount
  (`crates/finder/src/session.rs:627`: `connected` `crates/finder/src/session.rs:629`, `firmware` `crates/finder/src/session.rs:633`, `resets`
  `crates/finder/src/session.rs:638`, motor board resets the scope node has seen since it started). The imaging
  view (`crates/finder/src/imaging/mod.rs:62`) and its `state` (`crates/finder/src/imaging/mod.rs:64`): `off`, `no_link`,
  `no_service`, `no_camera`, `error` or `ready` (`crates/finder/src/imaging/mod.rs:606` to `crates/finder/src/imaging/mod.rs:617`), the camera's
  `model`, `width` and `height` (`crates/finder/src/imaging/mod.rs:162`, `crates/finder/src/imaging/mod.rs:164`, `crates/finder/src/imaging/mod.rs:165`), its status's
  `temp_c`, `cooler_power` and `set_temp_c` (`crates/finder/src/imaging/mod.rs:206` to `crates/finder/src/imaging/mod.rs:209`) and its settings'
  `exposure_ms`, `binning`, `roi`, `cooler_on` and `set_temp_c` (`crates/finder/src/imaging/mod.rs:229`, `crates/finder/src/imaging/mod.rs:232`,
  `crates/finder/src/imaging/mod.rs:233`, `crates/finder/src/imaging/mod.rs:234`, `crates/finder/src/imaging/mod.rs:235`). `no_camera` is a node whose config has no imaging
  camera (`crates/scope-node/src/imaging/service.rs:236`, classified at `crates/finder/src/imaging/mod.rs:1048`); `error` is any
  other failure, an INDI server that does not answer among them. The imaging solver set
  with `--astap` (`crates/finder/src/imaging/solving.rs:483`), behind the port `ImagingSolver`
  (`crates/finder/src/imaging/solver.rs:337`), and ASTAP's configuration (`crates/finder/src/imaging/astap.rs:34` to
  `crates/finder/src/imaging/astap.rs:37`). Whether MCP is on (`crates/finder/src/mcp/mod.rs:45`). The console's version,
  which `GET /api/health` already gives (`crates/finder/src/api.rs:1352`).
- Q: What does nothing read today? → A: the scope node's computer: its power and
  throttling, the time since it booted, its temperature, its free storage, whether its
  clock is synchronised, whether its INDI servers answer for the devices its config
  names, and its UPS board's power source and charge; the time a read takes from the
  viewer's device and back; the viewer's own clock; whether ASTAP's program and
  database are where the console was told; and when MCP last admitted or refused a
  request.
- Q: Where does the console already draw its own lines? → A: A live pointing older
  than 5 s is stale (`crates/finder/src/pushto.rs:200`); the page warns after 30 s unsolved
  (`crates/finder/web/src/components/FieldWarning.tsx:18`); a solve counts as a sync only when its field lies within
  `0.95 * min..=1.05 * max` of the database in use (053, `crates/finder/src/session.rs:1537`); the page
  reads the session every 500 ms while a mount is connected (`crates/finder/web/src/useSession.ts:64`).
  The status reads these lines rather than drawing its own.
- Q: Can the clock row compare the scope node's clock with the console's? → A: Not from
  the link. The scope node keeps `CLOCK_MONOTONIC`'s boot-relative time
  (`crates/scope-node/src/clock.rs:1`, `crates/scope-node/src/clock.rs:12`), and the **clock offset** (GLOSSARY.md,
  `crates/scope-link/src/clock.rs:60`) maps that onto the console's clock; it says nothing
  of whether either clock tells the right time. The node's kernel says whether its
  clock is synchronised, and the viewer's device can hand in its own clock.
- Q: Is the scope link's round trip the link the owner sees? → A: Not on the Pi 5 rig:
  the console runs beside the node and the heartbeat runs over localhost
  (`docs/architecture.md:255`, `docs/architecture.md:268`). The link that can be slow is the one from the
  owner's phone or laptop to the console, which only the viewer can time.
- Q: Can MCP clients be counted? → A: No. The endpoint is stateless
  (`NeverSessionManager`, `crates/finder/src/mcp/mod.rs:108`): no session outlives a
  request. MCP's door sees every request (`crates/finder/src/mcp/door.rs:67`): it can note
  the time of the last tool call it admits and of the last request it refuses.
- Q: Can a row repeat a part's error? → A: No. The INDI adapter's errors name the
  server's address (`crates/scope-node/src/imaging/indi/mod.rs:583`), and the imaging
  view carries the node's words as `error`; a row has words of its own instead.
- Q: Who can read the status? → A: Whoever can read the session: the pairing gate,
  `gate` (`crates/finder/src/pairing.rs:335`), refuses every path but `/api/stop` and an
  enabled `/mcp` (`crates/finder/src/pairing.rs:341`) to a device that has not paired, with
  401 and 056's words.
- Q: How does the scope node read its computer on Linux? → A: The Raspberry Pi
  firmware's `vcgencmd get_throttled` answers `throttled=0x…`: bit 0 under-voltage now,
  1 the speed capped now, 2 throttled now, 3 the soft temperature limit now, and bits 16
  to 19 the same since boot (the firmware's own meanings as the seat knows them, not read
  from a local source; checked on the rig outside the factory, plan.md step 1); it needs
  the `video` group, which the node's user is already in (`crates/scope-node/README.md:39`). The
  time since boot is `CLOCK_BOOTTIME`, through `rustix::time::clock_gettime`, whose
  `time` feature `crates/scope-node/Cargo.toml:20` already enables. The temperature is in
  `/sys/class/thermal/thermal_zone0/temp`, in millidegrees. The free space is `statvfs`'s
  available blocks times the fragment size (`rustix::fs::statvfs`, the same line's `fs`
  feature). Whether the clock is synchronised is `timedatectl show
  --property=NTPSynchronized --value`. An INDI server answers a device's `CONNECTION`
  property when asked for it alone, `<getProperties version="1.7" device="…"
  name="CONNECTION"/>`, which the node's own INDI reader reads
  (`crates/scope-node/src/imaging/indi/protocol.rs:55`). The probe ran each reading against captured outputs, scratch
  programs and an in-test INDI server, never on the rig (plan.md § Outside the factory).
- Q: What powers the Pi 5 rig? → A: A Geekworm X1208 UPS board with one 21700 cell
  (`docs/hardware.md:94`). The seat's rig notes name its signals: a power-loss line on GPIO 6
  and a fuel gauge at I²C address 0x36. The firmware's `pinctrl get 6` prints the line's
  level, and i2c-tools' `i2cget -y 1 0x36 0x04 w` the gauge's state of charge: the
  chip's register holds whole percent in its high byte and 256ths in its low byte, and
  `i2cget`'s word read prints the two bytes swapped, so the printed word's low byte is
  whole percent (`0x8057` is 87.5 %) (the chip's register and byte order, the line's
  level for "on mains", and the `gpio` and `i2c` groups the node's user needs are the
  seat's memory, not a local source; checked on the rig, plan.md step 8). The
  power-loss service that would act on them is not built (`docs/hardware.md:139`).
- Q: What did a field night show? → A: `throttled=0x50000` at the first reading and at the
  last, bits 16 and 18: an under-voltage and a throttling since boot, neither then; the
  kernel's only under-voltage line came 6.3 s after boot, before the scope node started,
  and the computer was not restarted that night; 30.7 °C at the start and 45.0 °C at the
  end; 797 GB free at the end; each imaging frame 32,477,760 B; about 7.3 s a 5 s sub; the
  finder camera at 1 s, a frame about every 2 s; the field 1.615° on a database of 1.6°
  to 1.85°; mains power all night; and the node's first journal line stamped hours
  behind the night's own clock, the clock before network time reached it (owner
  decisions 2, 3 and 9).
- Q: What do 062 and 063 need? → A: 063, the status bar's five items and the panel's
  rows, each item's state and short word already decided; 062's checklist, the rows its
  equipment step needs, read rather than judged again (§ Interplay).

Where each row's reading lives (the probe built every one of them):

| Row (key) | Group | Reading | Where |
|---|---|---|---|
| Scope node (`scope_node`) | Scope node | paired, connected; uptime | `crates/finder/src/session.rs:417`, `crates/finder/src/link.rs:253`; NEW: the node's health service |
| Power (`power`) | Scope node | throttled bits now and since boot; the bits at boot | NEW: `vcgencmd get_throttled` and `CLOCK_BOOTTIME` on the node |
| Power source (`power_source`) | Scope node | on mains or on the cell; its charge | NEW: `pinctrl` and `i2cget` on the node |
| Temperature (`temperature`) | Scope node | °C | NEW: the thermal zone file on the node |
| Storage (`storage`) | Scope node | free bytes of the node's data folder; the imaging camera's frame and exposure | NEW: `statvfs` on the node; `crates/finder/src/imaging/mod.rs:229` |
| Clock (`clock`) | Scope node | the node's clock synchronised; the viewer's clock | NEW: `timedatectl` on the node; NEW: `device_time` from the viewer |
| INDI server (`indi`) | Scope node | each server answering; its named devices | NEW: a `CONNECTION` ask from the node |
| Mount (`mount`) | Mount | connected, firmware, resets | `crates/finder/src/session.rs:627` |
| Finder camera (`finder_camera`) | Finder camera | model, latest star frame's age and exposure, stars, settings out of range | `crates/finder/src/link.rs:251`, `crates/finder/src/link.rs:338` |
| Star database (`star_database`) | Finder camera | the solved field against the database in use, the time unsolved | `crates/finder/src/session.rs:548` |
| Imaging camera (`imaging_camera`) | Imaging camera | state, model, temperature, cooler | `crates/finder/src/imaging/mod.rs:62` |
| Imaging solver (`imaging_solver`) | Imaging camera | its program and database found | NEW: the adapter's own check |
| MCP (`mcp`) | MCP | on; the last call admitted and request refused | `crates/finder/src/mcp/mod.rs:45`; NEW: noted at MCP's door |
| This device (`device`) | Console | the round trip of the viewer's previous read | NEW: handed in by the viewer (`round_trip_ms`) |
| Site (`site`) | Console | set | the session's site |
| Console (`console`) | Console | uptime, build | NEW: the status's start; the build's commit or `CARGO_PKG_VERSION` |

### Session 2026-11-30 (the owner's answers and the flip)

- Q: The eleven decisions, the landing order and the flip? → A: The owner took every
  recommendation: the lines derived from each part's own limit (decision 2 (c)), the
  boot-time baseline and the power-source row (decisions 3 (d) and 11 (a)), MCP's row a
  look while its latest answer was a refusal (decision 6 (d)), and the rest as
  recommended; 071 lands before 062; flip, with every story built by GPT 6.1 Sol ("everything on 6.1 sol").

## Owner decisions

The owner answered all eleven on 2026-11-30 with their recommendations. Each keeps its
options and its evidence, and the scenarios are written to the answers. **One rule decides every row, in one
function, `judge`: a part is `down` when it cannot do its next job by its own measure,
a `look` when it reports trouble itself or will reach its own limit within the hour at
its own cadence, and `up` otherwise; numbers are shown, never judged by a line of ours
but that hour.** With it: each reading is taken beside what it reads; a row is absent
when the rig has no such part; a part reached through a scope node that is not
connected is down with `No scope node`; and no row repeats an error's text or names a
network, an address, a host or a token. So the status needs no rule for the laptop
console or the Pi 5 rig, none for MCP, none for a node built before this spec, and no
list of which errors are safe to show.

1. **Where each reading is taken** (FR-001 to FR-004, FR-009, FR-018).
   (a) **Beside what it reads**: the scope node reads its own computer and answers a new
   scope link service, `ScopeNodeHealth`, which the console asks every 10 s; the
   console reads its own parts; the viewer hands in its round trip and its clock.
   (b) The console reads the computer it runs on and calls that the scope node's,
   which is true only on the Pi 5 rig, and false for a laptop console. (c) The scope
   node adds its readings to each heartbeat answer, which changes 013's heartbeat every
   250 ms for readings that change over minutes. (d) The link row from the scope link's
   own heartbeat round trip: on the Pi 5 rig that is localhost, never slow (§
   Clarifications). Evidence: the probe built (a); the proto change is one additive
   service, as 025's and 030's were. **Recommendation: (a). Answered by the owner on 2026-11-30: (a).**
2. **The lines between up, look and down** (FR-007, FR-008, FR-010 to FR-018). (c)
   **The lines the one rule derives from each part's own limit**, measured on the field
   night: power, the firmware's own bits (decision 3); temperature shown and never
   judged by us, its heat judged by the firmware's own throttle bits on the power row
   (30.7 °C to 45.0 °C that night; from the seat's memory, a Pi 5 caps its speed at
   80 °C and throttles at 85 °C, both bits the power row reads); storage counted in the
   imaging camera's frames, `down` with no room for one frame (32.5 MB) and a `look`
   with under an hour of frames at the exposure in force (at 5 s, 720 frames, 23.4 GB;
   at 1 s, 117 GB; at 0.5 s, 234 GB; the night ended with 797 GB, 24,544 frames of
   4944 × 3284 × 2 B, 32,472,192 B, or 24,539 of the night's 32,477,760 B FITS files,
   34 h at 5 s); the clock judged by the node's kernel (`Not synced` a look); the INDI
   server down when it does not take the connection, a look when a named device does not
   answer; the finder camera down once its latest frame is at least its own exposure and
   the console's 5 s live line old (6 s at that night's 1 s; 10 s at 5 s); the star
   database a look outside 053's sync line of the database in use (1.52° to 1.94° for
   that night's 1.6° to 1.85°) or 30 s unsolved, the page's own line; this device a look
   at a round trip of the page's own 500 ms read; the imaging camera a look when its
   cooler runs at full power more than 1 °C above its set point (the one line of ours
   beyond the hour: the cooler's own limit is full power, and 1 °C keeps a cooler
   settling onto its set point up); the mount a look after a reset, down when it does
   not answer. (a) The draft's lines (temperature 70 °C, storage 10 GB and 1 GB, link
   1 s, clock 2 s and 60 s, the finder camera 5 s whatever its exposure): guessed, and
   wrong for the rig (10 GB is 37 minutes of subs; a 5 s exposure reads down between
   frames). (b) Other numbers the owner names. **Recommendation: (c). Answered by the owner on 2026-11-30: (c).**
3. **The power row's since-boot bits** (FR-002, FR-010). (d) **A boot-time baseline**:
   the node keeps the bits of its first reading as those at boot only when that reading
   comes within 60 s of the computer's boot (`CLOCK_BOOTTIME`); bits in that baseline
   are said and leave the row up (`Low voltage and throttled at boot · OK since`); any
   other since-boot bit is a look (`… since the computer started`); a bit now is a look
   (`… now`). On the field night the node started with the computer and was never
   restarted, so `0x50000` reads `up` all night; a node restarted mid-night (`deploy-pi.sh
   --binaries-only`, or `Restart=always`, `crates/scope-node/README.md:85`) cannot tell a boot dip from a
   later one and says `look`. (a) The draft's: bits at the node's start, which after a
   mid-night restart takes a night's under-voltage as the new baseline and reads `up`.
   (b) Every since-boot bit a look, as the mockup draws it: a look all night for a dip
   at boot (`docs/hardware.md:123`, "one under-voltage early in most boots"). (c) Only bits now
   count. **Recommendation: (d). Answered by the owner on 2026-11-30: (d)**, its 60 s checked on the rig against the node's start
   since boot (plan.md step 1).
4. **Refresh and cost** (FR-003, FR-009). (a) **The console asks the scope node every
   10 s, from the first read of the status while the console lives, and a reply stands
   for 30 s**; the node, for each ask, runs four programs, reads one file and the boot
   clock, calls `statvfs` off its async threads, and asks each INDI server it names,
   together, for its named devices' `CONNECTION` alone; each part bounded by 2 s. (b)
   Every 30 s. (c) On every read of the status. **Recommendation: (a). Answered by the owner on 2026-11-30: (a).**
5. **What a down row says** (FR-006, FR-007, FR-012 to FR-016). (a) **Words of the
   row's own: what is wrong and one thing to try**, pointing at the part the readings
   blame: an imaging camera that does not answer while the INDI server does not either
   says `check that indiserver is running`, and otherwise `check its cable, and turn it
   on before INDI starts`; a node with no imaging camera has no row. (b) The part's own
   error, which for INDI names the server's address. **Recommendation: (a). Answered by the owner on 2026-11-30: (a).**
6. **What MCP clients see** (FR-008, FR-019). (d) **`get_status` reads the same status
   as the route, without the viewer's rows; MCP's row says when MCP's door last admitted
   a tool call, and is a look while the door's latest word was a refusal (401, 403 or
   429; not the 413 for a body over its limit)**, the failure an assistant meets. (a)
   The same without refusals: a row that is never anything but up. (b) Count clients by the names they send in `initialize`,
   which a stateless endpoint does not keep. (c) No tool. **Recommendation: (d). Answered by the owner on 2026-11-30: (d).**
7. **The INDI server's reading** (FR-003, FR-012). (a) **Ask each server, all together,
   for the `CONNECTION` property of each device the config names on it, and listen until
   each has answered or 2 s pass**: down when a server does not take the connection, a
   look when a named device does not answer, up otherwise; a server with no device named
   is only connected to. No full property dump: the ask names the device and the
   property. (b) Only connect: up or down. (c) No row: infer it from the cameras' rows.
   (d) Read the node's own INDI connections (`crates/scope-node/src/imaging/indi/mod.rs`'s `Devices`):
   no new connection, but a command added to 065's adapter, its handle carried to the
   health service, and a reading that is empty while the adapter has not yet dialled;
   larger than (a) by reading, and in a file 065 is changing. Evidence: the probe built
   (a); two in-test servers answering after 1.2 s each are read in under 2 s, which
   servers asked one after another are not. What only the rig shows: the driver's
   answer to the ask while an exposure runs, and that the re-sent `CONNECTION` disturbs neither
   camera's own connection (plan.md step 5). **Recommendation: (a). Answered by the owner on 2026-11-30: (a).**
8. **Whose storage** (FR-003, FR-004, FR-017). (a) **The scope node's data
   folder**: the folder its `[imaging] save_dir` names, or `/` without one. (b) The
   console's imaging folder, read by the console, which needs `rustix` in
   `crates/finder` (a dependency change, Constitution IV). (c) Both, in two rows.
   Evidence: on the Pi 5 rig the console's `--imaging-dir` and `/` are one drive (the
   field night's rig checks: root on the NVMe drive, `--imaging-dir` under `/var/lib`).
   **Recommendation: (a). Answered by the owner on 2026-11-30: (a).**
9. **What the clock row judges** (FR-012, FR-018). (a) **The node's kernel's flag
   alone; beside `Not synced`, the console's clock against the viewer's device**, shown
   and not judged (a phone keeps network time; the field night's journal shows the rig's
   clock hours off before network time reached it). (b) The draft's lines, 2 s and
   60 s from the device: numbers of ours, and the device's own error is unknown. (c)
   The clock offset (GLOSSARY.md), which is a mapping, not an agreement.
   **Recommendation: (a). Answered by the owner on 2026-11-30: (a).**
10. **Names, groups and the console's build** (FR-005, FR-007, FR-008). (c) **The
    glossary's names; groups that are the status bar's items** (`Scope node`, `Mount`,
    `Finder camera`, `Imaging camera`, `MCP`, then `Console` for the panel), each with
    its state and the short word of its worst row; a row for a part the rig lacks is
    absent; the console's row gives `kit <commit>` when the build names its commit in
    `PLATE_SOLVER_COMMIT` (`option_env!`, no build script), else `version
    <CARGO_PKG_VERSION>`. Nothing in the repository sets it at 21d5354a; the field kit's
    build, which already records its commit beside the binaries, is to set it (plan.md
    step 10), and a plain build reads `version 0.1.0`. (a) The draft's: groups of its own and the
    version alone, which never changes (`0.1.0`). (b) The mockup's names (`The Pi`;
    GLOSSARY.md: **Scope node**, _Avoid_ "the Pi"). **Recommendation: (c). Answered by the owner on 2026-11-30: (c).**
11. **The rig's power source** (FR-002, FR-003, FR-011). (a) **A power-source row** from
    the X1208's power-loss line and fuel gauge, read by the node through `pinctrl` and
    `i2cget` behind the same fake as every reading: `up` `On mains · cell <p> %`, a
    look `On battery · <p> %`; no new crate, and inside the size line (plan.md § Plan
    traps 1). Until the power-loss service is built it is the only warning that the cell
    is carrying the Pi. (b) Out of scope, carried to the power-loss service's spec, which
    reads the same two signals. Evidence: the probe built (a); the signals' details rest
    on the seat's memory and are checked on the rig. **Recommendation: (a). Answered by the owner on 2026-11-30: (a).**

## Owner approvals

Flipping this spec to `ready` approves the answer to every owner decision above, and the
following. Each is named in the FR that makes it. No existing test, golden, fixture or CI
file changes.

1. **An additive scope link service** (FR-001): `ScopeNodeHealth` with `Health`,
   `HealthRequest`, `HealthReply` and `IndiHealth`, appended to
   `crates/scope-link/proto/scope_node/v1/scope_node.proto`; no existing message, field
   or service changes. A node built before this spec answers `UNIMPLEMENTED`.
2. **New public API in `crates/scope-node`** (FR-002 to FR-004): the module
   `scope_node::health` (`Host`, `HostFuture`, `HostReading`, `IndiReading`,
   `IndiServer`, `LinuxHost`, `HealthService`, `devices`, `parse_throttled`,
   `parse_millidegrees`, `parse_synced`, `parse_level`, `parse_charge`, `READ_LIMIT`,
   `BOOT_WINDOW`) and `NodeService::with_host`. The node runs `vcgencmd`, `timedatectl`,
   `pinctrl` and `i2cget` as separate programs and asks the INDI servers its config
   names for their named devices' `CONNECTION`.
3. **New public API in `crates/finder`** (FR-005 to FR-019): the module
   `finder::status`, `link::HealthClient` and `LinkManager::health`; the route
   `GET /api/status` and the MCP tool `get_status`.
4. **Edits to shared console files** (FR-005, FR-008, FR-009): in `api.rs`, one
   `AppState` field, its accessor and one `routes.merge` line; in `link.rs`, the health
   client opened with the mount and raw clients and handed out as they are; in
   `mcp/door.rs`, a refusal noted before each of its three refusals (its two 403s and
   `admits_mcp`'s 401 or 429, not the 413 for a body over its limit) and a tool call
   noted after the door admits it, changing no answer. `session.rs` is not touched.
5. **A provided method on the imaging solver's port** (FR-016): `ImagingSolver::check`,
   answering `None` unless an adapter overrides it, and `SolverCheck`; ASTAP's adapter
   overrides it. This extends 032 FR-001, quoted there.
6. **The words** (FR-020 to FR-022): the finder README's `## Status` section, API row
   and MCP paragraph; the scope-node README's `## The health service`; the glossary's
   **Status** and **Node health**; and the public docs' count of MCP tools, one more.

## Interplay with 062 and 063

**Landing order: 071 first; then 062 stage 2, re-anchored on 071; then 063, which depends
on both.** 071 changes nothing of 062's; the seat changes 062's trio (committed at
c6123595) in its next round, before its flip.

- **071 is the one judge of every part.** What 062 must change:
  1. Its FR-013's `equipment` reads `finder::status::read(state, Viewer::default())`
     and `StatusView::row` (FR-005 here) for the keys `site`, `scope_node`, `star_database`,
     `mount` and, imaging only, `imaging_camera`, instead of judging the session's site,
     node, field, mount and imaging view again.
  2. Its done rule, suggested: `site` and `star_database` `up`; `scope_node`, `mount`
     (unless push-to only is chosen) and, imaging only, `imaging_camera` present and not
     `down`. An absent `mount` row is no mount; an absent `imaging_camera` row is not
     ready. Whether a later `No solve for …` look undoes the step is 062's to say.
  3. `missing` lists 071's keys in that order; 062's `node` and `link` become
     `scope_node`, and `field` becomes `star_database`.
  4. `reason` is the first such row's `words`; 062's own reason strings go.
  5. Its copy of `0.95 * min..=1.05 * max` in `setup.rs` goes: the star database's row
     is the field line (053's sync line, FR-013 here).
  6. Its page names follow the UX split (Start, Observe, Image, Settings, Tools): "on
     Setup" becomes `Settings` for pairing and `Start` for the site; never "Setup".
  7. `push_to_only` is cleared once the mount's row is `up`, 062's "until a mount
     answers".
  8. `depends_on_landed` gains 071; its equipment story is re-measured after the
     re-anchor, and shrinks.
  9. Its docs count MCP tools as the code holds them at its base; no test of 071 pins a
     count (FR-022).
- **063 draws the bar and the panel** from `GET /api/status`: one bar item per group,
  its shape the group's `state`, its word the group's `short`; the panel's rows in
  order. 063 hands in `round_trip_ms` and `device_time` and names the pages the words
  name.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate command.** Every scenario runs in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test`
  gate's first command, each test in its own process. The tests that wait run under
  `#[tokio::test(start_paused = true)]`, and every state awaited comes within 120 s of
  paused time; the tests over scratch programs and in-test INDI servers run in real
  time.
- **The node rig** is a `NodeService` over a `SyntheticCamera` and the `SystemClock`
  with the token `test-token` and default `Settings`, served over
  `scope_link::memory::channel_pair`, with or without `with_host` of a fake host, and
  its health called through `ScopeNodeHealthClient` with a bearer token.
- **A fake host** is a `scope_node::health::Host` whose `read` answers the readings
  the test sets: in turn, the last from then on, or whatever the test last set.
- **An in-test INDI server** listens on a loopback port, keeps every line asked of it,
  and answers each line, after the test's delay, with the `defSwitchVector` of
  `CONNECTION` for the device the line names when it is one of the test's devices.
- **The status rig** is a `SimNode` over `crate::support::live::sim()` with the token
  `test-token` and a 500 ms frame interval, its routes served over an in-memory duplex
  for each connection through `Transport::connector`, as
  `crates/finder/tests/console/imaging_align.rs` reaches its node; a `Session` paired
  with it at `crate::support::live::START`; and `AppState::shared` over
  `crate::support::live::DB` with `with_session`, `with_clock` of the simulator's clock
  and `with_link`, served by `finder::router`. Where a scenario says so, the node's
  service has a fake host attached with `with_host` before the status is first read,
  the node is served as one built before 071 (`tonic::service::Routes::new` of
  `node.service().into_server()` alone), or the state has `with_imaging` over a scratch
  folder and `with_imaging_solver` of the case's solver. The simulator's finder camera
  takes 0.2 s exposures.
- **The simulated console** is `AppState::shared` over `DB` with
  `with_simulation(START, SimulationTransport::Memory)`, as `--simulate` builds it: its
  own session stores no node address or token.
- **The goto rig** is `crate::support::goto::Rig::new(START, 50.0, 120.0, true)`: a
  simulated mount and finder camera, paired, with a site.
- **The bare console** is `AppState::shared` over `DB` alone, served by
  `finder::router`: no link, no imaging.
- **The MCP rig** is `crate::support::mcp`'s `app(state(), peer)`, the tools called with
  `tools/call` as `crates/finder/tests/mcp/` calls them; **the loopback peer** and
  **a public peer** are the peers `crates/finder/tests/mcp/endpoint.rs` uses for each.
- **A row** is the row of that `key` in any group of `status` (`StatusView::row` in a
  rules test); it is **absent** when no group holds one. A row's JSON is `{key, name,
  state, words}`, with `model` for a camera and `short` when not up. **Awaiting** a
  state reads `GET /api/status` every 100 ms until it holds.
- **Oracles.** The fake host's readings; the captured outputs of `vcgencmd
  get_throttled`, a thermal zone, `timedatectl`, `pinctrl` and `i2cget`, written as
  literals; the lines an in-test INDI server keeps and its device names; the files and
  configs the test writes; the simulator's camera models and the region
  `GET /api/imaging` reports; 056's words; and the words of these scenarios. No expected
  value comes from `judge` or from a constant of `status` or `health`.

### User Story 1 - The scope node answers its health (Priority: P1)

As the owner, I need the scope node to answer the console with what it reads of the
computer it runs on, and to keep the firmware's bits at boot apart from later ones, so
that the console can tell me what the page cannot see.

**Why this priority**: The rows the field night needed come only from here.

**Independent Test**: `crates/scope-node/tests/health.rs`, new. During development,
`cargo nextest run -p scope-node --locked -E 'binary(health)'`.

**Acceptance Scenarios**:

1. **Given** the node rig with a fake host whose reads answer throttled `0x50000` at
   20 s and 110 s after boot and `0x50005` from the third, each with 52.5 °C, the clock
   synchronised, INDI reachable with 2 of 2 named devices, 797,000,000,000 free bytes,
   on mains and the cell at 87.5 %, **When** a committed test waits 90 s of paused time
   and calls `Health` twice with `test-token` and once with `wrong-token`, **Then** it
   asserts that the first reply has `uptime_s` within 1 of 90, `throttled` `0x50000`,
   `throttled_at_boot` `0x50000`, `temp_c` 52.5, `clock_synced` true, `free_bytes`
   797000000000, `on_mains` true, `cell_pct` 87.5 and `indi` reachable with 2 devices of
   2 named; that the second has `throttled` `0x50005` and `throttled_at_boot` still
   `0x50000`; and that the third fails with `Unauthenticated`.
2. **Given** the node rig with no host, and the node rig with a fake host whose reads
   answer throttled `0x50000` 3600 s after boot, **When** a committed test waits 30 s of
   paused time and calls `Health` on the first once and on the second twice, **Then** it
   asserts that the first reply's `uptime_s` is within 1 of 30 and that it equals a
   default `HealthReply` with that `uptime_s`; and that both of the second's have
   `throttled` `0x50000` and no `throttled_at_boot`.

### User Story 2 - The scope node reads its computer on Linux (Priority: P1)

As the owner, I need the scope node to read its power, the time since boot, its
temperature, its storage, its clock, its INDI servers and its UPS board on the Pi, each
within a bound, so that a reading the computer cannot give is left out rather than
holding up the rest.

**Why this priority**: It is the rig's half of the service; US1's reply is empty on the
rig without it.

**Independent Test**: `crates/scope-node/tests/health_linux.rs`, new. During development,
`cargo nextest run -p scope-node --locked -E 'binary(health_linux)'`.

**Acceptance Scenarios**:

1. **Given** captured outputs, **When** a committed test parses them, **Then** it
   asserts that `parse_throttled` reads `throttled=0x50000\n` as `0x50000`,
   `throttled=0x0\n` as 0 and `error=1 error_msg="Command not registered"\n` as none;
   `parse_millidegrees` `48312\n` as 48.312 and `\n` as none; `parse_synced` `yes\n` as
   true, `no\n` as false and an empty string as none; `parse_level` ` 6: ip    pu | hi
   // GPIO6 = input\n` as true, the same with `lo` as false and an empty string as none;
   and `parse_charge` `0x8057\n` as 87.5, `0x0064\n` as 100 and `Error: Read failed\n`
   as none.
2. **Given** a scratch folder holding programs that print `throttled=0x50005`, `no`,
   ` 6: ip    pu | lo // GPIO6 = input` and `0x8057`, a thermal file holding `48312`,
   an in-test INDI server answering `ZWO CCD ASI071MC Pro` and `ZWO CCD ASI120MM Mini`
   after 1.2 s and another answering `ZWO CCD ASI071MC Pro` after 1.2 s, and a closed
   port, **When** a committed test reads a `LinuxHost` over those programs, that file,
   the scratch folder, both devices on the first server and the first on the other; then
   one whose `vcgencmd` is a program that sleeps 10 s, whose thermal file is missing,
   whose `timedatectl` is a missing program, whose `pinctrl` is a program that prints
   ` 6: ip    pu | lo // GPIO6 = input` and exits 1, whose `i2cget` is a program that
   prints `0x8057` and exits 1 and whose data folder is missing, over the first server
   naming `ZWO CCD A&B` and the closed port naming the first device; then one over the
   first server naming no device; then one over no server, **Then** it asserts that the
   first reading comes in under 2 s with throttled `0x50005`, 48.312 °C, not
   synchronised, off mains, the cell at 87.5 %, INDI reachable with 3 devices of 3
   named, more than 0 free bytes and more than 0 s since boot, the first server having
   been asked exactly
   `<getProperties version="1.7" device="ZWO CCD ASI071MC Pro" name="CONNECTION"/>`
   and the same for `ZWO CCD ASI120MM Mini`, and the other the first line alone; that the
   second comes in under 3 s with no throttled bits, temperature, synchronised flag,
   power line, charge or free bytes, and INDI not reachable with 0 devices of 2 named,
   the first server then asked exactly
   `<getProperties version="1.7" device="ZWO CCD A&amp;B" name="CONNECTION"/>`; that the
   third has INDI reachable with 0 devices of 0 named; and that the fourth has no INDI
   reading.
3. **Given** four node configs: none of INDI; the finder camera on INDI and an
   `[imaging]` table on INDI at one address, naming `ZWO CCD ASI120MM Mini` and
   `ZWO CCD ASI071MC Pro`, with `save_dir = '/srv/frames'`; the finder camera on INDI at
   INDI's default address and an `[imaging]` table on INDI at another, neither naming a
   device; and a simulated `[imaging]` table with `save_dir = '/srv/frames'`, **When** a
   committed test makes `LinuxHost::for_config` of each, **Then** it asserts that the
   first asks no INDI server and reads `/`; the second asks that one address for both
   devices, the finder camera's first, and reads `/srv/frames`; the third asks the
   default address and then the other, each for no device, and reads `/`; and the fourth
   asks none and reads `/srv/frames`.

### User Story 3 - The status reads the scope node and the finder camera (Priority: P1)

As the owner, I need one read that tells me which parts of the rig work, each with what
it is doing or what to try, grouped as the status bar shows them, beginning with the
scope node and the finder camera.

**Why this priority**: It is the route, the shape, the groups and the one place every
row is judged; every later story adds rows to it.

**Independent Test**: `crates/finder/tests/console/status.rs` and
`crates/finder/tests/console/status_rules.rs`, new. During development,
`cargo nextest run -p finder --locked -E 'test(/status/)'`.

**Acceptance Scenarios**:

1. **Given** the bare console, and a console behind the pairing gate as
   `crates/finder/tests/console/pairing.rs` builds one, **When** a committed test reads
   `GET /api/status` from the bare console and from a phone that has not paired,
   **Then** it asserts that the bare console answers 200 with `status.state` `down`, its
   first group exactly `{"name": "Scope node", "state": "down", "short": "not paired",
   "rows": [{"key": "scope_node", "name": "Scope node", "state": "down", "words": "Not
   paired · pair it in Settings", "short": "not paired"}]}` and its second exactly
   `{"name": "Finder camera", "state": "down", "short": "no scope node", "rows":
   [{"key": "finder_camera", "name": "Finder camera", "state": "down", "words": "No
   scope node", "short": "no scope node"}]}`; and that the phone is answered 401 with
   `error` exactly `this device is not paired: open the console's page and enter the
   console token`.
2. **Given** the status rig, and the simulated console, **When** a committed test awaits
   the finder camera's row `up` on the status rig, then stops the node's frames with
   `node.service().controls().stop_frames()` and awaits that row `down`, then awaits the
   finder camera's row `up` on the simulated console, **Then** it asserts that the first
   row's `model` is `simulator` and its words are `Live · <n> stars` with `<n>` a whole
   number above 0, with the scope node's row `up`; that the second row's words are `No
   frame for 5 s · check its cable` with the scope node's row still `up`; and that the
   simulated console's scope node row is `up`.
3. **Given** facts a committed test writes, **When** it judges them with
   `finder::status::judge`, **Then** it asserts that the scope node's row is `down` `Not
   paired · pair it in Settings` neither paired nor connected, `down` `Not connected ·
   check that scope-node is running` paired and not connected, and `up` `Connected`
   connected, paired or not; that with a connected node, the model `ZWO CCD ASI120MM
   Mini` and 34 stars, the finder camera's row is `up` `Live · 34 stars` at 0.4 s and
   4.9 s since its latest star frame with no exposure known, `look` `Live · 34 stars · a
   setting outside its range, sent as automatic` at 0.4 s with one setting out of range,
   `down` `No frame for 5 s · check its cable` at 5.0 s, `up` `Live · 34 stars` at 9.9 s
   and `down` `No frame for 10 s · check its cable` at 10.0 s with a 5 s exposure, `down`
   `No frame for 12 min · check its cable` at 754 s with a 1 s exposure, and `down` `No
   frame yet · check its cable` before any, keeping the model and with the short word
   `no frames`; and `down` `No scope node` once the node is not connected.

### User Story 4 - The site, MCP, the console and the counts (Priority: P1)

As the owner, I need the status to say whether the site is set, when MCP last served or
refused an assistant, which build the console runs and for how long, and to count the
rows in one line.

**Why this priority**: The status bar's MCP item and the panel's summary line come from
here.

**Independent Test**: `crates/finder/tests/console/status_counts.rs` and
`crates/finder/tests/mcp/status.rs`, new. During development,
`cargo nextest run -p finder --locked -E 'test(/status/)'`.

**Acceptance Scenarios**:

1. **Given** the bare console, **When** a committed test reads `GET /api/status`,
   **Then** it asserts that it answers 200 with `status` exactly `{"state": "down",
   "summary": "2 up · 1 to look at · 2 down", "up": 2, "look": 1, "down": 2, "groups":
   [{"name": "Scope node", "state": "down", "short": "not paired", "rows": [{"key":
   "scope_node", "name": "Scope node", "state": "down", "words": "Not paired · pair it in
   Settings", "short": "not paired"}]}, {"name": "Finder camera", "state": "down",
   "short": "no scope node", "rows": [{"key": "finder_camera", "name": "Finder camera",
   "state": "down", "words": "No scope node", "short": "no scope node"}]}, {"name":
   "MCP", "state": "up", "rows": [{"key": "mcp", "name": "MCP", "state": "up", "words":
   "On · no call yet"}]}, {"name": "Console", "state": "look", "short": "site not set",
   "rows": [{"key": "site", "name": "Site", "state": "look", "words": "Not set · set it
   on Start", "short": "site not set"}, {"key": "console", "name": "Console", "state":
   "up", "words": "Up 0 s · version <v>"}]}]}`, `<v>` being `CARGO_PKG_VERSION`.
2. **Given** facts of a connected scope node that a committed test writes, **When** it
   judges them, **Then** it asserts that the site's row is `look` `Not set · set it on
   Start` without a site and `up` `Set` with one; that MCP's row is `up` `Off` when off
   (with or without a call 3 s and a refusal 1 s before), `up` `On · no call yet`, `up`
   `On · last call 40 s ago` at 40.9 s, `up` `On · last call 3 h 12 min ago` at 11,520 s,
   `look` `On · refused a request 3 s ago` with a call 40.9 s and a refusal 3 s before,
   `up` `On · last call 2 s ago` with a call 2 s and a refusal 40 s before, and `look`
   `On · refused a request 1 min ago` with a refusal 75 s before and no call; that the
   console's row is `up` `Up 12 min · kit c46e735d` at 720 s with the build `kit
   c46e735d`; that with the site and no star frame yet the status is `down` with 4 up, 0
   to look at and 1 down and the summary `4 up · nothing to look at · 1 down`; that with
   a frame 0.1 s old and no site it is `look` with `4 up · 1 to look at · nothing down`,
   its groups, in order, `Scope node` `up`, `Finder camera` `up`, `MCP` `up` and
   `Console` `look` with the short word `site not set`, and `StatusView::row` of `mount`
   none; and that with the site it is `up` with `5 up · nothing to look at · nothing
   down`.
3. **Given** the MCP rig on the loopback peer and the same state on a public peer, an
   MCP rig with MCP turned off, and a fresh MCP rig on the loopback peer, **When** a
   committed test calls `get_session` from the public peer, reads the status, calls
   `get_session` from the loopback peer, reads the status, waits 75 s of paused time and
   reads it again, then reads the status of the rig with MCP off, then sends a
   `tools/list` to the fresh rig and reads its status, **Then** it asserts that the
   public peer's call is answered 403; that MCP's row then reads exactly `{"key": "mcp",
   "name": "MCP", "state": "look", "words": "On · refused a request 0 s ago", "short":
   "refused"}`; that the loopback call answers a `structuredContent` object and MCP's
   row then reads `On · last call 0 s ago`, and 75 s later `On · last call 1 min ago`;
   that with MCP off it reads exactly `{"key": "mcp", "name": "MCP", "state": "up",
   "words": "Off"}`; and that the `tools/list` is answered 200 and leaves the fresh
   rig's MCP row `On · no call yet`.

### User Story 5 - The scope node's own readings reach the status (Priority: P1)

As the owner, I need the scope node's readings of its computer in the status: how long it
has been up, its power and power source, its temperature, its clock and its INDI server.

**Why this priority**: These are the rows nothing else can give, and the field night's.

**Independent Test**: `crates/finder/tests/console/status_node.rs`, new. During
development, `cargo nextest run -p finder --locked -E 'test(status_node)'`.

**Acceptance Scenarios**:

1. **Given** the status rig with a fake host attached whose reading the test sets to
   throttled `0x50000` 20 s after boot, 52.7 °C, the clock synchronised, INDI reachable
   with 2 of 2 named devices, 797,400,000,000 free bytes, on mains and the cell at
   87.5 %, **When** a committed test awaits a power row, then sets throttled `0x50005`
   and awaits that row `look`, then sets `0x70000` and awaits its words to change,
   **Then** it asserts that the first read's rows are power `up` `Low voltage and
   throttled at boot · OK since`, power source `up` `On mains · cell 87 %`, temperature
   `up` `52 °C`, clock `up` `Synced` and INDI server `up` `Up · 2 devices`, and the scope
   node's `up` with words beginning `Up ` and ending ` s`; that the second's power row is
   `look` `Low voltage and throttled now` and the status `look`; and that the third's
   power row is `look` `Speed capped since the computer started`.
2. **Given** the status rig with a fake host attached reading as US5-S1's first, the
   status rig with no host attached, and the status rig with its node served as one
   built before 071, **When** a committed test awaits a power row on the first, makes
   every later read of its host hang and waits 45 s of paused time, then awaits the scope
   node's words beginning `Up ` on the second and `Connected` on the third and waits 25 s
   of paused time, **Then** it asserts that 45 s after the hang the first has no power
   row and its scope node row is `up` `Connected`; and that the second's and third's
   scope node rows are `up` with those words and that the power, power source,
   temperature, clock and INDI server rows are absent from both.
3. **Given** facts of a connected scope node whose reading a committed test writes,
   **When** it judges them, **Then** it asserts that the scope node's row is `up` `Up 40
   s` at an uptime of 40.9 s, `Up 12 min` at 720 s and `Up 3 h 12 min` at 11,520 s.
4. **Given** facts of a connected scope node whose throttled bits and bits at boot a
   committed test writes, **When** it judges them, **Then** it asserts that the power row
   is absent without bits; `up` `OK` at 0 and 0; `up` `Low voltage and throttled at boot
   · OK since` at `0x50000` and `0x50000`; `look` `Low voltage and throttled now` at
   `0x50005` and `0x50000`; `look` `Speed capped since the computer started` at `0x70000`
   and `0x50000`; `look` `Soft temperature limit now` at `0x8` and 0; `look` `Low voltage
   and throttled since the computer started` at `0x50000` and none; `look` `Low voltage,
   speed capped, throttled and soft temperature limit since the computer started` at
   `0xF0000` and none; that at `0x50000` and none the row's short word, and its group's
   state and short word, are `look` `low voltage and throttled`; and that the power and
   temperature rows are absent once the node is not connected, though its reading holds
   bit 0 and 80 °C.
5. **Given** facts of a connected scope node whose reading a committed test writes,
   **When** it judges them, **Then** it asserts that the power source row is `up` `On
   mains · cell 87 %` on mains at 87.5 %, `up` `On mains` on mains with no charge, and
   `look` `On battery · 41 %` off mains at 41.9 %; that the temperature row is `up`
   `45 °C` at 45.0 and `up` `81 °C` at 81.3; that the power source, temperature, clock
   and INDI server rows are absent from a reading of a charge alone; that the clock row
   is `up` `Synced` synchronised and `look` `Not synced` not; and that the INDI server
   row is `up` `Up · 2 devices` at 2 of 2, `up` `Up · 1 device` at 1 of 1, `up` `Up` at 0
   of 0, `look` `Up · 1 of 2 devices · check the cameras' cables` at 1 of 2, and `down`
   `Not answering · check that indiserver is running` when not reachable.

### User Story 6 - The star database, the imaging camera and the mount (Priority: P2)

As the owner, I need rows for the parts the console itself holds: the star database
against the solved field, the imaging camera and its cooler, and the mount.

**Why this priority**: The console already knows these; the story gives them rows.

**Independent Test**: `crates/finder/tests/console/status_parts.rs`, new. During
development, `cargo nextest run -p finder --locked -E 'test(status_parts)'`.

**Acceptance Scenarios**:

1. **Given** the status rig with imaging and no imaging solver, and the goto rig,
   **When** a committed test awaits the imaging camera's row `up` on the first, and a
   mount row and a star database row on the second, **Then** it asserts that the imaging
   camera's `model` is `simulated imaging camera` and its words begin `Ready`; and that
   on the goto rig the mount's row is `up` `Connected`, the site's words are `Set`, and
   the imaging camera's row is absent.
2. **Given** facts of a connected scope node whose field report a committed test writes,
   with the database in use's range 10° to 30° and another database of 1° to 2.5°,
   **When** it judges them, **Then** it asserts that the star database's row is absent
   without a report; `look` `Not solved yet · waiting for a live solve to measure the
   field` with no field; `up` `Fits the 12.50° field` at 12.5°, `Fits the 9.60° field` at
   9.6° and `Fits the 31.40° field` at 31.4°; `look` `The 9.40° field is outside the
   range of the database in use` at 9.4°, and the same of `31.60°` at 31.6° and of
   `1.62°` at 1.62°; `up` `Fits the 12.50° field` at 12.5° with 29.9 s unsolved; and
   `look` `No solve for 30 s · check that a database fits the field` at 12.5° with 30 s
   unsolved, and the same of `45 s` with 45 s unsolved.
3. **Given** facts of a connected scope node whose imaging view and mount a committed
   test writes, the camera's model `ZWO CCD ASI071MC Pro`, **When** it judges them,
   **Then** it asserts that the imaging camera's row is absent at `off`, `no_service`
   and `no_camera`; `down` `No scope node` at `no_link`; `down` `Not answering · check
   its cable, and turn it on before INDI starts` at `error`; `up` `Ready` at `ready` with
   no temperature; `up` `Ready · 18.2 °C, cooler off` at 18.24 °C; `up` `Ready · -10.0
   °C, cooler on` at -10.0 °C, set point -10.0 °C and 45 % power; `look` `Ready · -8.9
   °C, cooler on · at full power above its set point` at -8.9 °C, set point -10.0 °C and
   100 %; `up` `Ready · -9.0 °C, cooler on` at -9.0 °C, set point -10.0 °C and 100 %;
   `down` `Not answering · check that indiserver is running` at `error` with the node's
   INDI reading not reachable; that the mount's row is absent before a mount is
   described; `up` `Connected`, `up` `Connected · firmware 3.40`, `look` `Connected ·
   firmware 3.40 · reset once since the scope node started: sync again` at 1 reset,
   `look` `Connected · reset 3 times since the scope node started: sync again` at 3 and
   `down` `Not answering · check its power and its cable` not connected; and `down` `No
   scope node` once the node is not connected.

### User Story 7 - The imaging solver and the storage (Priority: P2)

As the owner, I need to know that the imaging solver's program and database are where the
console was told, and how much room the scope node has left, counted in the imaging
camera's frames at the exposure in force.

**Why this priority**: A run fails on either at its first frame; the status says so
before it starts.

**Independent Test**: `crates/finder/tests/console/status_imaging.rs`, new. During
development, `cargo nextest run -p finder --locked -E 'test(status_imaging)'`.

**Acceptance Scenarios**:

1. **Given** the status rig with imaging and, in turn, no imaging solver; ASTAP's adapter
   with a program path that does not exist and a database folder holding `d50_0101.1476`;
   an empty program file and a folder holding only `h18_0101.1476` and `d500_0101.1476`;
   an empty program file and a folder holding `d50_0101.1476`, each with the database
   name `d50`; and the simulated imaging solver, **When** a committed test awaits the imaging solver's row
   for each, **Then** it asserts that the row is exactly `{"key": "imaging_solver",
   "name": "Imaging solver", "state": <s>, "words": <w>}`, with `"short": <x>` when not
   up, with, in that order, `look` `Not set up · start the console with --astap` `not
   set up`; `down` `ASTAP not found · check --astap` `not found`; `down` `ASTAP found ·
   no D50 database · check --astap-db` `no database`; `up` `ASTAP found · D50`; and `up`
   `Simulated`.
2. **Given** the status rig with imaging and no imaging solver, and a fake host reading
   797,000,000,000 free bytes alone attached to its node before the status is first
   read, **When** a committed test awaits the imaging camera's row `up` and then a
   storage row, then sends `PUT /api/imaging/settings` with `{"binning": 2}` and awaits
   that row once more, **Then** it asserts that the storage row is exactly `{"key":
   "storage", "name": "Storage", "state": "up", "words": "797 GB free · <n> frames"}`,
   `<n>` being 797,000,000,000 over two bytes a pixel of the width and height of the
   `roi` `GET /api/imaging` reports in its `settings`, each over its `binning`, rounded
   down; and that after the change the answer's `binning` is 2 and the row is the same
   with `<n>` from the answer's `settings`, each side halved.
3. **Given** facts of a connected scope node whose free bytes a committed test writes,
   with no imaging and then with a `ready` imaging camera whose frame is 4944 × 3284
   pixels at two bytes, 32,472,192 B, **When** it judges them, **Then** it asserts that
   the storage row is absent without free bytes; `up` `797 GB free` at 797,400,000,000
   and `up` `0.8 GB free` at 800,000,000 with no imaging; and, with the camera, `up`
   `797 GB free · 24544 frames` at 797,000,000,000 and 5 s; `up` `23.4 GB free · 720
   frames` at 23,400,000,000 and 5 s; `look` `23.3 GB free · 717 frames, under an hour at
   5 s` at 23,300,000,000 and 5 s; `look` `23.3 GB free · 717 frames, under an hour at
   0.5 s` at the same bytes and 0.5 s; `look` `117 GB free · 3603 frames, under an hour
   at 0.5 s` at 117,000,000,000 and 0.5 s; and `down` `0.0 GB free · no room for a
   frame` at 30,000,000 and 5 s, with the short word `full`.

### User Story 8 - The viewer's own measures and the MCP tool (Priority: P2)

As the owner, I need the page to hand in what only it can measure, its round trip and
its device's clock, and an MCP client to read the same status.

**Why this priority**: The device's row and the clock's words need it, and an agent asks
for the status as the page does.

**Independent Test**: `crates/finder/tests/console/status_viewer.rs` and
`crates/finder/tests/mcp/status_tool.rs`, new. During development,
`cargo nextest run -p finder --locked -E 'test(status_viewer) | test(status_tool)'`.

**Acceptance Scenarios**:

1. **Given** the bare console with `with_clock` of a simulator's clock, **When** a
   committed test reads `GET /api/status?round_trip_ms=38&device_time=<t>` at the
   clock's time `<t>`, then `?round_trip_ms=1400&device_time=<t + 75>`, then each of
   `?x=1`, `?round_trip_ms=fast`, `?round_trip_ms=-3`, `?device_time=-1` and
   `?device_time=NaN`, **Then** it asserts that the first answers 200 with the fourth
   group's first row exactly `{"key": "device", "name": "This device", "state": "up",
   "words": "38 ms round trip"}`, no clock row and the summary `3 up · 1 to look at · 2
   down`; that the second's device row is exactly `{"key": "device", "name": "This
   device", "state": "look", "words": "1.4 s round trip · slow", "short": "slow link"}`;
   and that the five answer 400 with `error` exactly `the status takes round_trip_ms and
   device_time and nothing else`, `round_trip_ms must be a whole number of
   milliseconds` twice, and `device_time must be Unix seconds` twice.
2. **Given** facts a committed test writes, with the console's clock at `<t>`, **When**
   it judges them, **Then** it asserts that the device and clock rows are absent with no
   round trip, no device time and no node; that the device row is `up` `38 ms round
   trip`, `up` `499 ms round trip`, `look` `0.5 s round trip · slow` and `look` `1.4 s
   round trip · slow` at 38, 499, 500 and 1400 ms; and that, with a connected node's flag
   and the device's clock, the clock row is `up` `Synced` synchronised with no device
   time and with one 75 s ahead; `look` `Not synced` not synchronised with none; `look`
   `Not synced · within 1 s of this device` at `<t + 0.9>`; `look` `Not synced · 1 s
   behind this device` at `<t + 1>`; `look` `Not synced · 12 min ahead of this device` at
   `<t − 720>`; `look` `Not synced · 3 h 30 min behind this device` at `<t + 12,600>`;
   and absent with a device time and no node.
3. **Given** the MCP rig on the loopback peer, **When** a committed test calls
   `get_status` with `{}`, reads `GET /api/status`, calls `get_status` with `{"x": 1}`
   and lists the tools, **Then** it asserts that the first call is not an error and its
   `structuredContent.status` equals the route's `status` read after it; that its summary
   is `2 up · 1 to look at · 2 down` and its third group exactly `{"name": "MCP",
   "state": "up", "rows": [{"key": "mcp", "name": "MCP", "state": "up", "words": "On ·
   last call 0 s ago"}]}`; that the second call is a tool error with exactly `get_status
   takes no arguments`; and that the list holds `get_status` with `readOnlyHint` true.

### User Story 9 - The READMEs, the glossary and the public docs say what the status reads (Priority: P3)

As the owner, I need the finder README to say what each row reads and where its lines
are, the scope-node README to say what the node reads of its computer and the programs it
runs, the glossary to name the status, and the public docs to list the new tool.

**Why this priority**: The route and the tool work without them; they are how a reader
finds the status and checks a row against the rig.

**Independent Test**: `crates/finder/tests/console/status_docs.rs`, new. During
development, `cargo nextest run -p finder --locked -E 'test(status_docs)'`.

**Acceptance Scenarios**:

1. **Given** the finder README, the scope-node README and the glossary, **When** a
   committed test reads them, **Then** it asserts that the finder README's `## Status`
   comes before `## Night mode` and holds `` `GET /api/status`, and the MCP tool
   `get_status`, read every part of the rig at ``, `| Row | Look | Down |`, `| Power | a
   low voltage, a capped speed, throttling or the soft temperature limit now, or since
   the computer started unless seen at boot | never |`, `| Storage | under an hour of
   the imaging camera's frames at the exposure in force | no room for one frame |`,
   `| Clock | the scope node's clock not synchronised | never |`, `` `round_trip_ms`, the
   round trip of its previous read, and `device_time`, its own `` and `No row names a
   network, an address or a` followed on the next line by `host, and a camera's error
   text is never repeated.`, with 14 lines beginning `| `, the header and 13 rows; that
   its `## API` holds a row beginning ``| `GET /api/status` | `{"status": ...}`: every part of the rig at once``;
   that it holds `The status has one tool:` followed by a blank line and ``- `get_status`
   takes no arguments and reads `{"status": ...}`, as``; that the scope-node README's
   `## The health service` holds `` `vcgencmd get_throttled` ``, `` `/sys/class/thermal/thermal_zone0/temp` ``,
   `` `timedatectl show --property=NTPSynchronized --value` ``, `` `pinctrl get 6` ``,
   `` `i2cget -y 1 0x36 0x04 w` `` and ``A node built before 071 answers `UNIMPLEMENTED` ``;
   and that the glossary holds `**Status**:` followed on the next line by `Every part of
   the rig read at once, each a row with its state, up, look or down`, and `**Node
   health**:` followed by `What the scope node reads of the computer it runs on, through
   the scope link's health service`.
2. **Given** the public docs, **When** a committed test reads `docs/guide/console.md`,
   **Then** it asserts that a line beginning `| ` names `` `get_status` ``.

### Edge Cases

- **A node built before 071** answers `Health` with `UNIMPLEMENTED`; the console keeps
  no reading and the node's computer's rows stay absent, the scope node's row `up`
  `Connected` (FR-009; US5-S2).
- **A reading older than 30 s** stands for nothing: the rows it gave are absent until
  the next reply (FR-009; US5-S2).
- **A node that loses its link**: its computer's rows go at once, and the finder camera,
  mount and imaging camera read `No scope node` (FR-006, FR-009).
- **A part the node cannot read** (no `vcgencmd`, `pinctrl` or `i2cget` on another
  computer, no thermal zone, no `timedatectl`, no INDI server named): that field is
  absent from its reply and its row from the status (FR-002, FR-003; US2-S2).
- **A program that hangs** is killed at its 2 s bound and its field is absent (FR-003;
  US2-S2). **A stalled drive** holds only its own blocking thread, for 2 s (FR-003).
- **INDI servers named twice**, the finder camera's and the imaging camera's on one
  server: asked once, for both devices (FR-003, FR-004; US2-S3).
- **A node restarted after boot** keeps no bits at boot: a since-boot bit is a look
  (FR-002, FR-010; US1-S2, US5-S4).
- **A device clock far off** beside a clock that is not synchronised: the clock row says
  by how much and which way (FR-018; US8-S2).
- **The simulator** pairs its own console privately and attaches no host, so
  `--simulate` shows the scope node up with its uptime and none of its computer's rows
  (FR-007; US3-S2).

## Requirements *(mandatory)*

### Functional Requirements

**The scope node's health service** (US1):

- **FR-001**: *(Owner approval 1.)* `crates/scope-link/proto/scope_node/v1/scope_node.proto`
  SHALL gain, after its last message, the service `ScopeNodeHealth` with
  `rpc Health(HealthRequest) returns (HealthReply)`, the empty message `HealthRequest`,
  `HealthReply` with `double uptime_s = 1`, `optional uint32 throttled = 2`,
  `optional uint32 throttled_at_boot = 3`, `optional double temp_c = 4`,
  `optional bool clock_synced = 5`, `optional IndiHealth indi = 6`,
  `optional uint64 free_bytes = 7`, `optional bool on_mains = 8` and
  `optional double cell_pct = 9`, and `IndiHealth` with `bool reachable = 1`,
  `uint32 devices = 2` and `uint32 named = 3`. No existing message, field or service
  SHALL change. The node SHALL serve it behind its token interceptor, as its other
  token services (US1-S1).
- **FR-002**: *(Owner approval 2.)* `scope_node::health` SHALL define `Host` (`read`,
  answering a `HostReading`: `throttled`, `boot_s`, `temp_c`, `clock_synced`, `indi` as
  an `IndiReading` of `reachable`, `devices` and `named`, `free_bytes`, `on_mains` and
  `cell_pct`, each optional), `IndiServer` (an address and the devices named on it) and
  `HealthService`; `NodeService::with_host` SHALL attach one host and panic with `a host
  is already attached` on a second, inside a tokio runtime. On attach the node SHALL read
  the host once; the first reading that has throttled bits SHALL decide the bits at
  boot: its bits when its `boot_s` is at most `BOOT_WINDOW` (60 s), else none, for the
  node's life. Each `Health` SHALL answer `uptime_s`, the seconds since the node's
  service was made, and, with a host, a fresh reading and the bits at boot; without one,
  `uptime_s` alone (US1-S1, US1-S2).

**The scope node's reading on Linux** (US2):

- **FR-003**: `LinuxHost` SHALL read, together and each part within `READ_LIMIT` (2 s),
  absent when it fails: `vcgencmd get_throttled`, read by `parse_throttled`; the time
  since boot from `CLOCK_BOOTTIME`; the thermal zone file, by `parse_millidegrees`;
  `timedatectl show --property=NTPSynchronized --value`, by `parse_synced`; `statvfs`
  of its data folder on a blocking thread, the available blocks times the fragment size;
  `pinctrl get 6`, by `parse_level` (`hi` on mains); `i2cget -y 1 0x36 0x04 w`, by
  `parse_charge` (the printed word's low byte whole percent, its high byte 256ths, as
  `i2cget` prints the register's two bytes swapped); and, for each
  distinct INDI server it names, all at once, a connection that sends
  `<getProperties version="1.7" device="<d>" name="CONNECTION"/>` for each device `<d>`
  named on it, the name escaped, and listens until each has defined `CONNECTION` or the
  bound passes since the ask, sending nothing to a server with no device named;
  `reachable` when every server took the connection and the request, `devices` the
  named devices that answered, `named` those asked, and no INDI reading when it names no
  server. A bare program name SHALL be looked up on `PATH`, no program SHALL run
  through a shell, and a program still running at the bound SHALL be killed (US2-S1,
  US2-S2).
- **FR-004**: `LinuxHost::for_config` SHALL name the finder camera's INDI server and
  device when `adapter = "indi"`, then the `[imaging]` table's when its adapter is
  `indi`, each at its configured address or INDI's default, a server named twice once
  with each device it names; and the folder `[imaging] save_dir` names, or `/`. The
  node's binary SHALL attach `LinuxHost::for_config` of its config to the service it
  serves (US2-S3).

**The status, the scope node and the finder camera** (US3):

- **FR-005**: *(Owner approvals 3 and 4.)* `GET /api/status` SHALL answer 200 with
  `{"status": <view>}`: `state`, the worst row's of `up` < `look` < `down`, and
  `groups`, in order `Scope node`, `Mount`, `Finder camera`, `Imaging camera`, `MCP` and
  `Console`, each `{name, state, short, rows}`, its `state` its worst row's and its
  `short` that worst row's first in order, absent when up; a group without rows left
  out. A row SHALL be `{key, name, state, words}`, with `model` for a camera's row when
  known and `short`, the problem in a word or two, whenever it is not up.
  `StatusView::row(key)` SHALL answer the row of that key, or none. The route SHALL sit
  behind the pairing gate as every `/api/` path does (US3-S1).
- **FR-006**: Every row's state and words SHALL be decided by
  `finder::status::judge(&Facts)` alone, from the facts the read gathers, by the one rule
  of § Owner decisions. A duration in words SHALL be its whole seconds, `<s> s` under a
  minute, `<m> min` under an hour and `<h> h <m> min` beyond. No row SHALL repeat a
  part's error text or name a network, an address, a host or a token. A part reached
  through a scope node that is not connected SHALL be `down` `No scope node`, short `no
  scope node` (US3-S1, US3-S3).
- **FR-007**: The scope node's row, `Scope node`, SHALL be `up` `Connected` whenever
  connected; `down` `Not connected · check that scope-node is running` (short `not
  connected`) while not connected with a node address and token stored; else `down`
  `Not paired · pair it in Settings` (short `not paired`). The finder camera's row,
  `Finder camera`, SHALL carry the camera's model and be late once its latest star frame
  is at least that frame's exposure and 5 s old, the console's live line
  (`crates/finder/src/pushto.rs:200`): `up` `Live · <n> stars` before; `look` with `· a setting
  outside its range, sent as automatic` added (short `setting out of range`) while a
  stored setting is outside the camera's ranges; `down` `No frame for <duration> · check
  its cable` once late; and `down` `No frame yet · check its cable` before the first;
  both down words short `no frames` (US3-S2, US3-S3).

**The site, MCP, the console and the counts** (US4):

- **FR-008**: The view SHALL also hold `summary`, `<up> up · <look> to look at · <down>
  down`, with `nothing to look at` and `nothing down` for 0, and the counts `up`, `look`
  and `down` of its rows. The site's row, in the group `Console`, SHALL be `up` `Set` or
  `look` `Not set · set it on Start` (short `site not set`). MCP's row SHALL be `up`
  `Off` while MCP is off; else `look` `On · refused a request <duration> ago` (short
  `refused`) while the door's latest refusal came after its latest admitted tool call;
  else `up` `On · no call yet` or `On · last call <duration> ago`, a call being any
  request MCP's door admits that holds a JSON-RPC message with the method `tools/call`,
  and a refusal any request it refuses with 403 (its origin or host, or its peer) or that
  `admits_mcp` refuses (401 or 429), each noted by the door whatever comes after; a
  body over the door's limit, answered 413 before any of these checks, is not noted, and
  no answer of the door changes. The console's row, last in `Console`,
  SHALL be `up` `Up <duration> · <build>`, its duration since the status's start,
  `<build>` `kit <the first 8 characters of PLATE_SOLVER_COMMIT>` when the build sets
  it, else `version <CARGO_PKG_VERSION>` (US4-S1, US4-S2, US4-S3).

**The scope node's readings on the console** (US5):

- **FR-009**: *(Owner approval 4.)* The console SHALL open a health client on the paired
  channel, as it opens the mount and raw clients, and drop it with them. From the first
  read of the status while a link exists, the console SHALL ask the scope node for its
  health every `HEALTH_EVERY` (10 s) while the console's status lives; a reply SHALL
  stand for `HEALTH_FRESH` (30 s) and give rows only while the node is connected. With a
  reply, the scope node's row SHALL read `up` `Up <duration>` of `uptime_s`; with none,
  as FR-007 (US5-S1, US5-S2, US5-S3).
- **FR-010**: The power row, `Power`, SHALL be absent without throttled bits; `look`
  `<Names> now` while a bit 0 to 3 is set; else `look` `<Names> since the computer
  started` while a bit 16 to 19 is set that is not among the bits at boot (all of them
  when there are none); else `up` `<Names> at boot · OK since` while such a bit is set;
  else `up` `OK`. The names SHALL be `low voltage`, `speed capped`, `throttled` and
  `soft temperature limit`, for bits 0 to 3 and 16 to 19, listed as `a`, `a and b` or
  `a, b and c`, capitalised in the words; a look's short word SHALL be the names (US5-S1,
  US5-S4).
- **FR-011**: The power source row, `Power source`, SHALL be absent without the power
  line; `up` `On mains`, then `· cell <p> %` with a charge; else `look` `On battery`,
  then `· <p> %` with a charge (short `on battery`), `<p>` the whole percent, rounded down
  and held to 0 to 100. The temperature row, `Temperature`, SHALL be `up` `<t> °C`, the
  whole degrees rounded down (US5-S1, US5-S5).
- **FR-012**: The clock row, `Clock`, SHALL be present with the node's flag: `up`
  `Synced`, else `look` `Not synced` (short `not synced`); FR-018 adds the device's
  clock. The INDI server's row, `INDI server`, SHALL be `down` `Not answering · check that
  indiserver is running` (short `INDI not answering`) when a server did not answer;
  `look` `Up · <d> of <n> devices · check the cameras' cables` (short `camera missing`)
  when fewer named devices answered than were named; else `up` `Up`, `Up · 1 device` or
  `Up · <d> devices` (US5-S1, US5-S5).

**The star database, the imaging camera and the mount** (US6):

- **FR-013**: The star database's row, `Star database`, in the group `Finder camera`,
  SHALL be absent before the session's first field report; `look` `No solve for
  <duration> · check that a database fits the field` (short `no solve`) at 30 s
  unsolved or more, the page's own line; `look` `Not solved yet · waiting for a live
  solve to measure the field` (short `not solved yet`) with no field; `up` `Fits the
  <f>° field` while the field lies within `0.95 * db_min_fov_deg..=1.05 *
  db_max_fov_deg`, 053's sync line of the database in use; else `look` `The <f>° field
  is outside the range of the database in use` (short `field outside range`); `<f>` to
  two decimals (US6-S1, US6-S2).
- **FR-014**: The imaging camera's row, `Imaging camera`, SHALL carry the camera's model
  and be absent when the imaging view is `off`, `no_service` or `no_camera`; `down` `No
  scope node` at `no_link`; at `error`, `down` `Not answering · check that indiserver is
  running` while the node's INDI reading is not reachable, else `down` `Not answering ·
  check its cable, and turn it on before INDI starts`, both short `not answering`; and
  at `ready`, `up` `Ready`, with `· <t> °C, cooler on` or `off` when the camera reports
  a temperature, `<t>` as Rust's `{:.1}` prints it, and `look` with `· at full power
  above its set point` added (short `cooler at full power`) while its cooler is on at
  100 % or more and the temperature is more than 1 °C above the set point (US6-S1,
  US6-S3).
- **FR-015**: The mount's row, `Mount`, alone in the group `Mount`, SHALL be absent
  before a mount is described; `down` `Not answering · check its power and its cable`
  (short `not answering`) when it does not answer; else `Connected`, with `· firmware
  <f>` when the mount reports one, `up` with no reset and `look` with `· reset once since
  the scope node started: sync again` or `· reset <n> times since the scope node
  started: sync again` added (short `reset`) (US6-S1, US6-S3).

**The imaging solver and the storage** (US7):

- **FR-016**: *(Owner approval 5.)* The imaging solver's row, `Imaging solver`, in the
  group `Imaging camera`, SHALL be absent without imaging; `look` `Not set up · start the
  console with --astap` (short `not set up`) with imaging and no solver; for a solver
  without a check, `up` with its name, the first letter capitalised; `down` `<program>
  not found · check --astap` (short `not found`) when its program is not found; `down`
  `<program> found · no <DB> database · check --astap-db` (short `no database`) when its
  database folder holds no file whose name begins with the database's name and `_`,
  ignoring case; else `up` `<program> found · <DB>`, `<DB>` the name in capitals, also
  when no database folder was given (`database_found` none, nothing to look in). The
  check SHALL run on a blocking thread. `ImagingSolver` SHALL gain the provided method
  `check`, answering `None`, and `SolverCheck` (`program`, `program_found`, `database`,
  `database_found`); ASTAP's adapter SHALL answer `ASTAP`, its program found as a file at
  its path or, for a bare name, on `PATH`, and its database found only when a folder was
  given. This extends 032 FR-001, which reads: "The console SHALL define the solver
  port: a trait `ImagingSolver` with `solve(frame, hint)`, answering an imaging solve or
  a `SolveError`, and `measure(frame, region)`, answering a star measure (the median
  half-flux diameter in imaging-frame pixels and a star count). A `SolveError` SHALL be
  one of `NotSolved`, `TooFewStars`, `NoDatabase`, `TimedOut` or `Failed`, with the
  reasons and messages of US1-S4 and US1-S5. No type of the port names a solver, a
  camera model or a mount." `solve` and `measure` are unchanged, and no type of the port
  names a solver (US7-S1).
- **FR-017**: The storage row, `Storage`, in the group `Scope node`, SHALL be absent
  without free bytes and show the free gigabytes of 10⁹ bytes rounded down, to a tenth
  under 100, `<g> GB free`: `up` without an imaging camera whose settings and
  description are known. With one, it SHALL count its frames, a frame being two bytes a
  pixel of the settings' `roi` (the camera's width and height when the region's width
  is 0), each side over the binning: `down` `<g> GB free · no room for a frame` (short
  `full`) when no frame fits; `look` `<g> GB free · <n> frames, under an hour at <e> s`
  (short `little room`) when `<n>` frames at the exposure in force `<e>`, in seconds as
  Rust's `{}` prints it, last under an hour; else `up` `<g> GB free · <n> frames`
  (US7-S2, US7-S3).

**What the viewer hands in, and MCP** (US8):

- **FR-018**: The route's query SHALL take `round_trip_ms`, a whole number of
  milliseconds, and `device_time`, Unix seconds above 0, each optional, and nothing
  else, refusing with 400 and the words of US8-S1. The device's row, `This device`, first
  in the group `Console`, SHALL be present only with `round_trip_ms`: `up` `<n> ms round
  trip` under 500 ms, the page's own read period while a mount is connected
  (`crates/finder/web/src/useSession.ts:64`), else `look` `<s> s round trip · slow` to a
  tenth (short `slow link`). With `device_time` and a clock not synchronised, the clock
  row SHALL add `· within 1 s of this device` under 1 s apart, else `· <duration> behind
  this device` when the device's clock is ahead and `· <duration> ahead of this device`
  when behind; a synchronised clock's row SHALL not change (US8-S1, US8-S2).
- **FR-019**: *(Owner approval 3.)* The MCP tool `get_status` SHALL take no arguments,
  refusing any with the tool error `get_status takes no arguments`, carry `readOnlyHint`
  true, and answer `{"status": <view>}` read as the route reads it without a query, as
  016 FR-004 sets out for every tool (US8-S3).

**The words** (US9):

- **FR-020**: *(Owner approval 6.)* `crates/finder/README.md` SHALL gain, before `## Night
  mode`, the section `## Status` of plan.md § Interfaces, with its one rule and its table
  of each row's look and down; in `## API`, the row for `GET /api/status` before `GET
  /api/imaging`'s; and, before `A planet is a target by its name`, the paragraph `The
  status has one tool:` with its entry for `get_status`. `The imaging camera has sixteen
  tools of its own` SHALL stay (US9-S1).
- **FR-021**: `crates/scope-node/README.md` SHALL gain, at its end, `## The health
  service` of plan.md § Interfaces, naming each program the node runs and its licence,
  and `GLOSSARY.md` SHALL gain **Status** and **Node health**, before `### Solving`
  (US9-S1).
- **FR-022**: The public docs SHALL count the MCP tools one more than they do at the
  story's base: `README.md`, `docs/architecture.md` twice, `docs/guide/quick-start.md`
  (adding `and the status`) and `docs/guide/console.md`, whose group `Session and
  pointing (<n>)` SHALL become `Session, pointing and status (<n + 1>)` with
  `get_status` last. No test SHALL pin a count (US9-S2).

### Key Entities

- **Status**: every part of the rig read at once, each a row with its state, up, look
  or down, and its words, in groups that are the status bar's items, with the counts.
- **Row**: one part of the rig: a key, a name, an optional model, a state, words and,
  when not up, a short word.
- **Group**: one item of the status bar: its rows, the worst row's state and short word.
- **Node health**: what the scope node reads of the computer it runs on: its uptime,
  the firmware's throttled bits now and at boot, the temperature, the free space of its
  data folder, whether its clock is synchronised, its INDI servers and its UPS board.
- **Viewer**: what only the reader's device can measure, handed in with the read: the
  round trip of its previous read and its own clock.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test that asserts it, and the
  `lint` and `test` gates pass.
- **SC-002**: No existing test, golden, fixture, `scripts/ci/` file, `.github/` file,
  `CODEOWNERS` entry, `Cargo.toml`, `Cargo.lock` or `ergane.yaml` is edited. The only
  edits to existing test files are the `mod` lines of
  `crates/finder/tests/console/main.rs` and `crates/finder/tests/mcp/main.rs`, and every
  existing test passes unchanged (plan.md § Shapes that existing tests pin).
- **SC-003**: The field night's `0x50000`, first read 20 s after boot, reads `up` and
  says it came at boot (US1-S1, US5-S1, US5-S4); a node that first read it an hour after
  boot, a later bit or a bit now reads `look` (US1-S2, US5-S1, US5-S4).
- **SC-004**: Every derived line holds at both its sides where a scenario holds one: the
  finder camera at 4.9 s and 5.0 s with no exposure and 9.9 s and 10.0 s at 5 s; the star
  database at 9.4° and 9.6°, 31.4° and 31.6°, and at 29.9 s and 30 s unsolved; storage
  at 717 and 720 frames of 5 s, and 0 frames; this device at 499 ms and 500 ms; the
  imaging camera at -9.0 °C and -8.9 °C
  (US3-S3, US6-S2, US6-S3, US7-S3, US8-S2).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at 21d5354a and re-anchored at cff604b0, after 065 and 068 landed.
- **063 draws the status** on the page from `GET /api/status`, handing in
  `round_trip_ms` and `device_time`; 071 changes no page and no page test.
- **The fakes stand for the rig** in the gates: a fake host for the node's computer,
  captured outputs and scratch programs for its programs, in-test INDI servers, and the
  simulator's node, cameras and mount. Each reading is checked once on the rig against
  the computer's own command, outside the factory (plan.md § Outside the factory).
- **Out of scope:**
  - any page change, which is 063's;
  - fixing what the readings find: the power supply, the cooling, the storage, the
    clock or the cabling; and the power-loss service, which acts on the UPS board;
  - counting MCP clients, which a stateless endpoint cannot;
  - the console's own imaging folder's free space (owner decision 8 (b));
  - the node's mount warnings, such as a motor firmware below 3.39
    (`crates/scope-node/src/mount/skywatcher/protocol.rs:465`): a fixed fact of the motor board, logged at each start; the
    mount's row shows the firmware;
  - an equatorial mount's needs.
- **The factory's gates and CI:** the gates are `lint` and `test`, copied in plan.md
  § Verification. CI's other jobs run only in the merge queue, so no scenario's Then
  clause rests on them.

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002]
US2:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-003, FR-004]
US3:
  depends_on: []
  implements: [FR-005, FR-006, FR-007]
US4:
  depends_on: []
  depends_on_merged: [US3]
  implements: [FR-008]
US5:
  depends_on: []
  depends_on_merged: [US1, US4]
  implements: [FR-009, FR-010, FR-011, FR-012]
US6:
  depends_on: []
  depends_on_merged: [US5]
  implements: [FR-013, FR-014, FR-015]
US7:
  depends_on: []
  depends_on_merged: [US6]
  implements: [FR-016, FR-017]
US8:
  depends_on: []
  depends_on_merged: [US7]
  implements: [FR-018, FR-019]
US9:
  depends_on: []
  depends_on_merged: [US2, US8]
  implements: [FR-020, FR-021, FR-022]
```

Nine stories, each under 60 % of 65,536 B (39,321 B) at 1.35 times the probe's measure of
it (plan.md § Plan traps 1). US1 and US3 write separate crates and run side by side, and
US2 beside US3 to US5. Each later story merges after the one before
(`depends_on_merged`): US2 reads US1's types; US4 adds to US3's `status`; US5 reads US1's
service and adds to US4's `status`; US6, US7 and US8 each add to the module the one
before left; US9 writes the words of all of them. Plain `depends_on` would order them
without putting the earlier code in the later story's base.
