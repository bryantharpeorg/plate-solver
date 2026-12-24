// The whole page against recorded answers from the console: a stand-in for the console, and a
// few words for what a person sees and presses.
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import recorded from "./nights.json";

// Each test loads and draws the whole page, some let seconds go by, and a busy machine takes its time over both.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 5000 });

export type Name = keyof typeof recorded;
export type Body = Record<string, unknown>;
export interface Recorded {
  setup: Body;
  status: Body;
  session: Body & { time: number };
  imaging: Body;
}

export const night = (name: Name, edit?: (n: Recorded) => void): Recorded => {
  const n = structuredClone(recorded[name]) as unknown as Recorded;
  // They were recorded with a drawn sky, and stand for nights under a real one.
  n.setup["simulated"] = false;
  const { time } = n.session;
  edit?.(n);
  // Whatever hour a test makes of it, the finder camera has matched its stars a moment before.
  const seen = n.session["pointing"] as { time: number } | null | undefined;
  if (seen != null) seen.time += n.session.time - time;
  return n;
};

/** The console says this of one of the telescope's parts. Without words that part has never been seen. */
export function part(n: Recorded, key: string, state: "up" | "look" | "down", words?: string) {
  const { groups } = n.status as { groups: { rows: Body[] }[] };
  for (const g of groups) g.rows = g.rows.filter((r) => r["key"] !== key);
  if (words != null) groups[0]!.rows.push({ key, name: key, state, words });
  const steps = n.setup["steps"] as Body[];
  if (words == null)
    Object.assign(
      steps.find((s) => s["id"] === "equipment")!,
      { state: "not_done", missing: [key] },
    );
}

/** A console that answers from a recorded night, keeps what it is told, and can say no. */
export function serve(first: Recorded) {
  const at = {
    now: first,
    told: [] as string[],
    refuse: [] as [string, number, string][],
    /** What it answers to an order, or to a question, where that is not the night itself, and in its own time. A response is given as it is. */
    answer: {} as Record<string, () => unknown>,
    /** Out of reach: refused at once, or never answered. */
    down: false as boolean | "silent",
  };
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    if (at.down === "silent")
      return new Promise((_, no) => init?.signal?.addEventListener("abort", () => no(new Error("aborted"))));
    if (at.down) throw new TypeError("Failed to fetch");
    const path = String(input).split("?")[0]!;
    const method = init?.method ?? "GET";
    const body = (what: unknown, status = 200) => new Response(JSON.stringify(what), { status });
    if (method !== "GET") {
      at.told.push(`${method} ${path}${init?.body && init.body !== "{}" ? ` ${String(init.body)}` : ""}`);
      const no = at.refuse.findIndex(([p]) => p === path);
      if (no >= 0) {
        const [, status, error] = at.refuse.splice(no, 1)[0]!;
        return body({ error }, status);
      }
    }
    const own = await at.answer[method === "GET" ? path : `${method} ${path}`]?.();
    if (own != null) return own instanceof Response ? own : body(own);
    if (path === "/api/setup" || path.startsWith("/api/setup/")) return body({ setup: at.now.setup });
    if (path === "/api/status") return body(at.now.status);
    if (path.startsWith("/api/imaging")) return body(at.now.imaging);
    if (path.startsWith("/api/finder-camera/focus")) return body({ focus: null });
    if (path.startsWith("/api/targets")) return body([]);
    return body(at.now.session);
  });
  return at;
}

/** The page that is open, whose Stop outlives the test when nothing ever confirmed it. */
let halt = async () => {};

export async function open(
  first: Recorded,
  { begun = true, answer = {} }: { begun?: boolean; answer?: Record<string, () => unknown> } = {},
) {
  const console_ = serve(first);
  console_.answer = answer;
  if (begun) localStorage.setItem("finder.begun", String(first.session.time));
  vi.resetModules();
  const { Scope } = await import("../Scope");
  ({ halt } = await import("../actions"));
  await act(async () => void render(<Scope />));
  return console_;
}

