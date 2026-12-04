import { expect, test as setup } from "@playwright/test";

// Typed pages need a kind (FR-039), which cannot be unset. Keep one imaging
// kind for every shared console. Only a not_done line_up is skipped: 062 FR-031
// warns no skipped step, and an existing skip or completed aim must stand.
// Simulated consoles solve live from startup; about 30 s of steady solves make
// tonight's solving evidence (FR-043). A fresh tab needs it from US13 (FR-042).
// Raise the test timeout so a slow first solve fails at the poll, not at 60 s.
setup("the console has a session kind", async ({ request }) => {
  setup.setTimeout(120_000);
  const read = async () => (await (await request.get("/api/setup")).json()).setup;
  if ((await read()).needs_kind)
    expect((await request.put("/api/setup/kind", { data: { kind: "imaging" } })).ok()).toBe(true);
  const lineUp = (await read()).steps.find((s: { id: string }) => s.id === "line_up");
  if (lineUp?.state === "not_done")
    expect((await request.post("/api/setup/steps/line_up", { data: { action: "skip" } })).ok()).toBe(true);
  const solving = async () => (await read()).solving_at;
  const set = await read();
  expect(set.kind).toBe("imaging");
  expect(["skipped", "done"]).toContain(set.steps.find((s: { id: string }) => s.id === "line_up")?.state);
  if (set.simulated) await expect.poll(solving, { timeout: 60_000 }).toEqual(expect.any(Number));
});
