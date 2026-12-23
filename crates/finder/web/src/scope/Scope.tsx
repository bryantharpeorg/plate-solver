// The page. It follows the night by itself: whatever is true right now decides the screen,
// and a tap on a step only looks somewhere else for a while.
import { useEffect } from "react";
import { dismiss, forget, halt, listed, settle, toDarks, useDoing } from "./actions";
import { finderAid, getNight, refresh, start, useNight, type Night } from "./console";
import { alikeFor, setNews, sideOf, takingWords } from "./darks";
import {
  camera,
  cutOff,
  finderFocusView,
  focusing,
  halfDone,
  justEnded,
  moveView,
  moving,
  nightBeside,
  planning,
  planOver,
  road,
  running,
  runName,
  shootView,
  stageNow,
  stirring,
  taking,
  underWay,
  type Stage,
  type Stop,
  type View,
} from "./guide";
import { Frame, type Slots } from "./look/Frame";
import { useShade } from "./look/ground";
import { Icon } from "./look/icons";
import { siteOf } from "./parts/hill";
import { covering, Over } from "./parts/Over";
import { lookAt, SkyView } from "./parts/Sky";
import { begin, hasBegun, usePlace, visit, type Place } from "./place";
import { recordingNews } from "./recording";
import { few } from "./several";
import { alignSlots } from "./stages/Align";
import { chooseSlots } from "./stages/Choose";
import { darksSlots } from "./stages/Darks";
import { focusSlots } from "./stages/Focus";
import { lookSlots } from "./stages/Look";
import { mosaicSlots } from "./stages/Mosaic";
import { moveSlots } from "./stages/Move";
import { nightSlots } from "./stages/Night";
import { shootSlots } from "./stages/Shoot";
import { startSlots } from "./stages/Start";
import { setUi, useUi, type Ui } from "./ui";
import { clock } from "./words";

const HERE: Record<Stage, Stop["id"]> = {
  start: "start",
  focus: "focus",
  align: "align",
  choose: "choose",
  mosaic: "choose",
  add: "choose",
  night: "choose",
  move: "finish",
  look: "finish",
  shoot: "finish",
  darks: "darks",
};

/** Something is happening that a person should be brought back to. */
const busy = (n: Night) => running(n) != null || planning(n) != null || moving(n) || focusing(n, finderAid(n)) != null;

/** The night is plainly under way, whoever started it. */
const begun = (n: Night) => busy(n) || underWay(n);

export function stageFor(n: Night, place: Place): Stage {
  if (!n.online || n.setup == null || n.session == null) return "start";
  const plans = place.stage === "add" || place.stage === "night" || place.stage === "mosaic";
  // A night begun from elsewhere, or put away for an eyepiece, has no list to make any more.
  if (plans && (!camera(n) || planning(n) != null)) return camera(n) ? "shoot" : "choose";
  if (place.stage === "darks" && !camera(n)) return stageNow(n, finderAid(n));
  if (place.stage != null) return place.stage;
  // Darks can be taken on any afternoon, and are no beginning of a night.
  const going = begun(n) || hasBegun(n.now) || (camera(n) && (taking(n) != null || halfDone(n) != null));
  return going ? stageNow(n, finderAid(n)) : "start";
}

function slotsFor(stage: Stage, n: Night, ui: Ui, place: Place, taken: boolean): Slots {
  switch (stage) {
    case "start":
      return startSlots(n, ui);
    case "focus":
      return focusSlots(n);
    case "align":
      return alignSlots(n, ui);
    case "choose":
    case "add":
      return chooseSlots(n, ui, place, taken);
    case "mosaic":
      return mosaicSlots(n, ui, place);
    case "night":
      return nightSlots(n, ui);
    case "move":
      return moveSlots(n);
    case "look":
      return lookSlots(n, ui);
    case "shoot":
      return shootSlots(n, ui);
    case "darks":
      return darksSlots(n, ui);
  }
}

