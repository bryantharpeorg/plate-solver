// Every check leaves its numbers behind, those that pass as well: what was measured, and what is still good enough.
import { expect, test as base, type TestInfo } from "@playwright/test";
import { Simulated, TELESCOPE } from "./console";

export { expect, TELESCOPE };
export const MEASURED = "measured";

export interface Limit {
  atMost?: number;
  atLeast?: number;
  unit: string;
}
export interface Measured extends Limit {
  what: string;
  /** Null: no number, such as the time till something that never came. */
  value: number | null;
  good: boolean;
}

/** Note a number, and whether it is good enough. If it isn't, the check fails, but goes on: what follows counts too. */
export function measure(info: TestInfo, what: string, value: number, limit: Limit) {
  const { atMost = Infinity, atLeast = -Infinity, unit } = limit;
  const good = value <= atMost && value >= atLeast;
  const it: Measured = { what, value, good, ...limit };
  info.annotations.push({ type: MEASURED, description: JSON.stringify(it) });
  const wanted = [atLeast > -Infinity && `at least ${atLeast}`, atMost < Infinity && `at most ${atMost}`];
  const words = `${what}: ${value} ${unit}, wanted ${wanted.filter(Boolean).join(" and ")}`;
  expect.soft(good, words).toBe(true);
}

/** Checks on a console: the telescope's own, or one with a simulated telescope for each file. */
export const test = base.extend<object, { simulated: Simulated | null }>({
  simulated: [
    async ({}, use, { workerIndex }) => {
      const it = TELESCOPE == null ? await Simulated.start(`console-${workerIndex}`) : null;
      await use(it);
      await it?.off();
    },
    { scope: "worker", timeout: 90_000 },
  ],
  baseURL: async ({ simulated }, use) => use(simulated?.url ?? TELESCOPE!),
});
