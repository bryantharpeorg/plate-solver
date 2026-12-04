// Oracles: 063 US20-S1–S3 and FR-018/019, the rig's V/I and the saved GoTo capture.
// Words, request bodies, order and read counts are exact; no numerical tolerance applies.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, postSetupReset, type ObservingSession } from "../api";
import { I, V, paired, rig, stub } from "../test/frame";
import goto from "../test/fixtures/session-goto-m42.json";

beforeEach(() => {
  vi.spyOn(HTMLDialogElement.prototype, "showModal");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const nothingCleared = "Nothing else is cleared: tonight's syncs, the target, the focus and the aim point stay.";
const conflict = (running: string[]) => ({
  status: 409,
  body: { error: `${running[0]} is running: switch with stop true to stop it`, running },
});
const write = (method: string, body: unknown) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
function requests(api: ReturnType<typeof rig>) {
  return api.fetch.mock.calls.filter(([url]) => String(url).startsWith("/api/setup") || url === "/api/model/reset");
}
async function press(name: string, scope: Pick<typeof screen, "getByRole"> = screen) {
  await act(async () => fireEvent.click(scope.getByRole("button", { name })));
}
function question(kind: "visual" | "imaging", keep: "visual" | "imaging") {
  const dialog = screen.getByRole("dialog", {
    name: `Switch to ${kind === "imaging" ? "an imaging" : "a visual"} session?`,
  });
  expect((dialog as HTMLDialogElement).open).toBe(true);
  expect(dialog.getAttribute("aria-modal")).not.toBe("true");
  expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
  expect(dialog.textContent).toContain(nothingCleared);
  expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: `Keep ${keep}` }));
  const stop = screen.getByRole("button", { name: "Stop" });
  expect(stop.closest("dialog, [inert], [aria-hidden='true']")).toBeNull();
  expect((stop as HTMLButtonElement).disabled).toBe(false);
  return dialog;
}

it("US20-S1: asks before stopping a stack, cancels by Keep and Escape, then switches and reads again", async () => {
  vi.useFakeTimers();
  const api = rig("/start", {
    session: paired,
    setup: V,
    answers: {
      "PUT /api/setup/kind": [conflict(["the stack"]), conflict(["the stack"]), conflict(["the stack"]), { body: I }],
    },
  });
  await act(async () => {});
  const expected: unknown[] = [["/api/setup"]];
  for (const cancel of ["Keep", "Escape", null]) {
    await press("Imaging session");
    expected.push(["/api/setup/kind", write("PUT", { kind: "imaging" })]);
    const dialog = question("imaging", "visual");
    expect(within(dialog).getByText("The stack stops and is saved.")).toBeTruthy();
    expect(requests(api)).toEqual(expected);
    expect(screen.getByRole("button", { name: "Visual session" }).getAttribute("aria-pressed")).toBe("true");
    if (cancel === "Keep") await press("Keep visual", within(dialog));
    else if (cancel === "Escape") fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    else {
      await press("Switch to imaging", within(dialog));
      expected.push(["/api/setup/kind", write("PUT", { kind: "imaging", stop: true })], ["/api/setup"]);
    }
    expect(screen.queryByRole("dialog", { name: "Switch to an imaging session?" })).toBeNull();
    expect(requests(api)).toEqual(expected);
  }
  expect(screen.getByRole("button", { name: "Imaging session" }).getAttribute("aria-pressed")).toBe("true");
});

