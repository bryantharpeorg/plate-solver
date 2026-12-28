// The dew heaters: how they are, what to do about that with one's hands, how much each of them heats, and what it warms.
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { forgetHeaters, heatersTonight, nameSockets, noteSeen, setHeat, tryHeaters } from "../actions";
import type { Heat } from "../api";
import { known, useNight } from "../console";
import {
  answers,
  asks,
  canForget,
  canLeave,
  dewAsks,
  dewBox,
  dewHeaters,
  dewPick,
  dewSeen,
  levels,
  renamed,
  retried,
  unnamed,
  warmed,
} from "../dew";
import { silent } from "../gear";
import { Pick } from "../parts/Pick";
import { Part, Row } from "./Part";

/** Of another box that comes in its place nothing has been pressed yet. */
export const Dew = () => <Panel key={dewBox(useNight())?.id} />;

function Panel() {
  const n = useNight();
  const box = known(n) && !silent(n) ? dewBox(n) : null;
  // Whoever has the panel of a new box open while it can be read has seen it, and it is news no more.
  const seen = known(n) ? dewSeen(n) : null;
  useEffect(() => {
    if (seen != null) void noteSeen(seen);
  }, [seen]);
  // Once the question is on show it stays: what one press has filled in for the other can be seen, and changed.
  const [asked, setAsked] = useState(false);
  const asking = asked || (box != null && asks(box));
  useEffect(() => setAsked(asking), [asked, asking]);
  /** What somebody has asked to see in place of what is there by itself. */
  const [opened, setOpened] = useState<"sockets" | "levels" | null>(null);
  const auto = box?.dew?.auto;
  // The box is on automatic again, here or elsewhere, so nobody is setting a level any more.
  useLayoutEffect(() => {
    if (auto) setOpened((what) => (what === "levels" ? null : what));
  }, [auto]);
  const pressed = useRef(new Set<string>());
  /** One order at a time, and the heat it is to set, if it is about that. The rest of the page doesn't wait for it. */
  const [order, setOrder] = useState<{ heat?: Heat } | null>(null);
  const give = async (answer: Promise<void>, heat?: Heat) => {
    setOrder(heat != null ? { heat } : {});
    await answer;
    setOrder(null);
  };

  if (box == null) return <Part part="dew" />;
  const { id, dew } = box;
  const waits = order != null;
  // What was pressed is what is shown until it is answered. Then it is what the box says.
  const heat = order?.heat;
  const picks = heat != null || auto === false || opened === "levels";
  const byHand = heat != null ? "percent" in heat : picks;
  const sockets = dew != null && heat == null && (opened === "sockets" || (opened == null && asking));
  const heaters = dew != null && !sockets ? dewHeaters(n) : [];
  const again = retried(box);
  const say = (socket: string, name: string) => {
    const names = renamed(box, socket, name, pressed.current);
    pressed.current.add(socket);
    if (Object.keys(names).length > 0) void give(nameSockets(id, names));
  };
  const set = (heat: Heat) => void give(setHeat(id, heat), heat);
  const automatic = () => {
    // The panel is then as if it was opened only now. A question that the box has asked by itself stays.
    if (opened === "sockets") setAsked(false);
    if (opened === "sockets" || auto) setOpened(null);
    if (!auto) set({ auto: true });
  };
  let now: string | null = null;
  if (heat != null) now = "One moment.";
  else if (sockets && asking && unnamed(box).length > 0) now = dewAsks(n);
  else if (auto && picks && heaters.length > 0) now = dewPick(box);
  return (
    <Part part="dew" now={now}>
      {dew != null && (
        <div>
          Heat
          <Pick
            label="Heat"
            of={[
              ["auto", "Automatic"],
              ["hand", "By hand"],
            ]}
            now={byHand ? "hand" : "auto"}
            off={waits}
            onPick={(to) => (to === "auto" ? automatic() : setOpened("levels"))}
          />
        </div>
      )}
      {sockets &&
        dew.heaters.map((h) => (
          <div key={h.socket} className="warms">
            Socket {h.socket}
            <Pick
              label={`Socket ${h.socket}`}
              of={answers(h)}
              // Without a name, or with one from the chat, none of them is picked.
              now={h.name ?? "not named yet"}
              off={waits}
              onPick={(name) => say(h.socket, name)}
            />
          </div>
        ))}
      {heaters.map(({ socket, name, percent, words }) => {
        const level = heat != null && "percent" in heat ? (heat.percent[socket] ?? percent) : percent;
        return (
          <Fragment key={socket}>
            {/* How it is now. With the levels to pick from in its place that is only read out. */}
            <div className={picks ? "sr" : undefined}>
              {name} <b>{words}</b>
            </div>
            {picks && (
              <div>
                {name}
                <Pick
                  label={name}
                  of={levels(level)}
                  now={`${level}`}
                  off={waits}
                  // One that stands by hand already is set. The box's own is not.
                  onPick={(to) => (auto || to !== `${level}`) && set({ percent: { [socket]: Number(to) } })}
                />
              </div>
            )}
          </Fragment>
        );
      })}
      {dew != null && !sockets && (
        <Row beside name="What they warm" small={warmed(box)} off={waits} onTap={() => setOpened("sockets")} />
      )}
      {again != null && <Row name="Try again" small={again} off={waits} onTap={() => void give(tryHeaters(id))} />}
      {canLeave(box) && !sockets && (
        <Row
          beside={dew != null}
          name="Not tonight"
          small="Nothing is said about them until tomorrow"
          off={waits}
          onTap={() => void give(heatersTonight(id, false))}
        />
      )}
      {canForget(box) && (
        <Row
          name="Forget it"
          small="It is new again once it is plugged in"
          off={waits}
          onTap={() => void give(forgetHeaters(id))}
        />
      )}
      {box.state === "left_out" && (
        <Row
          name="Use them tonight"
          small="Tomorrow they are back by themselves"
          off={waits}
          onTap={() => void give(heatersTonight(id, true))}
        />
      )}
    </Part>
  );
}
