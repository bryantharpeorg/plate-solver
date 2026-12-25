// What the plan promises to somebody who lets these checks near their telescope: that nothing is asked of it without a
// word, that it isn't disturbed at what it does, that Stop is the end of it, and that it is left as it was found. The checks
// are run here as they are run on the real one, on a simulated telescope that they take for it.
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { createServer, request as ask, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join, resolve } from "node:path";
import type { APIRequestContext } from "@playwright/test";
import { proven } from "../e2e/telescope";
import { order } from "./chat";
import { folderFor, Simulated } from "./console";
import { expect, TELESCOPE, test as base } from "./measure";
import { apart, axes, camera, evening, plan, session, tell } from "./night";

const WEB = resolve(import.meta.dirname, "..");
const sleep = (s: number) => new Promise((soon) => setTimeout(soon, s * 1000));

/** A run of the checks on the telescope at `url`, by somebody at a keyboard. */
class Checks {
  said = "";
  readonly results = folderFor("manners");
  private readonly child;
  readonly ended: Promise<number | null>;
  constructor(
    readonly url: string,
    what: string[],
    allows: Record<string, string> = { MAY_MOVE: "yes" },
  ) {
    const own = Object.entries(process.env).filter(
      ([name]) => !/^(TEST_|MAY_|LEFT_OVER|REHEARSE|FORCE_COLOR)/.test(name),
    );
    this.child = spawn(
      join(WEB, "node_modules/.bin/playwright"),
      ["test", "-c", "regression/playwright.config.ts", "--output", join(this.results, "saw"), ...what],
      {
        cwd: WEB,
        env: { ...Object.fromEntries(own), ...allows, TELESCOPE_URL: url, REGRESSION_RESULTS: this.results },
        stdio: ["ignore", "pipe", "pipe"],
        // With a group of its own, Ctrl-C can be sent to all of it, as a terminal does.
        detached: true,
      },
    );
    for (const from of [this.child.stdout, this.child.stderr])
      from.on("data", (some: Buffer) => (this.said += `${some}`));
    this.ended = new Promise((soon) => this.child.once("close", (code) => soon(code)));
  }
  kill(how: "SIGINT" | "SIGKILL") {
    process.kill(-this.child.pid!, how);
  }
}
/** Where the checks note how they have found the telescope. */
const noted = (url: string) => join(WEB, `regression-results/as-it-was-${url.replace(/\W+/g, "-")}.json`);

const test = base.extend<{ it: Simulated }>({
  it: async ({ playwright }, use, info) => {
    const it = await Simulated.start("manners");
    const request = await playwright.request.newContext({ baseURL: it.url });
    await evening(request);
    await proven(request);
    await request.dispose();
    await use(it);
    await it.off();
    rmSync(noted(it.url), { force: true });
    if (info.status === info.expectedStatus) rmSync(it.folder, { recursive: true });
  },
  baseURL: async ({ it }, use) => use(it.url),
});
test.skip(TELESCOPE != null, "it is about the checks, not about the telescope");
test.describe.configure({ timeout: 600_000 });

/** Till it is on its way to somewhere. */
const under = (request: APIRequestContext) =>
  expect.poll(async () => (await session(request)).goto?.state, { timeout: 60_000 }).toBe("slewing");
/** It stands where it stands, for a while. */
async function still(request: APIRequestContext) {
  const from = await axes(request);
  await sleep(10);
  expect(await axes(request)).toEqual(from);
}

test("without a word they only look: what they send asks for nothing", async ({ it }) => {
  const sent: string[] = [];
  const door: Server = createServer((asked, answer) => {
    const parts: Buffer[] = [];
    asked.on("data", (some: Buffer) => parts.push(some));
    asked.on("end", () => {
      const body = Buffer.concat(parts);
      const tool = asked.url === "/mcp" && body.length > 0 ? (JSON.parse(`${body}`) as { method: string; params?: { name?: string } }) : null; // prettier-ignore
      if (asked.method !== "GET") sent.push(tool != null ? `${tool.method} ${tool.params?.name ?? ""}`.trim() : `${asked.method} ${asked.url}`); // prettier-ignore
      const headers = { ...asked.headers, host: new URL(it.url).host };
      ask(it.url + asked.url, { method: asked.method, headers }, (from) => {
        answer.writeHead(from.statusCode!, from.headers);
        from.pipe(answer);
      })
        .on("error", () => answer.destroy())
        .end(body);
    });
  });
  await new Promise<void>((soon) => door.listen(0, "127.0.0.1", soon));
  try {
    // It has the clock of another night.
    const here = `http://127.0.0.1:${(door.address() as AddressInfo).port}`;
    const checks = new Checks(here, ["--grep-invert", "its clock is right"], {});
    expect(await checks.ended, checks.said).toBe(0);
    expect(checks.said).toContain("the chat finds all its tools");
    const kinds = [...new Set(sent)];
    // Each of the chat's tools that says of itself that it only reads.
    const reading = /^(initialize|notifications\/initialized|tools\/list|tools\/call ((get|list|describe|sim_get)_\w+|setup_status|setup_next_step))$/; // prettier-ignore
    expect(kinds.filter((what) => !reading.test(what))).toEqual([]);
    expect(kinds.length).toBeGreaterThan(5);
  } finally {
    door.closeAllConnections();
    door.close();
  }
});