/** What has come to an end and may not have been noticed: a photograph, a night plan, or one cut short. */
const news = (n: Night) =>
  !camera(n) || busy(n)
    ? null
    : planOver(n) != null
      ? `night ${planOver(n)!.ended!.at}`
      : justEnded(n)
        ? n.imaging!.run!.id
        : cutOff(n) != null
          ? n.imaging!.unfinished_run!
          : null;

/**
 * What is going on elsewhere, or has just ended there, in one line, while someone looks at another step. What goes on
 * comes before what has ended.
 */
function elsewhere(n: Night, stage: Stage, { seen, sideSeen }: Ui): { words: string; to: Stage | null } | null {
  const [words, to] = [goingOn(n, stage), nightBeside(n, finderAid(n))];
  if (words != null) return { words, to };
  const [set, sides] = [taking(n), camera(n) && stage !== "darks"];
  if (sides && set != null) return { words: takingWords(set), to: "darks" };
  if (HERE[stage] !== "finish" && news(n) != null && news(n) !== seen) return { words: shootView(n).title, to };
  // Whoever has gone on to something else has made up their mind about them.
  if (!sides || busy(n)) return null;
  if (halfDone(n) != null) return { words: "The flats need their darks", to: "darks" };
  const ended = setNews(n);
  return ended != null && ended.id !== sideSeen ? { words: ended.words, to: "darks" } : null;
}

/**
 * A recording that ended without anybody ending it, until somebody has looked at how. It can wait for a hand to come
 * off the focuser.
 */
function recordingEnded(n: Night, { recordingSeen, recordingWas }: Ui): { words: string; to: "recording" } | null {
  const ended = focusing(n, finderAid(n)) == null ? recordingNews(n, recordingWas) : null;
  return ended != null && ended.id !== recordingSeen ? { words: ended.words, to: "recording" } : null;
}

function goingOn(n: Night, stage: Stage): string | null {
  if (!busy(n) || HERE[stageNow(n, finderAid(n))] === HERE[stage]) return null;
  const run = running(n);
  if (run != null) {
    const { title, tone } = shootView(n);
    const name = runName(n, run);
    return tone === "warn" || title.includes(name) ? title : `${name}: ${title[0]!.toLowerCase()}${title.slice(1)}`;
  }
  if (planning(n) != null) return shootView(n).title;
  if (moving(n)) return moveView(n).title;
  // Lining up is where the finder is focused, and that screen says so itself.
  if (finderAid(n)) return stage === "align" ? null : finderFocusView(n, n.finder).title;
  return "Still focusing";
}

/** Go to what the line above the sheet is about. */
function leave(to: Stage | "recording" | null) {
  if (to === "recording") setUi({ over: to });
  else if (to === "darks") toDarks();
  else visit(to);
}

const unpaired: View = {
  title: "Pair this device again",
  line: "The telescope no longer knows it. Open the page once more to get a new pairing code.",
  tone: "warn",
  main: { deed: "retry", label: "Open it again" },
  more: [],
};

