// The page. It follows the night by itself: whatever is true right now decides the screen,
// and a tap on a step only looks somewhere else for a while.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { dismiss, endLeftOn, forget, halt, listed, settle, tend, toDarks, useDoing } from "./actions";
import { arrive } from "./address";
import { drop } from "./aiming";
import { finderAid, getNight, known, refresh, setNight, start, useNight, type Night } from "./console";
import { alikeFor, setNews, sideOf, takingWords } from "./darks";
import { instead } from "./finderline";
import {
  aside,
  camera,
  collimating,
  cutNews,
  finderFocusView,
  focusing,
  halfDone,
  halfway,
  justEnded,
  moveView,
  moving,
  nightBeside,
  paused,
  planning,
  photographOn,
  planOver,
  pushing,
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
import { lastLook } from "./lastlook";
import { Frame, type Slots } from "./look/Frame";
import { useShade } from "./look/ground";
import { Icon } from "./look/icons";
import { second } from "./look/twice";
import { FinderView, LiveSince } from "./parts/Finder";
import { siteOf } from "./parts/hill";
import { lying, Over } from "./parts/Over";
import { lookAt, SkyView } from "./parts/Sky";
import { useFinishedRuns } from "./parts/runs";
import { useCopier, useKeeper } from "./parts/shots";
import { begin, getPlace, hasBegun, usePlace, visit, type Place } from "./place";
import { recordingNews } from "./recording";
import { tendFocus } from "./refocus";
import { few } from "./several";
import { screwSlots } from "./sheets/FinderLine";
import { alignSlots } from "./stages/Align";
import { chooseSlots, listFirst, onward } from "./stages/Choose";
import { collimateSlots } from "./stages/Collimate";
import { darksSlots } from "./stages/Darks";
import { focusSlots } from "./stages/Focus";
import { lookSlots } from "./stages/Look";
import { mosaicSlots } from "./stages/Mosaic";
import { moveSlots } from "./stages/Move";
import { nightSlots } from "./stages/Night";
import { pushSlots } from "./stages/Push";
import { shootSlots } from "./stages/Shoot";
import { startSlots } from "./stages/Start";
import { aimSlots } from "./stages/Viewfinder";
import { hear, leftOn, listened, speaks, stillSo } from "./trouble";
import { getUi, open, setUi, useUi, type Ui } from "./ui";
import { cutShort, nearby } from "./viewfinder";
import { capital, clock } from "./words";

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
  aim: "finish",
  shoot: "finish",
  darks: "darks",
  collimate: "start",
};

/** Something is happening that a person should be brought back to. */
const busy = (n: Night) => running(n) != null || planning(n) != null || moving(n) || focusing(n, finderAid(n)) != null;

/** The night is plainly under way, whoever started it. */
const begun = (n: Night) => busy(n) || underWay(n);

export function stageFor(n: Night, place: Place): Stage {
  if (!n.online || n.setup == null || n.session == null) return "start";
  // Whatever was pressed here waits for that, so that is what there is to see. Another phone stays where it is.
  if (lastLook(n) != null && n.look?.here) return "focus";
  const plans = place.stage === "add" || place.stage === "night" || place.stage === "mosaic";
  // A night begun from elsewhere, or put away for an eyepiece, has no list to make any more.
  if (plans && (!camera(n) || planning(n) != null)) return camera(n) ? "shoot" : "choose";
  if (place.stage === "darks" && !camera(n)) return stageNow(n, finderAid(n));
  if (place.stage === "collimate" && (!camera(n) || n.imaging?.collimation == null))
    return stageFor(n, { stage: null, target: null });
  // With no photograph to look at, that step is what the camera sees.
  if (place.stage === "aim" || (place.stage === "shoot" && !photographOn(n)))
    return aimFor(n, stageNow(n, finderAid(n)));
  // A look through the telescope wherever it stands makes way for whatever it is at by itself. How a move was cut short
  // has been read by whoever goes on from that.
  if (place.stage === "look") {
    const now = stageNow(n, finderAid(n));
    return camera(n) || (HERE[now] === "finish" && !halfway(n)) ? now : "look";
  }
  if (place.stage != null) return place.stage;
  // Darks can be taken on any afternoon, and are no beginning of a night.
  const going =
    begun(n) || hasBegun(n.now) || (camera(n) && (taking(n) != null || halfDone(n) != null || collimating(n)));
  if (!going) return "start";
  const now = stageNow(n, finderAid(n));
  // Pushed there by hand, it needs to be told which way.
  return now === "move" && camera(n) && !pushing(n) ? aimFor(n, now) : now;
}

