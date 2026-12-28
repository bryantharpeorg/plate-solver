import { defineConfig } from "@playwright/test";

// End to end: the real `finder` binary serving the built page (dist/), driven in Chromium. Release builds are started here
// (the first run compiles them): a console that knows no telescope, and three with a simulated one each, the last of them
// with dew heaters. Set FINDER_URL to test a server that is already running, and name the project it is for: `--project
// page` for one without --simulate, `--project telescope-1` or `--project telescope-2` for one with it, and `--project
// heaters` for one with `--with dew-heaters` as well.
const externalURL = process.env.FINDER_URL;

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

/** Nine in the evening in January, with Orion well up. */
const NIGHT = "--simulate --sim-start 2026-01-16T02:00:00Z";
const telescope = (name: string, port: number, testMatch: string[]) => ({
  name,
  testMatch,
  workers: 1,
  use: { baseURL: externalURL ?? `http://127.0.0.1:${port}` },
});

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  // The slowest machine this runs on has two cores. They do for three projects at once: a telescope takes its time.
  expect: { timeout: 15_000 },
  workers: 3,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    browserName: "chromium",
    actionTimeout: 30_000,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: "en-US",
    timezoneId: "America/New_York",
  },
  projects: [
    // Each telescope is out all night, so its tests run one after the other, and the first of them finds a console that
    // nobody has used before.
    telescope("telescope-1", 8098, ["camera.spec.ts"]),
    telescope("telescope-2", 8099, ["eyepiece.spec.ts", "lists.spec.ts"]),
    // The box has a console of its own: news of it would lie over the pages of the other two. Its port isn't 8096, next to
    // theirs, because that is a common media server's own and may be taken.
    telescope("heaters", 8100, ["heat.spec.ts"]),
    {
      name: "page",
      testMatch: ["console.spec.ts", "recorded.spec.ts", "heaters.spec.ts"],
      use: { baseURL: externalURL ?? "http://127.0.0.1:8097" },
    },
  ],
  webServer: externalURL
    ? undefined
    : [
        server(8100, "heaters", `${NIGHT} --with dew-heaters`),
        server(8097, "console"),
        server(8098, "telescope-1", NIGHT),
        server(8099, "telescope-2", NIGHT),
      ],
});
