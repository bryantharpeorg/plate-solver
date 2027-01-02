# First-generation specifications

This folder holds the project's first-generation specifications, written from June to October
2026. It is kept as a record and is not kept up to date.

- [`specs/`](../specs/) replaced it on 2026-10-28. The code and the guides under
  [`docs/`](../docs/README.md) are what is current.
- `changes/feat-12` to `feat-16` were converted to `specs/012` to `specs/016` and built. Their
  unchecked task lists are not open work.
- [`specs/finder-console/spec.md`](specs/finder-console/spec.md) describes the console as it was
  before those features.
- One statement here is now wrong. [`changes/feat-16-mcp/design.md`](changes/feat-16-mcp/design.md)
  says MCP clients need no token. Since spec 056, a client on another device needs the console
  token ([network exposure](../docs/safety-and-security.md#network-exposure)).
- Still in force: [`project.md`](project.md) section 4 (the solver's coordinates), section 5
  (the fixed numerics) and the oracle rule in its section 7.
  [`docs/rulebook.md`](../docs/rulebook.md) cites all three.
