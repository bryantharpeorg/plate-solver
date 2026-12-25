// Every photograph that lies on the telescope's computer, night by night, the newest first. A tap brings one up close.
import { useEffect, useRef } from "react";
import { useNight } from "../console";
import { lookCloser } from "../parts/Closer";
import { little, nameOf, useRuns, type Finished } from "../parts/runs";
import { clock, count, sameNight, span, theNight } from "../words";
import { Done } from "./Veil";

/** The one that was brought up close last: the list is there again where it was left. */
let left: string | null = null;

export function Photographs() {
  const n = useNight();
  const nights: Finished[][] = [];
  for (const it of useRuns()) {
    const last = nights.at(-1);
    if (last != null && sameNight(last[0]!.began, it.began)) last.push(it);
    else nights.push([it]);
  }
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rows = [...ref.current!.querySelectorAll<HTMLElement>(".row")];
    rows.find((row) => row.dataset["run"] === left)?.scrollIntoView?.({ block: "center" });
    left = null;
  }, []);
  return (
    <>
      <h2>Photographs</h2>
      <div className="list" ref={ref}>
        {nights.length === 0 && <p>None on the telescope's computer.</p>}
        {nights.map((those) => (
          <section key={those[0]!.run}>
            <h3>{theNight(those[0]!.began, n.now)}</h3>
            {those.map((it) => (
              <button
                key={it.run}
                className="row"
                data-run={it.run}
                onClick={() => {
                  left = it.run;
                  lookCloser(it.name, it.run);
                }}
              >
                <span className="thumb">
                  <img src={little(it)} alt="" loading="lazy" />
                </span>
                <b>{nameOf(n, it)}</b>
                <i>{clock(it.began)}</i>
                <span className="when">
                  {count(it.photos, "photo")}, {span(it.light)}
                </span>
              </button>
            ))}
          </section>
        ))}
      </div>
      <Done />
    </>
  );
}
