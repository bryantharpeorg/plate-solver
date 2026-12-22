import { defineConfig } from "@playwright/test";

// End to end: the real `finder` binary, its database and sample frames, serving the built
// page (dist/), driven in Chromium. Set FINDER_URL to test a server that is already
// running; otherwise a release build is started here (the first run compiles it).
const externalURL = process.env.FINDER_URL;
const consoleURL = "http://127.0.0.1:8097";
const sessionURL = "http://127.0.0.1:8098";
const simulateURL = "http://127.0.0.1:8099";
const setupURL = "http://127.0.0.1:8100";

function server(port: number, name: string, extraArgs = "") {
  return {
    // Create state at server startup, never in the user's normal state directory.
    // mktemp gives each server and each run a separate folder, even after a failure.
    command: [
      "mkdir -p target",
      `state_dir=$(mktemp -d target/finder-e2e-${name}.XXXXXX)`,
      `cargo run --release --locked -p finder -- --listen 127.0.0.1:${port} --state "$state_dir"${extraArgs ? ` ${extraArgs}` : ""}`,
    ].join(" && "),
    cwd: "../../..",
    url: `http://127.0.0.1:${port}/api/health`,
    timeout: 20 * 60_000,
    reuseExistingServer: false,
  };
}

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL: externalURL ?? consoleURL, browserName: "chromium" },
  projects: [
    { name: "kind-default", testMatch: "**/kind.setup.ts", use: { baseURL: externalURL ?? consoleURL } },
    ...(externalURL
      ? []
      : [
          { name: "kind-session", testMatch: "**/kind.setup.ts", use: { baseURL: sessionURL } },
          { name: "kind-simulate", testMatch: "**/kind.setup.ts", use: { baseURL: simulateURL } },
        ]),
    {
      name: "default",
      dependencies: ["kind-default"],
      testIgnore: [
        "**/frame-*.spec.ts",
        "**/session.spec.ts",
        "**/simulate.spec.ts",
        "**/goto.spec.ts",
        "**/tracking.spec.ts",
        "**/mcp.spec.ts",
        "**/imaging.spec.ts",
        "**/imaging-preview.spec.ts",
        "**/imaging-focus-star.spec.ts",
        "**/stack.spec.ts",
        "**/stack-count.spec.ts",
        "**/tools.spec.ts",
        "**/tools-focus.spec.ts",
        "**/nudge.spec.ts",
        "**/solve-centre.spec.ts",
        "**/planets.spec.ts",
        "**/sky-position.spec.ts",
        "**/observe-page.spec.ts",
        "**/image-*.spec.ts",
      ],
    },
    {
      name: "session",
      testMatch: "**/session.spec.ts",
      use: { baseURL: externalURL ?? sessionURL },
      // An explicit URL shares one server: finish the existing suite before edits.
      dependencies: externalURL ? ["default"] : ["kind-session"],
    },
    {
      name: "simulate",
      testMatch: [
        "**/simulate.spec.ts",
        "**/goto.spec.ts",
        "**/tracking.spec.ts",
        "**/mcp.spec.ts",
        "**/imaging.spec.ts",
        "**/imaging-preview.spec.ts",
        "**/imaging-focus-star.spec.ts",
        "**/stack.spec.ts",
        "**/stack-count.spec.ts",
        "**/tools.spec.ts",
        "**/tools-focus.spec.ts",
        "**/nudge.spec.ts",
        "**/solve-centre.spec.ts",
        "**/planets.spec.ts",
        "**/sky-position.spec.ts",
        "**/observe-page.spec.ts",
        "**/image-*.spec.ts",
      ],
      workers: 1,
      use: { baseURL: externalURL ?? simulateURL },
      dependencies: externalURL ? ["session"] : ["kind-simulate"],
    },
    // The frame tests set the visual kind on a console of their own. The other
    // projects need the imaging kind, and a kind is kept (062 FR-007, FR-024),
    // so this project never runs against FINDER_URL. It depends on kind-default
    // for order alone, so it runs beside default, session and simulate, not before them.
    ...(externalURL
      ? []
      : [
          {
            name: "setup",
            testMatch: "**/frame-*.spec.ts",
            workers: 1,
            use: { baseURL: setupURL },
            dependencies: ["kind-default"],
          },
        ]),
  ],
  webServer: externalURL
    ? undefined
    : [
        server(8097, "console"),
        server(8098, "session"),
        server(8099, "simulate", "--simulate --sim-start 2026-01-16T02:00:00Z"),
        server(8100, "setup", "--simulate --sim-start 2026-01-16T02:00:00Z"),
      ],
});
