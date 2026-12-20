// Spec 079's browser setup: 070's helpers, US1's fixtures and the plan's answered read.
import type { Page } from "@playwright/test";
import type { PlanView } from "../src/api";

export { answerImaging, enableNight, fits, offRed, setInBrowser } from "./image";
export { PLAN_ONE, PLAN_READY, PLAN_RUNNING, V_PLAN_STACKING } from "../src/test/planViews";

/** Only the plan's read is answered; its writes and every other request reach the console. */
export async function answerPlan(page: Page, plan: PlanView | null) {
  const url = "**/api/imaging/plan";
  await page.unroute(url);
  await page.route(url, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await route.fulfill({ json: plan });
  });
}
