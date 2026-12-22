// The imaging plan's words (079): shares as the table shows them and as a request sends them.
import type { PlanItem, PlanMosaic, PlanRequestItem, PlanShare, PlanView } from "./api";

/** Whole minutes, rounded down: `1 h 30 min`, `1 h` or `30 min`. */
export function span(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** What carries a share: an item of the view, or a mosaic's request. */
type Shares = Pick<PlanItem, "duration_s" | "until_set" | "subs">;

// A share key is present when it is neither absent nor null (077's view, D3).
function share(item: Shares): PlanShare {
  if (item.duration_s != null) return { duration_s: item.duration_s };
  if (item.until_set != null) return { until_set: true };
  return { subs: item.subs ?? 0 };
}

export function shareWords(item: Shares): string {
  const own = share(item);
  if ("duration_s" in own) return span(own.duration_s);
  if ("until_set" in own) return "until it sets";
  return `${own.subs} subs`;
}

export function keepsWords(item: { keep_subs: boolean }): string {
  return item.keep_subs ? "every sub" : "stack only";
}

/** The request item for a list set again: `target`, its share key, `keep_subs`, in that order. */
export function requestItem(item: PlanItem): PlanRequestItem {
  return { target: item.target, ...share(item), keep_subs: item.keep_subs };
}

/** One thing the list names: a target, or a mosaic with all its panels (095). */
export type PlanRow = { item: PlanItem } | { mosaic: PlanMosaic };

/** The list's rows, in its order: a mosaic stands where its first panel does. */
export function rows(plan: PlanView): PlanRow[] {
  return plan.items.flatMap<PlanRow>((item, index) => {
    const mosaic = item.panel && plan.mosaics?.[item.panel.mosaic];
    if (!mosaic) return [{ item }];
    return mosaic.panels.find((place) => place !== null) === index ? [{ mosaic }] : [];
  });
}

/** The request item for one row: a mosaic goes back as its own request, never as its panels. */
export function rowRequest(row: PlanRow): PlanRequestItem {
  return "mosaic" in row ? row.mosaic.request : requestItem(row.item);
}

/** `M42 mosaic, 3 × 3` */
export function mosaicName(mosaic: PlanMosaic): string {
  return `${mosaic.name} mosaic, ${mosaic.columns} × ${mosaic.rows}`;
}

/** `8 panels cover 57′ × 57′` */
export function coverWords(mosaic: PlanMosaic): string {
  const kept = mosaic.panels.filter((place) => place !== null).length;
  const [east, north] = mosaic.covers_arcmin;
  return `${kept === 1 ? "1 panel covers" : `${kept} panels cover`} ${east}′ × ${north}′`;
}

/** A time the console gave, as the page draws every time: a `time` element by its ISO string. */
export function At({ t }: { t: number }) {
  const at = new Date(t * 1000);
  return (
    <time dateTime={at.toISOString()}>{at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</time>
  );
}