it("US20-S2: resets by name in the foot's view order and protects the model while a GoTo slews", async () => {
  vi.useFakeTimers();
  const api = rig("/start", { session: paired, setup: V });
  await act(async () => {});
  const foot = within(screen.getByRole("navigation", { name: "Start's foot" }));
  const more = foot.getByRole("button", { name: "More" });
  expect(more.getAttribute("aria-expanded")).toBe("false");
  expect(foot.queryByRole("button", { name: "Start setup again" })).toBeNull();
  await press("More", foot);
  expect(more.getAttribute("aria-expanded")).toBe("true");
  const resets = [
    ["Start setup again", "Re-opens every step. Clears nothing.", "/api/setup/reset", "setup"],
    ["Forget aim point", "Clears the aim point and its aim readings.", "/api/setup/reset", "aim_point"],
    ["Reset night's model", "Clears tonight's syncs, zero points and base tilt.", "/api/model/reset", "night"],
    ["Reset fixed terms", "Clears the mount's fixed terms and backlash.", "/api/model/reset", "fixed"],
  ] as const;
  expect(foot.getAllByRole("button").map((button) => button.textContent)).toEqual([
    "More",
    ...resets.map(([name]) => name),
  ]);
  const expected: unknown[] = [["/api/setup"]];
  for (const [name, clears, path, what] of resets) {
    const button = foot.getByRole("button", { name });
    expect(document.getElementById(button.getAttribute("aria-describedby")!)?.textContent).toBe(clears);
    expect((button as HTMLButtonElement).disabled).toBe(false);
    await press(name, foot);
    expected.push([path, write("POST", { what })], ["/api/setup"]);
    expect(requests(api)).toEqual(expected);
    expect(foot.getByRole("status").textContent).toBe(`Done: ${name}.`);
  }
  await press("More", foot);
  expect(more.getAttribute("aria-expanded")).toBe("false");
  expect(foot.queryByRole("button", { name: "Start setup again" })).toBeNull();
  api.unmount();

  rig("/start", { session: goto[0] as unknown as ObservingSession, setup: V });
  await act(async () => {});
  const movingFoot = within(screen.getByRole("navigation", { name: "Start's foot" }));
  await press("More", movingFoot);
  resets.forEach(([name], index) => {
    expect((movingFoot.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(index >= 2);
  });
});

it("US20-S3: names each running holder and asks in both directions", async () => {
  vi.useFakeTimers();
  const holders = [
    ["the imaging run", "The imaging run stops and its stack is saved."],
    ["the focus aid", "The focus aid stops."],
    ["the finder alignment", "The finder alignment stops."],
    ["the guider", "The guider stops."],
  ] as const;
  const api = rig("/start", {
    session: paired,
    setup: V,
    answers: { "PUT /api/setup/kind": holders.map(([holder]) => conflict([holder])) },
  });
  await act(async () => {});
  for (const [, line] of holders) {
    await press("Imaging session");
    const dialog = question("imaging", "visual");
    expect(within(dialog).getByText(line)).toBeTruthy();
    await press("Keep visual", within(dialog));
    expect(screen.queryByRole("dialog", { name: "Switch to an imaging session?" })).toBeNull();
  }
  expect(requests(api)).toEqual([
    ["/api/setup"],
    ...holders.map(() => ["/api/setup/kind", write("PUT", { kind: "imaging" })]),
  ]);
  api.unmount();

  const reverse = rig("/start", {
    session: paired,
    setup: I,
    answers: { "PUT /api/setup/kind": conflict(["the stack"]) },
  });
  await act(async () => {});
  await press("Visual session");
  const dialog = question("visual", "imaging");
  expect(within(dialog).getByText("The stack stops and is saved.")).toBeTruthy();
  expect(within(dialog).getByRole("button", { name: "Switch to visual" })).toBeTruthy();
  await press("Keep imaging", within(dialog));
  expect(screen.queryByRole("dialog", { name: "Switch to a visual session?" })).toBeNull();
  expect(requests(reverse)).toEqual([["/api/setup"], ["/api/setup/kind", write("PUT", { kind: "visual" })]]);
});

it("FR-018: lists every holder and retains a refused switch without reading", async () => {
  vi.useFakeTimers();
  const api = rig("/start", {
    session: paired,
    setup: V,
    answers: {
      "PUT /api/setup/kind": [
        conflict(["the stack", "the focus aid", "the guider"]),
        { status: 409, body: { error: "The stack could not be saved." } },
      ],
    },
  });
  await act(async () => {});
  await press("Imaging session");
  const dialog = question("imaging", "visual");
  expect(Array.from(dialog.querySelectorAll("p")).map((line) => line.textContent)).toEqual([
    "The stack stops and is saved.",
    "The focus aid stops.",
    "The guider stops.",
    nothingCleared,
  ]);
  await press("Switch to imaging", within(dialog));
  expect(within(dialog).getByRole("alert").textContent).toBe("The stack could not be saved.");
  expect(screen.getByRole("button", { name: "Visual session" }).getAttribute("aria-pressed")).toBe("true");
  expect(requests(api)).toEqual([
    ["/api/setup"],
    ["/api/setup/kind", write("PUT", { kind: "imaging" })],
    ["/api/setup/kind", write("PUT", { kind: "imaging", stop: true })],
  ]);
});

it.each([
  ["Start setup again", "/api/setup/reset", "setup"],
  ["Reset night's model", "/api/model/reset", "night"],
])("FR-019: a refused %s stays in the foot without a success or read", async (name, path, what) => {
  vi.useFakeTimers();
  const api = rig("/start", {
    session: paired,
    setup: V,
    answers: { [`POST ${path}`]: { status: 409, body: { error: "The reset was refused." } } },
  });
  await act(async () => {});
  const foot = within(screen.getByRole("navigation", { name: "Start's foot" }));
  await press("More", foot);
  await press(name, foot);
  expect(foot.getByRole("alert").textContent).toBe("The reset was refused.");
  expect(foot.queryByRole("status")).toBeNull();
  expect(requests(api)).toEqual([["/api/setup"], [path, write("POST", { what })]]);
});

it("FR-001: a setup reset shows its answer before the follow-up read completes", async () => {
  const changed = structuredClone(V);
  changed.setup.counts = { done: 0, of: 5 };
  const api = rig("/start", { session: paired, setup: V, answers: { "POST /api/setup/reset": { body: changed } } });
  await screen.findByRole("region", { name: "Setup checklist" });
  const foot = within(screen.getByRole("navigation", { name: "Start's foot" }));
  await press("More", foot);
  const serve = api.fetch.getMockImplementation()!;
  let finishRead!: (response: Response) => void;
  api.fetch.mockImplementation((input, init) =>
    String(input) === "/api/setup"
      ? new Promise((resolve) => {
          finishRead = resolve;
        })
      : serve(input, init),
  );
  await press("Start setup again", foot);
  expect(finishRead).toBeTypeOf("function");
  expect(screen.getByRole("region", { name: "Setup checklist" }).textContent).toContain("0 of 5 done");
  await act(async () => finishRead(new Response(JSON.stringify(changed))));
  expect(foot.getByRole("status").textContent).toBe("Done: Start setup again.");
});

it("postSetupReset accepts only a 200 setup object and preserves a refusal's error", async () => {
  const api = stub({
    answers: {
      "POST /api/setup/reset": [
        { body: V },
        { body: { status: "ok" } },
        { body: { setup: [] } },
        { status: 409, body: { error: "The reset was refused." } },
      ],
    },
  });
  await expect(postSetupReset("setup")).resolves.toEqual(V.setup);
  await expect(postSetupReset("aim_point")).resolves.toBeNull();
  await expect(postSetupReset("setup")).resolves.toBeNull();
  await expect(postSetupReset("aim_point")).rejects.toEqual(new ApiError("The reset was refused."));
  expect(api.fetch.mock.calls).toEqual(
    ["setup", "aim_point", "setup", "aim_point"].map((what) => ["/api/setup/reset", write("POST", { what })]),
  );
});
