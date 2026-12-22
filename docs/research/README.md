# Research notes

These are research notes written before the designs they fed, kept as a record. They describe
sources, hardware and the code as they stood on their dates and are not kept up to date. For the
current state, see [known-good configurations](../hardware.md) and the [guides](../README.md).

- [2026-10-21-pointing-model-and-tracking.md](2026-10-21-pointing-model-and-tracking.md): the
  pointing model, the closed loop and tracking for an alt-az Dobsonian, for GoTo and tracking
  (feat-14, feat-15).
- [2026-10-21-scope-node-runtime.md](2026-10-21-scope-node-runtime.md): where the console, the
  scope node and the browser can run, and what limits each (feat-13, feat-14).
- [2026-10-21-synscan-mount-control.md](2026-10-21-synscan-mount-control.md): driving the
  Sky-Watcher 400P's SynScan GoTo mount from software (feat-14).
- [2026-10-25-mcp-server.md](2026-10-25-mcp-server.md): an MCP server in the console over
  Streamable HTTP, and the official Rust SDK (feat-16).
- [2026-11-15-imaging-camera.md](2026-11-15-imaging-camera.md): an imaging camera on an alt-az
  Dobsonian: INDI, ASTAP, focus, rotation and stacking (specs 030 to 037).
- [2026-12-13-imaging-scheduler.md](2026-12-13-imaging-scheduler.md): an imaging plan that runs
  several imaging targets while the observer is indoors.
- [2026-12-21-mosaics.md](2026-12-21-mosaics.md): mosaics of several panels for targets larger
  than the imaging frame, with field rotation on the alt-az mount.

## Known to be out of date

- `2026-10-25-mcp-server.md` says MCP is offered with no token (line 5). That stopped being true
  with spec 056: a client on another device needs the console token
  ([network exposure](../safety-and-security.md#network-exposure)).
- `2026-12-13-imaging-scheduler.md` says near its top that the imaging plan is not yet
  specified. Specs 077 and 079 have since specified and built it.
