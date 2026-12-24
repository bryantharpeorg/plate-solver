// Where a night's list leaves the telescope in the morning.
import { restAtEnd, useDoing } from "../actions";
import { Pick } from "./Pick";

export function Rest({ away, off = false }: { away: boolean; off?: boolean }) {
  const { busy } = useDoing();
  return (
    <div className="setting">
      At the end
      <Pick
        label="At the end"
        of={[
          ["away", "Put it away"],
          ["stay", "Leave it"],
        ]}
        now={away ? "away" : "stay"}
        off={off || busy != null}
        onPick={(v) => void restAtEnd(v === "away")}
      />
    </div>
  );
}
