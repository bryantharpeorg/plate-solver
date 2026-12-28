// The dew heaters: how they are, what to do about that with one's hands, how much each of them heats, and what it warms.
import { useEffect, useRef, useState } from "react";
import { forgetHeaters, heatersTonight, nameSockets, noteSeen, tryHeaters } from "../actions";
import { known, useNight } from "../console";
import {
  answers,
  asks,
  canForget,
  canLeave,
  dewAsks,
  dewBox,
  dewHeaters,
  dewSeen,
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
  useEffect(() => setAsked(asking), [asking]);
  const [opened, setOpened] = useState(false);
  const pressed = useRef(new Set<string>());
  /** One order at a time. The rest of the page doesn't wait for it. */
  const [waits, setWaits] = useState(false);
  const order = async (answer: Promise<void>) => {
    setWaits(true);
    await answer;
    setWaits(false);
  };

  if (box == null) return <Part part="dew" />;
  const { id, dew } = box;
  const sockets = dew != null && (asking || opened);
  const levels = dew != null && !sockets;
  const again = retried(box);
  const say = (socket: string, name: string) => {
    const names = renamed(box, socket, name, pressed.current);
    pressed.current.add(socket);
    if (Object.keys(names).length > 0) void order(nameSockets(id, names));
  };
  return (
    <Part part="dew" now={asking && unnamed(box).length > 0 ? dewAsks(n) : null}>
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
      {levels &&
        dewHeaters(n).map(({ socket, name, words }) => (
          <div key={socket}>
            {name} <b>{words}</b>
          </div>
        ))}
      {levels && <Row beside name="What they warm" small={warmed(box)} off={waits} onTap={() => setOpened(true)} />}
      {again != null && <Row name="Try again" small={again} off={waits} onTap={() => void order(tryHeaters(id))} />}
      {canLeave(box) && !sockets && (
        <Row
          beside={levels}
          name="Not tonight"
          small="Nothing is said about them until tomorrow"
          off={waits}
          onTap={() => void order(heatersTonight(id, false))}
        />
      )}
      {canForget(box) && (
        <Row
          name="Forget it"
          small="It is new again once it is plugged in"
          off={waits}
          onTap={() => void order(forgetHeaters(id))}
        />
      )}
      {box.state === "left_out" && (
        <Row
          name="Use them tonight"
          small="Tomorrow they are back by themselves"
          off={waits}
          onTap={() => void order(heatersTonight(id, true))}
        />
      )}
    </Part>
  );
}
