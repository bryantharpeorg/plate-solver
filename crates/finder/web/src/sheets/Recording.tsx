// What the finder camera sees, kept for testing at home.
import { useEffect } from "react";
import { record, recordFull, useDoing } from "../actions";
import { useNight } from "../console";
import { Pick } from "../parts/Pick";
import { fullSize, recording, recordingLines, recordingNews } from "../recording";
import { setUi, useUi } from "../ui";
import { Done, Said } from "./Veil";

export function Recording() {
  const n = useNight();
  const { busy } = useDoing();
  const on = recording(n);
  const full = fullSize(n);
  const { recordingWas: was } = useUi();
  // Whoever has read how it ended needs no line about it any more.
  const news = recordingNews(n, was)?.id;
  useEffect(() => {
    if (news != null) setUi({ recordingSeen: news });
  }, [news]);
  return (
    <>
      <div className="settings">
        <div>
          Recording
          <Pick
            label="Recording"
            of={[
              ["off", "Off"],
              ["on", "On"],
            ]}
            now={on ? "on" : "off"}
            off={busy != null}
            onPick={(v) => (v === "on") !== on && void record(v === "on")}
          />
        </div>
        {on && (
          <div>
            Full-size pictures
            <button className="quiet" disabled={busy != null || !full.ready} onClick={() => void recordFull()}>
              {full.words}
            </button>
          </div>
        )}
      </div>
      <Said>
        {recordingLines(n, was).map((line, i) => (
          <p key={i}>{line}</p>
        ))}
        {on && full.line != null && <p>{full.line}</p>}
      </Said>
      <Done />
    </>
  );
}
