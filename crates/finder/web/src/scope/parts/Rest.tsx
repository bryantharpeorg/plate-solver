// Where a night's list leaves the telescope in the morning.
import type { PlanView } from "../../api";
import { restAtEnd, useDoing } from "../actions";
import { capital, compass } from "../words";
import { Pick } from "./Pick";

/** `to`: where it puts itself away, which has to be free of chairs and cables by then. */
export function Rest({ away, to, off = false }: { away: boolean; to?: PlanView["rest"]; off?: boolean }) {
  const { busy } = useDoing();
  return (
    <div className="setting">
      <span className="what">
        At the end
        {away && to != null && <small>{`${capital(compass(to.az_deg))}, ${Math.round(to.alt_deg)}° up`}</small>}
      </span>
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
