// Oracles: 063 US2-S1–S4 and FR-009/010/013. The link table, accessible
// descriptions, headings and history calls are exact (no tolerance).
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I, N, V, paired, rig, unpaired } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const banner = () => within(screen.getAllByRole("banner")[0]!);
const pages = () => within(banner().getByRole("navigation", { name: "Pages" }));
const current = () =>
  pages()
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent?.replace(/\s+/g, " ").trim());

it.each([
  {
    setup: V,
    links: [
      ["Start", "/start"],
      ["Observe", "/"],
    ],
    badge: "2/5",
    description: "Visual session · 2 of 5 done",
  },
  {
    setup: I,
    links: [
      ["Start", "/start"],
      ["Observe", "/"],
      ["Image", "/imaging"],
    ],
    badge: "2/6",
    description: "Imaging session · 2 of 6 done",
  },
])("US2-S1: the $description bar has the session's pages in order", async ({ setup, links, badge, description }) => {
  const api = rig("/start", { session: paired, setup });
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(pages().getAllByRole("link")).toEqual(links.map(([name]) => pages().getByRole("link", { name: name! })));
  expect(pages().getAllByRole("link")).toHaveLength(links.length);
  for (const [name, href] of links) expect(pages().getByRole("link", { name: name! }).getAttribute("href")).toBe(href);
  const start = pages().getByRole("link", { name: "Start" });
  expect(start.getAttribute("aria-current")).toBe("page");
  const count = within(start).getByText(badge);
  expect(count.getAttribute("aria-hidden")).toBe("true");
  expect(pages().getByRole("link", { name: "Start", description })).toBe(start);
  expect(
    pages()
      .getAllByRole("link")
      .filter((link) => link.hasAttribute("aria-current")),
  ).toEqual([start]);
  expect(banner().getByRole("link", { name: "Finder home" }).getAttribute("href")).toBe("/start");
  expect(banner().queryByRole("link", { name: "Imaging" })).toBeNull();
});

it("US2-S2: without a kind, Start alone is current with no badge or description", async () => {
  const api = rig("/", { session: unpaired, setup: N });
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(window.location.pathname).toBe("/start");
  const start = pages().getByRole("link", { name: "Start" });
  expect(pages().getAllByRole("link")).toEqual([start]);
  expect(start.getAttribute("href")).toBe("/start");
  expect(start.getAttribute("aria-current")).toBe("page");
  expect(start.textContent).toBe("Start");
  expect(start.hasAttribute("aria-describedby")).toBe(false);
  expect(pages().getByRole("link", { name: "Start", description: "" })).toBe(start);
  expect(start.querySelector('[aria-hidden="true"]')).toBeNull();
});

it("US2-S3: Image, Start, home and Observe each push their page and mark only its link", async () => {
  const api = rig("/start", { session: paired, setup: I });
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  const push = vi.spyOn(window.history, "pushState");
  const replace = vi.spyOn(window.history, "replaceState");
  for (const [name, path, heading] of [
    ["Image", "/imaging", "Imaging"],
    ["Start", "/start", "Start"],
    ["Finder home", "/start", "Start"],
    ["Observe", "/", "Observe"],
  ]) {
    push.mockClear();
    const link = name === "Finder home" ? banner().getByRole("link", { name }) : pages().getByRole("link", { name });
    await act(async () => fireEvent.click(link));
    expect(push.mock.calls).toEqual([[null, "", path]]);
    expect(window.location.pathname).toBe(path);
    if (path === "/")
      expect(
        within(screen.getByRole("main")).getByText("Waiting for the finder camera's first live solve.", {
          exact: true,
        }),
      ).toBeTruthy();
    else expect(screen.getByRole("heading", { name: heading, level: 1 })).toBeTruthy();
    const active = pages()
      .getAllByRole("link")
      .filter((item) => item.getAttribute("aria-current") === "page");
    expect(active).toEqual([
      pages().getByRole("link", {
        name: path === "/start" ? "Start" : path === "/imaging" ? "Image" : "Observe",
      }),
    ]);
  }
  expect(replace).not.toHaveBeenCalled();
});

it.each([
  ["/tools", "Tools"],
  ["/imaging", "Imaging"],
])("US2-S4: visual sessions open %s without a current page link", async (path, heading) => {
  const api = rig(path!, { session: paired, setup: V });
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(window.location.pathname).toBe(path);
  expect(screen.getByRole("heading", { name: heading!, level: 1 })).toBeTruthy();
  expect(pages().getAllByRole("link")).toHaveLength(2);
  expect(current()).toEqual([]);
  for (const link of pages().getAllByRole("link")) expect(link.hasAttribute("aria-current")).toBe(false);
  expect(pages().queryByRole("link", { name: "Image" })).toBeNull();
});
