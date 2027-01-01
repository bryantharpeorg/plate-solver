// Links that are about one thing. The chat hands them out for what it has just begun, and people have kept some. Each
// opens what it is about, and from then on the page is at its one address.
import { finderAid, heardAll, known, type Night } from "./console";
import { liningUp } from "./finderline";
import { gearUp } from "./gear";
import { camera, focused, focusing, linedUp, planning, running, stageNow } from "./guide";
import { getPlace, visit } from "./place";
import { getUi, open } from "./ui";

const ABOUT = {
  start: () => visit("start"),
  settings: () => open("menu"),
  // Everything that comes before a night is on the first screen, but for an eyepiece that has to be lined up.
  setup: (n: Night) => {
    const eyepiece = n.setup?.needs_kind === false && !camera(n);
    visit(eyepiece && gearUp(n) && !linedUp(n) ? "align" : "start");
  },
  // What has the camera comes up by itself. Otherwise it is focused first, and then there is what it sees.
  imaging: (n: Night) => {
    if (liningUp(n) != null) return open("finderline");
    const now = stageNow(n, finderAid(n));
    const taken = running(n) != null || planning(n) != null || focusing(n, false) != null;
    if (!camera(n) || taken || now === "darks" || now === "move" || now === "collimate") visit(null);
    else visit(focused(n) || now === "shoot" ? "shoot" : "focus");
  },
  tools: (n: Night) => (finderAid(n) ? visit(null) : open(liningUp(n) != null ? "finderline" : "finder")),
};

/** What the page was opened for, until that is on show. */
let asked = (Object.keys(ABOUT) as (keyof typeof ABOUT)[]).find((about) => `/${about}` === location.pathname) ?? null;

try {
  // What stands behind the question mark is the telescope's computer's own.
  if (location.pathname !== "/") history.replaceState(history.state, "", `/${location.search}${location.hash}`);
} catch {
  // A file opened from disk may refuse.
}

/** Open it once the page knows how things are, unless somebody has gone elsewhere meanwhile. */
export function arrive(n: Night) {
  if (asked == null || !known(n) || !heardAll()) return;
  const about = ABOUT[asked];
  asked = null;
  if (getPlace().stage == null && getUi().over.length === 0) about(n);
}
