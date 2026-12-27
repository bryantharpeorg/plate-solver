// The panels of a mosaic that were finished on earlier nights. Once its list is changed the console forgets how far
// that had got, and those panels are then left out of the new one. This phone remembers that they are not missing.
import type { PlanView } from "./api";
import { numbers, type Grid } from "./mosaic";

const KEY = "finder.panels";

const read = (): Record<string, number[]> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, number[]>;
  } catch {
    return {};
  }
};

const named = (around: string, columns: number, rows: number, step: number) => `${around} ${columns}x${rows} ${step}`;

/** What the page's own list says of its mosaics, whenever that changes. */
export function rememberDone(grids: Grid[]) {
  const all = read();
  // Of a grid it has laid the console keeps count itself, so this is for typed steps alone.
  for (const grid of grids.filter((grid) => grid.step)) {
    const name = named(grid.around, grid.columns, grid.rows, grid.step);
    const done = numbers(grid).filter((i) => grid.less[i] === "done");
    if (done.length > 0) all[name] = done;
    else delete all[name];
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // They read as left out then, and nothing else is different.
  }
}

/** The console's list, with what this phone remembers of its mosaics. */
export function recalled(plan: PlanView): PlanView {
  if (!plan.mosaics?.length) return plan;
  const all = read();
  return {
    ...plan,
    mosaics: plan.mosaics.map((m) => {
      const earlier = m.step_arcmin == null ? undefined : all[named(m.name, m.columns, m.rows, m.step_arcmin)];
      // One that asks for any of them again has been begun anew, on another phone.
      const same = earlier?.every((i) => m.request.mosaic?.leave_out?.includes(i));
      return same ? { ...m, earlier } : m;
    }),
  };
}
