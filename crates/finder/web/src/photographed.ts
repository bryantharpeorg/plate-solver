// Whether anything has been photographed since a certain moment. Whoever has done that has settled the focus for the
// night, on whichever phone that was. The console knows of its last photograph, of the ones on tonight's list, and of
// one that its computer went down in the middle of.
import type { Facts } from "./guide";

/** When a photograph began, by the name it is kept under: 2026-01-16T02-48-35Z-NGC-281. */
export function begunAt(name: string): number {
  const [, day, h, min, s] = /(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)/.exec(name) ?? [];
  return Date.parse(`${day}T${h}:${min}:${s}Z`) / 1000;
}

export function photographed({ imaging, plan, alone }: Facts, since: number): boolean {
  const { stack, run, unfinished_run: cut } = imaging ?? {};
  if (stack != null && stack.stacked > 0 && stack.started_at > since) return true;
  if (run != null && run.subs.stacked > 0 && run.started_at > since) return true;
  // Nobody knows what came of one that was cut off, but somebody was content to begin it.
  const listed = [plan, alone].flatMap((list) => list?.items.flatMap((i) => i.saved_runs ?? []) ?? []);
  const names = [...listed, ...(cut != null ? [cut] : [])];
  return names.some((name) => begunAt(name) > since);
}
