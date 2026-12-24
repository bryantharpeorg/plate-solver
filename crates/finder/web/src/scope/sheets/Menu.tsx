// Behind the dots: the light the page is in, the telescope's parts, and Stop.
import { useState } from "react";
import { halt } from "../actions";
import { known, useNight } from "../console";
import { doors } from "../gear";
import { chooseGround, chosenLight, useGround, type Ground } from "../look/ground";
import { Pick } from "../parts/Pick";
import { close } from "../ui";
import { Door } from "./Part";

const LIGHT: readonly (readonly [Exclude<Ground, "red">, string])[] = [
  ["auto", "Auto"],
  ["light", "Light"],
  ["dark", "Dark"],
];

export function Menu() {
  const n = useNight();
  const ground = useGround();
  const [white, setWhite] = useState<Exclude<Ground, "red">>(ground === "red" ? chosenLight() : ground);
  return (
    <div className="settings">
      <div>
        Red light
        <Pick
          label="Red light"
          of={[
            ["off", "Off"],
            ["on", "On"],
          ]}
          now={ground === "red" ? "on" : "off"}
          onPick={(v) => chooseGround(v === "on" ? "red" : white)}
        />
      </div>
      {ground !== "red" && (
        <div>
          Screen
          <Pick
            label="Screen"
            of={LIGHT}
            now={white}
            onPick={(v) => {
              setWhite(v);
              chooseGround(v);
            }}
          />
        </div>
      )}
      {known(n) && doors(n).map((part) => <Door key={part.key} of={part} />)}
      <a href="/">
        All the controls <small>A picture's stretch and colours</small>
      </a>
      <button
        className="halt"
        onClick={() => {
          close();
          void halt();
        }}
      >
        Stop the telescope <small>Both motors</small>
      </button>
    </div>
  );
}
