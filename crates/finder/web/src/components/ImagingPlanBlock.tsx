// One block for the console's imaging plan (079): a closed row until a plan starts, then its region.
import { useLayoutEffect, useState } from "react";
import { planActive, putImagingPlan, type PlanRequestItem, type PlanView } from "../api";
import { keepsWords, requestItem, shareWords } from "../planWords";
import { ImageRow } from "./ImageRows";
import { NumberField } from "./ImagingRunBlock";
import { PlanNight } from "./PlanNight";
import { PlanProgress } from "./PlanProgress";

function rowState(plan: PlanView | null): string {
  const count = plan?.items.length ?? 0;
  if (count === 0) return "no targets";
  return `${count === 1 ? "1 target" : `${count} targets`} · ready`;
}

type Share = "time" | "until_set" | "subs";
const SHARES: [Share, string][] = [
  ["time", "Time"],
  ["until_set", "Until it sets"],
  ["subs", "Subs"],
];

/** The request item the form describes, or the words for what is wrong with it. */
function newItem(
  typed: string,
  share: Share,
  minutes: string,
  subs: string,
  keepSubs: boolean,
): PlanRequestItem | string {
  const target = typed.trim();
  if (target === "")
    return "Give a target: a catalog id such as M42, a planet's name, or a sky position such as 05h33m -05d03m.";
  if (share === "until_set") return { target, until_set: true, keep_subs: keepSubs };
  if (share === "subs") {
    const count = subs.trim() === "" ? NaN : Number(subs);
    if (!Number.isInteger(count) || count < 1 || count > 100000) return "Subs must be a whole number from 1 to 100000.";
    return { target, subs: count, keep_subs: keepSubs };
  }
  const length = minutes.trim() === "" ? NaN : Number(minutes);
  if (!(length >= 5 && length <= 720)) return "Minutes must be from 5 to 720.";
  return { target, duration_s: Math.round(length * 60), keep_subs: keepSubs };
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
      setRefusal(error instanceof Error ? error.message : "The imaging plan could not be changed.");
      return false;
    } finally {
      setPending(false);
    }
  };
  const remove = async (index: number) => {
    if (plan) await write(plan.items.filter((_, place) => place !== index).map(requestItem));
  };
  const add = async () => {
    const item = newItem(typed, share, minutes, subs, keepSubs);
    if (typeof item === "string") return setRefusal(item);
    if (await write([...(plan?.items.map(requestItem) ?? []), item])) setTyped("");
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
            {plan.items.map((item, index) => (
              <tr key={index} className="border-t border-ink">
                <td className="py-1 pr-3 break-words">{item.name}</td>
                <td className="py-1 pr-3">{shareWords(item)}</td>
                <td className="py-1 pr-3">{keepsWords(item)}</td>
                <td className="py-1 text-right">
                  <button
                    type="button"
                    className="button"
                    aria-label={`Remove ${item.name}`}
                    disabled={pending}
                    onClick={() => void remove(index)}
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
          <div role="group" aria-label="Share" className="flex flex-wrap gap-3">
            {SHARES.map(([value, label]) => (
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