/** Someone pressed Stop while it was going to M42. */
export const stoppedOnTheWay = () =>
  night("there", (n) => {
    n.session.track = { ...(n.session.track as Body), wanted: false, state: "off", ended_reason: "stopped" };
    n.session.goto = { state: "halted", target_id: "NGC 1976", reason: "the observer stopped it" };
    n.session.mount = { ...(n.session.mount as Body), moving: false };
  });

/** A list that waits is what the page to choose on is about, and its wide button leads there. `of`: what is on it. */
export async function toList(of: string) {
  await waitFor(() => expect(headline()).toBe(`Tonight: ${of}`));
  await tap("Tonight's list");
}

export const headline = () => screen.getByRole("heading", { level: 1 }).textContent;
export const stop = () => screen.queryByRole("button", { name: "Stop the telescope" });
export const button = (name: string | RegExp) => screen.getByRole("button", { name });
export const tap = (name: string | RegExp) => press(button(name));
/** A button that has only just come up takes no press yet, and nobody has read it either. */
export async function press(it: HTMLElement) {
  await waitFor(() => expect(it.dataset["late"]).toBeUndefined());
  // Nor does Stop, for half as long, where something else was pressed just before.
  if (it.matches(".stop, .halt")) await later(Math.max(0, poked + 360 - performance.now()));
  await poke(it);
}
let poked = 0;
/** A press that comes before anyone can have read what it is on. */
export async function poke(it: HTMLElement) {
  poked = performance.now();
  await act(async () => void fireEvent.click(it));
}
/** Behind the dots, and on through these rows. */
export async function more(...rows: (string | RegExp)[]) {
  await tap(/^More(\.|$)/);
  for (const name of rows) await press(within(screen.getByRole("dialog")).getByRole("button", { name }));
}
/** So many seconds later by the console's clock, with what has changed there meanwhile, once the page has been told. */
export async function passes(at: { now: Recorded }, seconds: number, change?: (n: Recorded) => void) {
  const { session } = at.now;
  session.time += seconds;
  const seen = session["pointing"] as { time: number } | null | undefined;
  if (seen != null) seen.time += seconds;
  change?.(at.now);
  const { refresh, getNight } = await import("../console");
  await act(async () => refresh());
  await waitFor(() => expect(getNight().now).toBe(at.now.session.time));
  // The other answers come in at about the same time.
  await later(20);
}
/** Have it stay on its target after its hour. What it begins with goes by the clock of wherever a test runs. */
export async function staying() {
  const away = screen.queryByRole("button", { name: /^puts itself away/ });
  if (away != null) await press(away);
}
/** Let that many milliseconds go by. */
export const later = (ms: number) => act(async () => void (await new Promise((then) => setTimeout(then, ms))));

/** The finder camera's live view, which says nothing here. */
export class Feed extends EventTarget {
  static CLOSED = 2;
  static open = 0;
  readyState = 1;
  constructor() {
    super();
    Feed.open += 1;
  }
  close() {
    if (this.readyState !== Feed.CLOSED) Feed.open -= 1;
    this.readyState = Feed.CLOSED;
  }
}

/** Each test starts with a page nobody has opened yet. */
export function fresh() {
  beforeEach(() => {
    Feed.open = 0;
    vi.stubGlobal("EventSource", Feed);
  });
  afterEach(async () => {
    // Said until it is confirmed, for a minute: by then another test would be told of it.
    vi.stubGlobal("fetch", async () => new Response('{"stopped":true,"acknowledged":true}'));
    await act(halt);
    vi.unstubAllGlobals();
    // What still lay over the page goes with it, and the browser takes its time over the steps back from there.
    cleanup();
    const lid = () => (history.state as { lid?: number } | null)?.lid;
    for (let i = 0; lid() != null && i < 50; i += 1) await new Promise((then) => setTimeout(then, 10));
    history.replaceState(null, "", "/");
  });
}
