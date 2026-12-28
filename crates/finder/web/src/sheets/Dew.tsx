// The dew heaters: how they are, what to do about that with one's hands, and how much each of them heats.
import { useEffect } from "react";
import { noteSeen } from "../actions";
import { known, useNight } from "../console";
import { dewHeaters, dewSeen } from "../dew";
import { Part } from "./Part";

export function Dew() {
  const n = useNight();
  // Whoever has the panel of a new box open while it can be read has seen it, and it is news no more.
  const seen = known(n) ? dewSeen(n) : null;
  useEffect(() => {
    if (seen != null) void noteSeen(seen);
  }, [seen]);
  return (
    <Part part="dew">
      {known(n) &&
        dewHeaters(n).map(({ socket, name, words }) => (
          <div key={socket}>
            {name} <b>{words}</b>
          </div>
        ))}
    </Part>
  );
}
