## Factory
- Install: `(protoc --version || (apt-get update && apt-get install -y protobuf-compiler)) && (cargo nextest --version || (curl -LsSf -o /tmp/nextest.tar.gz https://github.com/nextest-rs/nextest/releases/download/cargo-nextest-0.9.152/cargo-nextest-0.9.152-x86_64-unknown-linux-gnu.tar.gz && echo "d039b43c3e0958441b6ad0a39c8884d018b3d2e8fb9928f209074b1100b5e17a  /tmp/nextest.tar.gz" | sha256sum --check --strict && tar -xzf /tmp/nextest.tar.gz -C "${CARGO_HOME:-$HOME/.cargo}/bin")) && npm ci --prefix crates/finder/web --no-audit --no-fund`
- Check: `export RUSTFLAGS="-D warnings" RUSTDOCFLAGS="-D warnings" && cargo fmt --all --check && cargo clippy --workspace --all-targets --all-features --locked -- -D warnings && cargo doc --workspace --no-deps --all-features --locked && cargo doc -p finder --no-deps && (cd crates/finder/web && npm run build && npm run typecheck && npm run format:check && npm test) && $([ "$(id -u)" != 0 ] || echo setpriv --bounding-set=-sys_admin --inh-caps=-sys_admin) cargo nextest run --workspace --all-targets --all-features --locked && cargo test --workspace --locked --doc`
- Test checks: lint, test
- Rulebook: docs/rulebook.md
- Specs and graphs live in `specs/`.

## Where to read what
Read this file and the rulebook before any work. Open the others only when the work touches what they describe.

| For | Read |
|---|---|
| What each crate does, how the programs talk, what happens on a GoTo or an imaging run | `docs/architecture.md` |
| The project's words | `GLOSSARY.md` |
| Who the product is for, and what is out of scope | `PRODUCT.md` |
| The console: API routes, settings, file formats, MCP tools, imaging | `crates/finder/README.md` |
| The page: how it is put together, how it looks and how it speaks | `crates/finder/web/src/README.md` |
| The scope node: config, mount link, cameras, accessories | `crates/scope-node/README.md` |
| The solver and its databases | `docs/solver.md` |
| The solver's fixed numerics and coordinate conventions | `openspec/project.md`, sections 4 and 5 |
| What stops the mount, and what is open on the network | `docs/safety-and-security.md` |
| What GitHub enforces, and which files define "correct" | `ENVIRONMENT.md` |
| Showing that the whole system works | `docs/regression.md` |
| Why something was decided | `docs/adr/` |
| Hardware it has run on | `docs/hardware.md` |
| Pages made to be read, such as reports | `docs/DESIGN.md` |
| Everything else | `docs/README.md` |