test("a telescope that is photographing is left alone", async ({ request, it }) => {
  await tell(request, "put", "/api/session", { target: "M42" });
  await order(request, "start_imaging_run", { subs: 400, keep_subs: false, anyway: true });
  const subs = async () => (await camera(request)).run?.subs.stacked ?? 0;
  await expect.poll(subs, { timeout: 120_000 }).toBeGreaterThan(0);
  const before = await subs();
  const checks = new Checks(it.url, ["motion", "stars"]);
  expect(await checks.ended).not.toBe(0);
  expect(checks.said).toContain("These checks need the telescope to themselves, and it is photographing.");
  expect(existsSync(noted(it.url))).toBe(false);
  expect((await camera(request)).run).toMatchObject({ state: "stacking" });
  await expect.poll(subs, { timeout: 30_000 }).toBeGreaterThan(before);
});

test("Stop by anybody is the end of the checks: nothing moves after it", async ({ request, it }) => {
  const checks = new Checks(it.url, ["motion", "-g", "one target and to another|holds a target|an arrow"]);
  await under(request);
  await tell(request, "post", "/api/stop");
  expect(await checks.ended).not.toBe(0);
  expect(checks.said).toMatch(/2 did not run/);
  await still(request);
  expect(existsSync(noted(it.url))).toBe(false);
});

test("Ctrl-C stops the telescope, and sets it back", async ({ request, it }) => {
  await tell(request, "put", "/api/session", { target: "M45" });
  const checks = new Checks(it.url, ["motion", "-g", "one target and to another"]);
  await under(request);
  checks.kill("SIGINT");
  expect(await checks.ended).not.toBe(0);
  await still(request);
  expect((await session(request)).target?.messier).toBe("M45");
  expect(existsSync(noted(it.url))).toBe(false);
});

test("what checks that were killed leave behind isn't undone without a word", async ({ request, it }) => {
  await tell(request, "put", "/api/session", { target: "M45" });
  const checks = new Checks(it.url, ["motion", "-g", "one target and to another"]);
  await under(request);
  checks.kill("SIGKILL");
  await checks.ended;
  await expect.poll(async () => (await session(request)).goto?.state, { timeout: 90_000 }).toBe("done");
  await tell(request, "put", "/api/session", { target: "M81" });

  const next = new Checks(it.url, ["motion", "-g", "below the horizon"]);
  expect(await next.ended).not.toBe(0);
  expect(next.said).toContain("The last checks were cut short.");
  expect((await session(request)).target?.messier).toBe("M81");

  const last = new Checks(it.url, ["motion", "-g", "below the horizon"], { MAY_MOVE: "yes", LEFT_OVER: "restore" });
  expect(await last.ended, last.said).toBe(0);
  expect((await session(request)).target?.messier).toBe("M45");
  expect(existsSync(noted(it.url))).toBe(false);
});

test("the list, the camera and the target are as before, and it isn't put away unasked", async ({ request, it }) => {
  await tell(request, "put", "/api/session", { target: "M45" });
  await tell(request, "put", "/api/imaging/settings", {
    exposure_ms: 7000,
    gain: 120,
    cooler_on: true,
    set_temp_c: -8,
  });
  await order(request, "set_imaging_plan", {
    items: [
      { target: "M31", duration_s: 7200, keep_subs: true, mosaic: { columns: 2, rows: 1 } },
      { target: "M42", subs: 30, keep_subs: false },
    ],
  });
  await tell(request, "put", "/api/imaging/plan/rest_at_end", { rest_at_end: true });
  const found = async () => {
    const [list, { settings }, { target }] = [(await plan(request))!, await camera(request), await session(request)];
    const items = list.items.map((it) => [it.target, it.subs ?? it.duration_s, it.keep_subs, it.panel]);
    return {
      items,
      mosaics: list.mosaics?.map((it) => it.request),
      rest: list.rest_at_end,
      settings,
      target: target?.id,
    };
  };
  const before = await found();
  const checks = new Checks(it.url, ["stars", "-g", "a list of two"]);
  expect(await checks.ended, checks.said).toBe(0);
  expect(await found()).toEqual(before);
  const { mount } = await session(request);
  const { rest } = (await plan(request))!;
  expect(apart({ ra: mount!.counted!.az_deg, dec: mount!.counted!.alt_deg }, { ra: rest.az_deg, dec: rest.alt_deg }) / 3600, "from where a list puts it, in degrees").toBeGreaterThan(5); // prettier-ignore
});