export function Scope() {
  const n = useNight();
  const place = usePlace();
  const ui = useUi();
  useEffect(start, []);
  useShade(siteOf(n.session?.site), n.now);
  // Whatever it was busy with is not forgotten when it ends.
  const going = n.online && begun(n);
  useEffect(() => {
    if (going && !hasBegun(getNight().now)) begin(getNight().now);
  }, [going]);

  // A Stop the mount has not confirmed stays on the screen until a later reading shows it at rest.
  const { doubt, question } = useDoing();
  useEffect(() => {
    const { session } = getNight();
    if (session?.mount?.connected === true && session.mount.moving === false && !moving(getNight())) settle();
  }, [n.session]);

  const stage = stageFor(n, place);
  // How a photograph ended is news until its own screen has been up.
  const ended = n.online && HERE[stage] === "finish" ? news(n) : null;
  useEffect(() => {
    if (ended != null) setUi({ seen: ended });
  }, [ended]);
  // That of darks or flats is until somebody who has had it on show goes on to something else, and so is the next one's.
  const [onDarks, set] = [stage === "darks", n.online ? taking(n) : null];
  useEffect(
    () =>
      onDarks ? () => void (getNight().online && setUi({ sideSeen: setNews(getNight())?.id ?? null })) : undefined,
    [onDarks],
  );
  useEffect(() => {
    if (set != null) setUi({ sideSeen: null });
  }, [set != null]);
  // Flats need darks that are taken the same way, and the console does not say later which way that was.
  const flats =
    set?.kind === "flat" && set.state !== "flat_darks" && n.imaging != null ? alikeFor(n.imaging, set) : null;
  useEffect(() => {
    if (flats != null) setUi({ alike: flats });
  }, [JSON.stringify(flats)]);
  // A console that is started again in the middle of a recording says nothing of it, and it has ended.
  const { on, folder, since } = n.session?.recording ?? {};
  useEffect(() => {
    if (folder != null && since != null) setUi({ recordingWas: on === true ? { folder, since } : null });
  }, [on, folder]);
  // Which of the two is on show stays so until somebody picks the other one or has it taken, whatever comes in meanwhile.
  const side = n.online && stage === "darks" && n.imaging?.calibration != null ? sideOf(n, ui.side) : null;
  useEffect(() => {
    if (side != null) setUi({ side });
  }, [side]);
  // Nobody has to answer a question about something that has ended by itself.
  useEffect(() => {
    if (question?.open != null && !question.open(getNight())) dismiss();
  }, [question, n]);
  // Why something was refused goes with the screen it was asked for on.
  useEffect(forget, [
    stage,
    place.target,
    ui.picked,
    ui.side,
    n.imaging?.run?.state,
    n.imaging?.calibration?.set?.state,
  ]);
  // Tonight's list may have been changed in the chat since it was last asked for.
  const list = stage === "add" || stage === "night" || stage === "mosaic" ? stage : null;
  useEffect(() => {
    if (list != null) refresh();
  }, [list]);
  const heard = n.paired && n.online;
  const beside = heard ? elsewhere(n, stage, ui) : null;
  // A list made for tonight, by this phone or in the chat, is one tap away until it is started.
  const waiting =
    beside == null && stage === "choose" && place.target == null && camera(n) ? listed(n).map((w) => w.id) : [];
  const away = beside ?? (heard && waiting.length === 0 ? recordingEnded(n, ui) : null);
  const slots: Slots = !n.paired
    ? { scene: "sky", turn: "you", view: unpaired, picture: (box) => <SkyView box={box} look={lookAt(180, box)} /> }
    : slotsFor(stage, n, ui, place, away != null);
  // Losing touch is not the night ending: what the telescope was doing, it still does.
  const lost = n.paired && !n.online;
  const still = !lost
    ? null
    : running(n) != null
      ? "If only the Wi-Fi is gone, it carries on photographing. Trying again."
      : moving(n)
        ? "It keeps moving on its own. Trying again."
        : null;
  const view: View =
    doubt != null
      ? { title: lost ? slots.view.title : "It may still be moving", line: doubt, tone: "warn", more: [] }
      : still != null
        ? { ...slots.view, line: still }
        : slots.view;
  return (
    <>
      <Frame
        slots={{ ...slots, view, loud: slots.loud === true || doubt != null || (lost && moving(n)) }}
        road={road(n, stage)}
        here={HERE[stage]}
        clock={clock(n.now)}
        covered={covering(n, ui.over, question) != null}
        onMore={() => setUi({ over: "menu" })}
        banner={
          (away != null || waiting.length > 0) && (
            <div className="away">
              <button onClick={() => leave(away == null ? "night" : away.to)}>
                <span>{away?.words ?? `Tonight: ${few(waiting)}`}</span>
                <Icon name="next" />
              </button>
              {/* Whatever someone is looking at meanwhile, the telescope can be stopped in one press. */}
              {stirring(n) && doubt == null && slots.loud !== true && (
                <button className="halt" aria-label="Stop the telescope" onClick={() => void halt()}>
                  Stop
                </button>
              )}
            </div>
          )
        }
      />
      <Over />
    </>
  );
}