/**
 * Whoever is at the viewfinder stays there while the telescope only shifts a little. On a long way there is a map to look
 * at, and a photograph or a night of several has a screen of its own.
 */
const aimFor = (n: Night, now: Stage): Stage =>
  !camera(n) || running(n) != null || planning(n) != null || aside(n)
    ? now
    : (moving(n) || cutShort(n, n.trip)) && !nearby(n.trip)
      ? "move"
      : "aim";

function slotsFor(stage: Stage, n: Night, ui: Ui, place: Place, taken: boolean, doing: string | null): Slots {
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
      return pushing(n) && !moving(n) ? pushSlots(n) : moveSlots(n);
    case "look":
      return lookSlots(n, ui);
    case "aim":
      return aimSlots(n, ui, doing);
    case "shoot":
      return shootSlots(n, ui);
    case "darks":
      return darksSlots(n, ui);
    case "collimate":
      return collimateSlots(n);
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
        : cutNews(n) != null
          ? n.imaging!.unfinished_run!
          : null;

/**
 * What is going on elsewhere, or has just ended there, in one line, while someone looks at another step. What goes on
 * comes before what has ended.
 */
function elsewhere(n: Night, stage: Stage, ui: Ui): { words: string; to: Stage | null; list?: boolean } | null {
  const { seen, sideSeen, held } = ui;
  // Held up to be changed, tonight's list shows itself how far it has got.
  if (stage === "night" && n.now < (held ?? 0) && (running(n)?.by ?? "plan") === "plan" && !moving(n)) return null;
  const [words, to] = [goingOn(n, stage), nightBeside(n, finderAid(n))];
  if (words != null) return { words, to };
  const [set, sides] = [taking(n), camera(n) && stage !== "darks"];
  if (sides && set != null) return { words: takingWords(set), to: "darks" };
  // Whoever is at the viewfinder has not seen how the last one ended, unless that is where the page would be by itself.
  const other = stage === "aim" ? stageNow(n, finderAid(n)) === "shoot" : HERE[stage] !== "finish";
  if (other && news(n) != null && news(n) !== seen) {
    if (planOver(n) == null || n.now >= (held ?? 0)) return { words: shootView(n).title, to };
    // Held up to be changed, it has not been ended for good. The page to choose on may have its wide button for that.
    if (stage !== "choose" || !listFirst(n, ui)) return { words: "Tonight's list is waiting", to: "night", list: true };
  }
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
function recordingEnded(n: Night, { recordingSeen, recordingWas }: Ui): { words: string } | null {
  const ended = focusing(n, finderAid(n)) == null ? recordingNews(n, recordingWas) : null;
  return ended != null && ended.id !== recordingSeen ? ended : null;
}

function goingOn(n: Night, stage: Stage): string | null {
  if (!busy(n) || HERE[stageNow(n, finderAid(n))] === HERE[stage]) return null;
  const run = running(n);
  // What a photograph waits for at the focuser is said there.
  if (run != null && paused(n) && stage === "focus") return null;
  if (run != null) {
    const { title, tone } = shootView(n);
    const name = runName(n, run);
    const plain = `${capital(name)}: ${title[0]!.toLowerCase()}${title.slice(1)}`;
    const whole = title.toLowerCase().includes(name.toLowerCase()) || title.startsWith("Photographing");
    return tone === "warn" || whole || n.alone?.state === "resting" ? title : plain;
  }
  if (planning(n) != null) return shootView(n).title;
  if (moving(n)) return moveView(n).title;
  // Lining up is where the finder is focused, and that screen says so itself.
  if (finderAid(n)) return stage === "align" ? null : finderFocusView(n, n.finder).title;
  return "Still focusing";
}

/** Go to where that is. */
const go = (to: Stage | null) => () => (to === "darks" ? toDarks() : visit(to));

/** One line above the sheet, about something other than what the screen shows, and where a tap on it leads. */
interface Strip {
  words: string;
  onTap: () => void;
  /** It is the way to tonight's list. */
  list?: boolean;
}
/**
 * The one line there is room for. What goes wrong comes first, then what goes on elsewhere, then what is only good to
 * know. `title` is what the screen says already.
 */
function strip(n: Night, stage: Stage, place: Place, ui: Ui, title: string, loud: boolean): Strip | null {
  if (!known(n)) return null;
  // The first screen has a row for each part.
  const trouble = stage !== "start" ? speaks(n, ui.heard, title) : null;
  if (trouble != null)
    return {
      words: trouble.words,
      onTap: () => {
        setUi({ heard: hear(getUi().heard, trouble, getNight().now) });
        open(trouble.part);
      },
    };
  const list = leftOn(n);
  if (list != null) return { words: list.words, onTap: endLeftOn };
  const beside = elsewhere(n, stage, ui);
  if (beside != null) return { words: beside.words, onTap: go(beside.to), list: beside.list };
  // A list made for tonight, by this phone or in the chat, is one tap away until it is started.
  const second = stage === "choose" && place.target == null && camera(n) && !listFirst(n, ui);
  const waiting = second ? listed(n).map((w) => w.id) : [];
  if (waiting.length > 0) return { words: `Tonight: ${few(waiting)}`, onTap: go("night"), list: true };
  const ended = recordingEnded(n, ui);
  if (ended != null) return { words: ended.words, onTap: () => open("recording") };
  // Stop stands beside this line, so there has to be one while the telescope moves.
  return stirring(n) && !loud ? { words: "The telescope is moving", onTap: () => open("mount") } : null;
}

/** What it was when a finger came down on the picture, for as long as that stays there: nothing on the page may move under it. */
function useStill<T>(now: T): T {
  const [down, setDown] = useState(false);
  const last = useRef(now);
  useLayoutEffect(() => {
    if (!down) last.current = now;
  });
  useEffect(() => {
    const press = ({ target }: Event) => (target as Element | null)?.closest?.(".window") != null && setDown(true);
    const lift = () => setDown(false);
    window.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", lift);
    return () => {
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", lift);
    };
  }, []);
  return down ? last.current : now;
}

const unpaired: View = {
  title: "Pair this device again",
  line: "Open it again and type the page's code. It is in the file console-token on the telescope's computer.",
  tone: "warn",
  main: { deed: "retry", label: "Open it again" },
  more: [],
};
const locked: View = { title: "Too many wrong codes", line: "Wait a minute.", tone: "warn", more: [] };
/** What the page is without the console: the sky as it stands. */
const shut = (view: View): Slots => ({
  scene: "sky",
  turn: "you",
  view,
  picture: (box) => <SkyView box={box} look={lookAt(180, box)} />,
});

export function Scope() {
  const n = useNight();
  const place = usePlace();
  const ui = useUi();
  useEffect(start, []);
  useEffect(() => arrive(n), [n]);
  useEffect(tendFocus, []);
  useShade(siteOf(n.session?.site), n.now);
  useKeeper(n);
  useFinishedRuns(n);
  useCopier(n);
  // Whatever it was busy with is not forgotten when it ends.
  const going = n.online && begun(n);
  useEffect(() => {
    if (going && !hasBegun(getNight().now)) begin(getNight().now);
  }, [going]);

  // A Stop the mount has not confirmed stays on the screen until a later reading shows it at rest.
  const { busy: doing, doubt, question } = useDoing();
  useEffect(() => {
    const { session } = getNight();
    if (session?.mount?.connected === true && session.mount.moving === false && !moving(getNight())) settle();
  }, [n.session]);

  // A plain stack that was begun here is ended from here, too.
  useEffect(() => void tend(n), [n]);

  const stage = stageFor(n, place);
  // How a photograph ended is news until its own screen has been up.
  const ended = n.online && HERE[stage] === "finish" && stage !== "aim" ? news(n) : null;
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
  // The viewfinder is up until a photograph or a list begins, or until the camera is wanted for its focus or for darks.
  const shooting = n.online && (running(n) != null || planning(n) != null);
  const lent = n.online && (focusing(n, false) != null || set != null || collimating(n));
  useEffect(() => {
    if ((shooting || lent) && getPlace().stage === "aim") visit(null);
  }, [shooting, lent]);
  // Whoever goes on to the camera's picture from a move that came to nothing has read about that.
  useEffect(() => {
    const { trip } = getNight();
    if (place.stage === "aim" && trip?.over === true) setNight({ trip: { ...trip, left: true } });
  }, [place]);
  // What it was about to do with the camera is for somebody who is there, or on the way there.
  const left = n.online && stage !== "aim" && stage !== "move";
  useEffect(() => {
    if (left) drop();
  }, [left]);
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
  // What was tapped to put it on the list is not what somebody wants to go to.
  useEffect(() => (stage === "add" ? () => setUi({ picked: null }) : undefined), [stage]);
  // Tonight's list may have been changed in the chat since it was last asked for.
  const list = stage === "add" || stage === "night" || stage === "mosaic" ? stage : null;
  useEffect(() => {
    if (list != null) refresh();
  }, [list]);
  // What goes wrong is said until somebody has heard it, and again once it has been over.
  useEffect(() => {
    const heard = known(n) ? listened(getUi().heard, n) : getUi().heard;
    if (heard !== getUi().heard) setUi({ heard });
  }, [n]);
  let slots: Slots = !n.paired ? shut(unpaired) : n.locked ? shut(locked) : slotsFor(stage, n, ui, place, false, doing);
  const loud = slots.loud === true || doubt != null;
  const away = useStill(strip(n, stage, place, ui, slots.view.title, loud));
  // The way to tonight's list stands there too. While something else has that place it is found among the others.
  if (stage === "choose" && away != null && !away.list) slots = slotsFor(stage, n, ui, place, true, doing);
  if (slots.onMain == null) slots = { ...slots, view: onward(n, slots.view) };
  // What the finder camera sees is part of its page.
  if (lying(n, ui.over).at(-1) === "finder")
    slots = {
      ...slots,
      scene: "finder",
      sheet: "low",
      mute: true,
      bare: true,
      edge: undefined,
      marks: undefined,
      picture: (box) => <FinderView box={box} />,
      onPicture: undefined,
      caption: <LiveSince n={n} />,
    };
  // Or where the camera looks in that, while somebody turns the finder's screws.
  if (lying(n, ui.over).at(-1) === "finderline") slots = { ...slots, ...screwSlots(n) };
  // Losing touch is not the night ending: what the telescope was doing, it still does.
  const lost = n.paired && !n.online;
  const still = !lost
    ? null
    : running(n) != null && n.alone?.state !== "resting"
      ? "If only the Wi-Fi is gone, it carries on photographing. Trying again."
      : moving(n)
        ? "It keeps moving on its own. Trying again."
        : null;
  const view: View =
    doubt != null
      ? { title: lost ? slots.view.title : "It may still be moving", line: doubt, tone: "warn", more: [] }
      : still != null
        ? { ...slots.view, line: still }
        : instead(n, slots.view);
  return (
    <>
      <Frame
        slots={{
          ...slots,
          view,
          line: view === slots.view ? slots.line : undefined,
          loud: loud || (lost && moving(n)),
        }}
        road={road(n, stage)}
        here={HERE[stage]}
        clock={clock(n.now)}
        covered={question != null || lying(n, ui.over).length > 0}
        onMore={() => open("menu")}
        mark={known(n) && stage !== "start" ? stillSo(n, ui.heard) : null}
        banner={
          away != null &&
          slots.mute !== true && (
            <div className="away">
              <button onClick={away.onTap}>
                <span>{away.words}</span>
                <Icon name="next" />
              </button>
              {/* Whatever someone is looking at meanwhile, the telescope can be stopped in one press. */}
              {stirring(n) && !loud && (
                <button className="halt" aria-label="Stop the telescope" onClick={(e) => void (second(e) || halt())}>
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
