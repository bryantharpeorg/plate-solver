// The checks for the real telescope, tried on something else first: REHEARSE=day on the bench, which is as the real one is
// by day with its covers on, and REHEARSE=night on a simulated telescope that sees the stars. They don't know the difference.
import { Bench } from "./bench";
import { Simulated } from "./console";

export default async function rehearse() {
  const it = process.env["REHEARSE"] === "day" ? await Bench.start("day") : await Simulated.start("night");
  Object.assign(process.env, { TELESCOPE_URL: it.url, MAY_MOVE: "yes", MAY_REST: "yes" });
  if (it instanceof Simulated) await prepared(it.url);
  return () => it.off();
}

/** As somebody has made the telescope ready before the checks: it sees the sky, and its camera is focused. */
async function prepared(url: string) {
  const { request } = await import("@playwright/test");
  const { evening, proven } = await import("../e2e/telescope");
  const context = await request.newContext({ baseURL: url });
  await evening(context, "imaging");
  await proven(context);
  await context.dispose();
}
