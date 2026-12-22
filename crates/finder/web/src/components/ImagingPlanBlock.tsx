// One block for the console's imaging plan (079): a closed row until a plan starts, then its region.
import { useLayoutEffect, useState } from "react";
import { planActive, putImagingPlan, type PlanMosaicRequest, type PlanRequestItem, type PlanView } from "../api";
import { coverWords, keepsWords, mosaicName, rowRequest, rows, shareWords } from "../planWords";
import { ImageRow } from "./ImageRows";
import { NumberField } from "./ImagingRunBlock";
import { PanelMap, type PanelShare } from "./PanelMap";
import { PlanNight } from "./PlanNight";
import { PlanProgress } from "./PlanProgress";

function rowState(plan: PlanView | null): string {
  const count = plan ? rows(plan).length : 0;
  if (count === 0) return "no targets";
  return `${count === 1 ? "1 target" : `${count} targets`} · ready`;
}

type Share = "time" | "until_set" | "subs";
const SHARES: [Share, string][] = [
  ["time", "Time"],
  ["until_set", "Until it sets"],
  ["subs", "Subs"],
];
const NEXT: Record<PanelShare, PanelShare> = { full: "half", half: "stars", stars: "out", out: "full" };
// The console's words for a mosaic it cannot space, and what the page says for them (095).
const UNKNOWN_SIZE = "the imaging frame's size is not known yet: solve one imaging frame, or give step_arcmin";
const SOLVE_FIRST = "Take and solve one imaging frame first: the panels are spaced by its size.";

/** The panels of the grid the fields give, each with its share; null for a grid that cannot be drawn. */
function panelShares(columns: string, down: string, marks: Record<number, PanelShare>): PanelShare[] | null {
  const sides = [Number(columns), Number(down)];
  if (!sides.every((side) => Number.isInteger(side) && side >= 1 && side <= 20)) return null;
  const count = sides[0]! * sides[1]!;
  return count < 2 ? null : Array.from({ length: count }, (_, place) => marks[place + 1] ?? "full");
}

/** The form's mosaic, or the words for a grid it cannot draw. */
function mosaicRequest(columns: string, down: string, shares: PanelShare[] | null): PlanMosaicRequest | string {
  if (!shares) return "A mosaic takes columns and rows from 1 to 20, and at least 2 panels.";
  const numbers = (mark: PanelShare) => shares.flatMap((share, place) => (share === mark ? [place + 1] : []));
  const [half, stars, out] = [numbers("half"), numbers("stars"), numbers("out")];
  return {
    columns: Number(columns),
    rows: Number(down),
    ...(half.length > 0 ? { half } : {}),
    ...(stars.length > 0 ? { stars_only: stars } : {}),
    ...(out.length > 0 ? { leave_out: out } : {}),
  };
}

/** The request item the form describes, or the words for what is wrong with it. */
function newItem(
  typed: string,
  share: Share,
  minutes: string,
  subs: string,
  keepSubs: boolean,
  mosaic: PlanMosaicRequest | string | undefined,
): PlanRequestItem | string {
  const target = typed.trim();
  if (target === "")
    return "Give a target: a catalog id such as M42, a planet's name, or a sky position such as 05h33m -05d03m.";
  if (typeof mosaic === "string") return mosaic;
  const head = { target, ...(mosaic ? { mosaic } : {}) };
  if (share === "until_set") return { ...head, until_set: true, keep_subs: keepSubs };
  if (share === "subs") {
    const count = subs.trim() === "" ? NaN : Number(subs);
    if (!Number.isInteger(count) || count < 1 || count > 100000) return "Subs must be a whole number from 1 to 100000.";
    return { ...head, subs: count, keep_subs: keepSubs };
  }
  const length = minutes.trim() === "" ? NaN : Number(minutes);
  if (!(length >= 5 && length <= 720)) return "Minutes must be from 5 to 720.";
  return { ...head, duration_s: Math.round(length * 60), keep_subs: keepSubs };
}

