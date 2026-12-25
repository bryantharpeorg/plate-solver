// The photographs that lie on the telescope's computer, night by night, the newest first. A tap brings one up close.
// While nobody can ask that computer, those of them that this phone has a copy of.
import { useEffect, useRef, useState } from "react";
import { useNight } from "../console";
import { lookCloser } from "../parts/Closer";
import { little, nameOf, useRuns, type Finished } from "../parts/runs";
import { shotOf, useShots } from "../parts/shots";
import { clock, count, sameNight, span, theNight } from "../words";
import { Done } from "./Veil";

/** The one that was brought up close last: the list is there again where it was left. */
let left: string | null = null;

/** Its picture as the telescope's computer hands it out, small. Where it doesn't, this phone's own copy, if it has one. */
function Small({ it }: { it: Finished }) {
  const [own, setOwn] = useState<string | null>();
  useEffect(() => () => void (own != null && URL.revokeObjectURL(own)), [own]);
  if (own === null) return null;
  const instead = async () => {
    const shot = own == null ? await shotOf(it.run) : null;
    setOwn(shot && URL.createObjectURL(new Blob([shot.jpeg], { type: "image/jpeg" })));
  };
  return <img src={own ?? little(it)} alt="" loading="lazy" onError={() => void instead()} />;
}

export function Photographs() {
  const n = useNight();
  const [all, here] = [useRuns(), useShots()];
  // Nothing goes from under a finger where the link drops while it is looked through.
  const [whole, setWhole] = useState(n.online);
  if (n.online && !whole) setWhole(true);
  const nights: Finished[][] = [];
  for (const it of whole ? all : all.filter(({ run }) => here.has(run))) {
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
        {nights.length === 0 && (
          <p>
            {n.online
              ? "None on the telescope's computer."
              : "Can't reach the telescope, and this phone has no copies yet."}
          </p>
        )}
        {nights.map((those) => (
          <section key={those[0]!.run}>
            <h3>{theNight(those[0]!.began, n.now)}</h3>
            {those.map((it) => (
              <button
                key={it.run}
                className="row"
                data-run={it.run}
                disabled={!n.online && !here.has(it.run)}
                onClick={() => {
                  left = it.run;
                  lookCloser(it.name, it.run);
                }}
              >
                <span className="thumb">
                  <Small it={it} />
                </span>
                <b>{nameOf(n, it)}</b>
                <i>{clock(it.began)}</i>
                <span className="when">
                  {n.online || here.has(it.run)
                    ? `${count(it.photos, "photo")}, ${span(it.light)}`
                    : "Not on this phone"}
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
