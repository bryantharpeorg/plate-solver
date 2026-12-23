// Behind the dots: the light the page is in, what is rarely needed, and Stop.
import { useState } from "react";
import { act, halt, toDarks } from "../actions";
import { useNight } from "../console";
import { camera, located, step, taking } from "../guide";
import { chooseGround, useGround, type Ground } from "../look/ground";
import { Pick } from "../parts/Pick";
import { visit } from "../place";
import { recordingNote } from "../recording";
import { close, open, setUi, useUi } from "../ui";
import { written } from "../words";

const LIGHT: readonly (readonly [Exclude<Ground, "red">, string])[] = [
  ["auto", "Auto"],
  ["light", "Light"],
  ["dark", "Dark"],
];

export function Menu() {
  const n = useNight();
  const { recordingWas: was } = useUi();
  const ground = useGround();
  const eyepiece = !camera(n) && located(n);
  const site = n.session?.site;
  const [white, setWhite] = useState<Exclude<Ground, "red">>(ground === "red" ? "auto" : ground);
  const go = (then: () => void) => () => {
    close();
    then();
  };
  return (
    <>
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
        {eyepiece && (
          <button onClick={go(() => visit("align"))}>
            Line up the eyepiece <small>If the finder moved</small>
          </button>
        )}
        {step(n, "improve_goto") !== undefined && located(n) && (
          <button onClick={go(() => void act("align.swing"))}>
            Sharpen GoTo{" "}
            <small>
              {step(n, "improve_goto")?.state === "done" ? "Done tonight" : "Swings across the sky, about a minute"}
            </small>
          </button>
        )}
        <button onClick={go(() => void act("finder.start"))}>
          Focus the finder camera <small>If it can't match stars</small>
        </button>
        {camera(n) && taking(n) == null && (
          <button onClick={() => open("camera")}>
            Camera <small>Photo length, gain, cooling</small>
          </button>
        )}
        {camera(n) && (
          <button onClick={go(toDarks)}>
            Darks and flats <small>Take out specks and dark corners</small>
          </button>
        )}
        {site != null && (
          <button
            onClick={() => {
              setUi({ site: { lat: written(site.lat_deg, "NS", 4), lon: written(site.lon_deg, "EW", 4) } });
              open("place");
            }}
          >
            Place{" "}
            <small>
              {written(site.lat_deg, "NS", 1)}, {written(site.lon_deg, "EW", 1)}
            </small>
          </button>
        )}
        {n.session?.node != null && (
          <button onClick={() => open("recording")}>
            Recording <small>{recordingNote(n, was)}</small>
          </button>
        )}
        <a href="/">
          All the controls <small>A picture's stretch and colours</small>
        </a>
        <button className="halt" onClick={go(() => void halt())}>
          Stop the telescope <small>Both motors</small>
        </button>
      </div>
    </>
  );
}