export function ImagingPlanBlock({ plan, show }: { plan: PlanView | null; show: (plan: PlanView | null) => void }) {
  const active = planActive(plan);
  const ended = plan?.state === "ended";
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  // The Add form's fields are the block's own, so a change between the row and the bare region keeps them.
  const [typed, setTyped] = useState("");
  const [share, setShare] = useState<Share>("time");
  const [minutes, setMinutes] = useState("");
  const [subs, setSubs] = useState("");
  const [keepSubs, setKeepSubs] = useState(true);
  const [mosaic, setMosaic] = useState(false);
  const [columns, setColumns] = useState("2");
  const [down, setDown] = useState("2");
  // The panels not given the full share, by number.
  const [marks, setMarks] = useState<Record<number, PanelShare>>({});
  const shares = panelShares(columns, down, marks);
  const listed = plan ? rows(plan) : [];
  // Kept in the block, so a list set again after an ending leaves the region open.
  useLayoutEffect(() => {
    if (active || ended) setOpen(true);
  }, [active, ended]);

  /** Sends the list; true when the console took it. */
  const write = async (items: PlanRequestItem[]) => {
    setRefusal(null);
    setPending(true);
    try {
      show(await putImagingPlan(items));
      return true;
    } catch (error) {
      const words = error instanceof Error ? error.message : "The imaging plan could not be changed.";
      setRefusal(words === UNKNOWN_SIZE ? SOLVE_FIRST : words);
      return false;
    } finally {
      setPending(false);
    }
  };
  const remove = async (place: number) => {
    await write(listed.filter((_, other) => other !== place).map(rowRequest));
  };
  const add = async () => {
    const grid = mosaic ? mosaicRequest(columns, down, shares) : undefined;
    const item = newItem(typed, share, minutes, subs, keepSubs, grid);
    if (typeof item === "string") return setRefusal(item);
    if (await write([...listed.map(rowRequest), item])) setTyped("");
  };
  const chooseMosaic = (chosen: boolean) => {
    setMosaic(chosen);
    // A panel takes a time or a count of subs.
    if (chosen && share === "until_set") setShare("time");
  };
  // A grid of another shape starts with every panel full.
  const reshape = (setSide: (value: string) => void) => (value: string) => {
    setSide(value);
    setMarks({});
  };

  const bare = active || ended;
  const region = (
    <section aria-label="Imaging plan" className="space-y-3">
      {bare && <h2 className="section-title">Imaging plan</h2>}
      {plan && bare && <PlanProgress plan={plan} show={show} />}
      {plan && !active && plan.items.length > 0 && (
        <table aria-label="Targets" className="w-full text-left text-sm">
          <thead>
            <tr className="text-ink-2">
              <th scope="col" className="py-2 pr-3 font-semibold">
                Target
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Share
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Keeps
              </th>
              <td />
            </tr>
          </thead>
          <tbody>
            {listed.map((row, place) => (
              <tr key={place} className="border-t border-ink">
                <td className="py-1 pr-3 break-words">
                  {"mosaic" in row ? (
                    <>
                      <div className="text-balance">{mosaicName(row.mosaic)}</div>
                      <div className="text-ink-2">{coverWords(row.mosaic)}</div>
                    </>
                  ) : (
                    row.item.name
                  )}
                </td>
                <td className="py-1 pr-3">
                  {"mosaic" in row ? `${shareWords(row.mosaic.request)} a panel` : shareWords(row.item)}
                </td>
                <td className="py-1 pr-3">{keepsWords("mosaic" in row ? row.mosaic.request : row.item)}</td>
                <td className="py-1 text-right">
                  <button
                    type="button"
                    className="button"
                    aria-label={`Remove ${"mosaic" in row ? mosaicName(row.mosaic) : row.item.name}`}
                    disabled={pending}
                    onClick={() => void remove(place)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!active && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-ink-2">Target</span>
            <input
              type="text"
              value={typed}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setTyped(event.target.value)}
              className="h-11 w-full min-w-0 border border-ink bg-transparent px-3 text-base outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            />
          </label>
          <div role="group" aria-label="Frames" className="flex flex-wrap gap-3">
            {[false, true].map((grid) => (
              <button
                key={String(grid)}
                type="button"
                aria-pressed={mosaic === grid}
                className={mosaic === grid ? "button button-primary" : "button"}
                onClick={() => chooseMosaic(grid)}
              >
                {grid ? "Mosaic" : "One frame"}
              </button>
            ))}
          </div>
          {mosaic && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <NumberField label="Columns" value={columns} setValue={reshape(setColumns)} />
                <NumberField label="Rows" value={down} setValue={reshape(setDown)} />
              </div>
              {shares && (
                <>
                  <p className="quiet">
                    North is up and east is left. Each panel gets the share below. Press one for half of it, again for a
                    quarter, mainly for its stars, and again to leave it out, which can leave a gap, mostly at a corner.
                  </p>
                  <PanelMap
                    columns={Number(columns)}
                    shares={shares}
                    press={(number) => setMarks((now) => ({ ...now, [number]: NEXT[now[number] ?? "full"] }))}
                  />
                </>
              )}
            </>
          )}
          <div role="group" aria-label="Share" className="flex flex-wrap gap-3">
            {SHARES.filter(([value]) => !mosaic || value !== "until_set").map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={share === value}
                className={share === value ? "button button-primary" : "button"}
                onClick={() => setShare(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {share === "time" && <NumberField label="Minutes" value={minutes} setValue={setMinutes} />}
          {share === "subs" && <NumberField label="Subs" value={subs} setValue={setSubs} />}
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={keepSubs}
              onChange={(event) => setKeepSubs(event.target.checked)}
              className="appearance-none size-5 border border-ink checked:bg-ink"
            />
            Keep every sub
          </label>
          <button type="submit" className="button button-primary" disabled={pending}>
            Add target
          </button>
        </form>
      )}
      {refusal && <p role="alert">{refusal}</p>}
      {plan && (plan.state === "ready" || ended) && <PlanNight plan={plan} show={show} />}
    </section>
  );
  if (bare) return region;
  return (
    <ul aria-label="Imaging plan">
      <ImageRow name="Imaging plan" state={rowState(plan)} open={open} onToggle={() => setOpen(!open)}>
        {region}
      </ImageRow>
    </ul>
  );
}
