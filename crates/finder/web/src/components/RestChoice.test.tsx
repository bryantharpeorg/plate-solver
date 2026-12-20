// US1-S12's oracles are the spec's literal words, the route and body it names, and the
// refusal's words as 077's console serves them; comparisons are exact.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PLAN_READY } from "../test/planViews";
import { RestChoice } from "./RestChoice";

afterEach(() => {
  vi.unstubAllGlobals();
});

const LINE = "At the plan's end the telescope stays where it points, with Track off: cap the tube before sunrise.";
const CLEARED = { ...PLAN_READY, rest_at_end: false };
const box = () => screen.getByRole<HTMLInputElement>("checkbox", { name: "Rest the telescope when the plan ends" });

/** A fetch whose one answer waits until the test gives it. */
function held() {
  let give!: (response: Response) => void;
  const fetch = vi.fn(
    (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Promise<Response>((resolve) => {
        give = resolve;
      }),
  );
  vi.stubGlobal("fetch", fetch);
  return {
    fetch,
    answer: (body: unknown, status = 200) => act(async () => give(new Response(JSON.stringify(body), { status }))),
  };
}

it("US1-S12: a press sends the other value, shows its answer and says what a cleared choice means", async () => {
  const { fetch, answer } = held();
  const show = vi.fn();
  const onPending = vi.fn();
  const view = render(<RestChoice plan={PLAN_READY} show={show} onPending={onPending} />);
  expect(box().checked).toBe(true);
  expect(screen.queryByText(/cap the tube before sunrise/)).toBeNull();

  fireEvent.click(box());
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, init] = fetch.mock.calls[0]!;
  expect([String(url), init?.method, init?.body]).toEqual([
    "/api/imaging/plan/rest_at_end",
    "PUT",
    '{"rest_at_end":false}',
  ]);
  expect(box().disabled).toBe(true);
  expect(onPending).toHaveBeenLastCalledWith(true);

  await answer(CLEARED);
  expect(show).toHaveBeenCalledWith(CLEARED);
  expect(onPending).toHaveBeenLastCalledWith(false);
  expect(box().disabled).toBe(false);

  view.rerender(<RestChoice plan={CLEARED} show={show} />);
  expect(box().checked).toBe(false);
  expect(screen.getByText(LINE, { exact: true }).tagName).toBe("P");

  view.rerender(<RestChoice plan={CLEARED} show={show} disabled />);
  expect(box().disabled).toBe(true);
});

it("US1-S12: a refusal shows the console's words as an alert and shows no view", async () => {
  const { answer } = held();
  const show = vi.fn();
  const onPending = vi.fn();
  render(<RestChoice plan={PLAN_READY} show={show} onPending={onPending} />);
  fireEvent.click(box());
  await answer({ error: "the imaging plan is ending or has ended" }, 409);
  expect(screen.getByRole("alert").textContent).toBe("the imaging plan is ending or has ended");
  expect(show).not.toHaveBeenCalled();
  expect(onPending).toHaveBeenLastCalledWith(false);
  expect(box().disabled).toBe(false);
});
