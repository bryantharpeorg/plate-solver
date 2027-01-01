// The viewfinder: what the camera sees, before a photograph. Which of its photos is the one to show, whether the
// telescope has moved since, and what is to be said and done there just now. Pure, like the guide: the console's answers
// and what this page has seen of them go in, a line and a button come out.
import type { ImagingFrame, ImagingView, Target } from "./api";
import { course, takingWords } from "./darks";
import { SECONDS } from "./each";
import { aligning, liningUp } from "./finderline";
import { exactly, framed, itself, SPOT, type Match, type Spot, type Way } from "./framing";
import {
  arrived,
  broken,
  calledHere,
  centreAgain,
  focused,
  collimating,
  focusing,
  held,
  knownAs,
  lost,
  moveView,
  moving,
  planning,
  running,
  step,
  taking,
  tube,
  type Act,
  type Facts,
  type View,
} from "./guide";
import { gear, homeless, silence } from "./gear";
import { IN_IT, letGo, movedOff, overhead, pushed } from "./pushed";
import { overFor } from "./plan";
import { nameOf } from "./several";
import { separation } from "./sky/astro";
import { MOON } from "./sky/moon";
import { apart, clock, compass, degrees, span } from "./words";

// ---------------------------------------------------------------- the photo on show

/** A photo of the camera's that can be looked at here: a whole one, of the sky. */
export interface Taken {
  id: number;
  /** Where its picture is to be had. */
  src: string;
  /** Its size in its own pixels. A match is about those, and the picture that is shown is smaller. */
  w: number;
  h: number;
  /** When it was begun, by the console's clock, and for how many seconds. */
  began: number;
  exposure: number;
  /** Where in the sky it points. "none": its stars match nothing. "untold": whatever is in it, nobody can say here. */
  match: Match | "none" | "untold" | null;
}

/** Where the finder says that the telescope points, and which way that is from here. */
interface Stand {
  ra: number;
  dec: number;
  alt: number | null;
  az: number | null;
}

/** The camera's newest photo, and what this page has seen of the telescope since. */
export interface Photos {
  on: Taken | null;
  /** When the telescope was last seen on the move. A photo that was begun before that shows another place. */
  stirred: number;
  /** Where it has stood since. */
  stood: Stand | null;
  /** From when on this page has watched. What was before that it can only guess. */
  since: number | null;
}
export const UNSEEN: Photos = { on: null, stirred: 0, stood: null, since: null };

/** What a photo was taken for, where all of the sky in it is shown. The others are of one star, or of no sky at all. */
const WHOLE = new Set(["frame", "run", "sub"]);
/** The console keeps the pictures of its last photos, so many of them. */
const KEPT = 8;
/** So far from where it was it is somewhere else, in degrees. Less than that the finder's own readings jump about. */
const ELSEWHERE = 0.2;
/** The camera looks this near to where the finder does, however badly it is screwed on. */
const BESIDE_IT = 1.5;
/** A photo nobody can place was taken here if it is as young as that. */
const YOUNG_S = 120;

const stand = (f: Facts): Stand | null => {
  const p = f.session?.pointing;
  return p == null ? null : { ra: p.ra_deg, dec: p.dec_deg, alt: p.alt_deg ?? null, az: p.az_deg ?? null };
};

/**
 * It points somewhere else. Turning with the sky it stays with its stars, and standing still it stays where it is over
 * the ground. So it has moved only when both are gone.
 */
function gone(from: Stand, to: Stand): boolean {
  if (separation(from.ra, from.dec, to.ra, to.dec) < ELSEWHERE) return false;
  if (from.alt == null || from.az == null || to.alt == null || to.az == null) return true;
  return separation(from.az, from.alt, to.az, to.alt) >= ELSEWHERE;
}

/** What to keep in mind of one more answer of the console's. */
export function photos(before: Photos, f: Facts): Photos {
  if (f.session == null) return before;
  const at = stand(f);
  const since = before.since ?? f.now;
  const away = moving(f) || (at != null && before.stood != null && gone(before.stood, at));
  return {
    on: newest(before.on, f, since, at),
    stirred: away ? f.now : before.stirred,
    stood: at != null && (away || before.stood == null) ? at : before.stood,
    since,
  };
}

const begun = (frame: ImagingFrame) => frame.requested_at ?? frame.start ?? 0;

function newest(on: Taken | null, f: Facts, since: number, at: Stand | null): Taken | null {
  const { frame } = f.imaging ?? {};
  if (frame == null) return on;
  if (on != null && frame.id !== on.id && !shows(frame))
    // Its picture is about to go, or gone already.
    return Math.abs(frame.id - on.id) < KEPT ? { ...on, match: matched(f.imaging, on) } : null;
  if (!shows(frame)) return on != null ? { ...on, match: matched(f.imaging, on) } : null;
  const it: Taken = {
    id: frame.id,
    src: frame.preview,
    w: frame.width,
    h: frame.height,
    began: begun(frame),
    exposure: frame.exposure_ms / 1000,
    match: frame.id === on?.id ? on.match : null,
  };
  const now = { ...it, match: matched(f.imaging, it) };
  return it.id === on?.id || it.began >= since || here(now, f, at) ? now : null;
}

/** There is a picture of it, and it is one to show. */
const shows = (frame: ImagingFrame): frame is ImagingFrame & { preview: string; width: number; height: number } =>
  WHOLE.has(frame.purpose) &&
  frame.state === "saved" &&
  frame.preview != null &&
  frame.width != null &&
  frame.height != null;

/** Nobody here has seen it taken, and all the same it is of where the telescope points now. */
function here({ match, began }: Taken, f: Facts, at: Stand | null): boolean {
  const { motion, track } = f.session ?? {};
  // Holding nothing it loses its stars by the minute, and the console no longer says when it was last sent somewhere.
  if (motion == null) return false;
  // Since then it was sent somewhere, if only by a few minutes of arc, or pushed.
  if (began < motion.since || (track?.push?.state === "following" && began < track.push.at)) return false;
  return match != null && typeof match === "object"
    ? at != null && separation(match.ra_deg, match.dec_deg, at.ra, at.dec) < BESIDE_IT
    : f.now - began < YOUNG_S;
}

/** What a match that came to nothing says about the stars in a photo. Any other is about this computer. */
const MATCHLESS = new Set(["not_solved", "too_few_stars", "timed_out"]);

/** What the console's last match says of a photo. It knows only of one, and what it said of another stays true. */
function matched(v: ImagingView | null, it: Pick<Taken, "id" | "match">): Taken["match"] {
  const { solve } = v ?? {};
  if (solve == null || solve.frame_id !== it.id || solve.state === "solving") return it.match;
  const { ra_deg, dec_deg, cd_deg } = solve;
  if (solve.state === "solved" && ra_deg != null && dec_deg != null && cd_deg != null)
    return { ra_deg, dec_deg, cd_deg };
  return MATCHLESS.has(solve.reason ?? "") ? "none" : "untold";
}

/** A photo that somebody has pushed aside with a finger, and by how much. */
export interface Dragged {
  photo: Taken;
  /** How far it went to its own right and down, in its own pixels. */
  by: Way;
  /** What the telescope was sent to by that. The picture stays like this until the next one is in. */
  sent?: string;
}

/** What this page is doing for its picture: a photo for each tap that asks for one, its match, and what follows from that. */
export interface Aiming {
  /** `stand`: it waits for the telescope to come to rest. `centre`: it has the telescope put right what the photo shows. */
  step: "stand" | "photo" | "match" | "centre";
  /** The target is to come to the middle of the picture, where the photo shows it beside that. */
  bring: boolean;
  /** When its next photo can be expected, while none is on its way. */
  due: number | null;
  /** Its first photo. From that one on they stay on show, although the telescope moves by what they say. */
  first: number | null;
  /** How far beside the middle its last photo has shown the target, in arcseconds, for as long as that is to be put right. */
  far: number | null;
}

/** The night as this page has seen it, with the camera's photos. */
export interface Viewed extends Facts {
  photos: Photos;
  aiming: Aiming | null;
  trip: Trip | null;
}

/** The photo to show: the newest, unless the telescope has moved since. One under a finger stays until that is settled. */
export function photoOn(v: Viewed, dragged: Dragged | null): Taken | null {
  const { on, stirred } = v.photos;
  const mine = on != null && v.aiming?.first != null && on.id >= v.aiming.first;
  const fresh = on != null && (on.began >= stirred || mine) ? on : null;
  if (dragged == null) return fresh;
  const { photo, sent } = dragged;
  if (sent == null) return photo.began >= stirred ? photo : fresh;
  const { target } = v.session ?? {};
  // Sent to something else since, or by somebody else, there is nothing left of it.
  const there = target != null && exactly(target) === sent;
  return there && (fresh == null || fresh.id === photo.id) ? photo : fresh;
}

/** Under a finger, or let go of and not sent there yet. */
export const loose = (dragged: Dragged | null, photo: Taken | null): dragged is Dragged =>
  dragged != null && dragged.sent == null && photo === dragged.photo;

// ---------------------------------------------------------------- what is on its way

/** A single photo: of the others something else keeps count. */
const SINGLE = new Set(["frame", "preview"]);

/** A single photo is being taken. Until it is in, the camera takes no other order. */
export const inFlight = (v: ImagingView | null): ImagingFrame | null => {
  const { frame } = v ?? {};
  const on = frame?.state === "exposing" || frame?.state === "receiving";
  return frame != null && on && SINGLE.has(frame.purpose) ? frame : null;
};

/** A photo is being matched. */
export const matching = (v: ImagingView | null) => v?.solve?.state === "solving";
/** A photo can still be matched: the console does that only with its last one, whatever has become of that. */
export const matchable = (v: ImagingView | null, { id }: Taken) => v?.frame?.id === id;

/** From the end of its exposure it takes a photo so long to be here. */
export const ARRIVES_S = 2.5;
/** When a photo should be here. */
export const dueAt = (frame: ImagingFrame) => begun(frame) + frame.exposure_ms / 1000 + ARRIVES_S;

/**
 * When the console itself gives a photo up: the camera may try it twice, and that is given so much more. Until then it
 * takes no other order for the camera.
 */
export const givenUpAt = (frame: ImagingFrame) => begun(frame) + (2 * frame.exposure_ms) / 1000 + 150;

/** When the next picture can be expected, if one is on its way. */
export function due(v: Viewed): number | null {
  const frame = inFlight(v.imaging);
  return frame != null && frame.purpose === "frame" ? dueAt(frame) : (v.aiming?.due ?? null);
}

/** There will be another picture in a moment, or a word on where this one points. */
export const coming = (v: Viewed) => v.aiming != null || due(v) != null || matching(v.imaging);

/** What the picture is, and how old, or when there will be another one. */
export function captionOf(v: Viewed, photo: Taken | null): string | null {
  // From a camera that has gone silent there may never be one.
  const next = silent(v) ? null : due(v);
  if (next != null) {
    const left = next - v.now;
    const when = left >= 60 ? `at ${clock(next)}` : left >= 0.5 ? `in ${span(left)}` : "in a moment";
    return `Camera. Next picture ${when}`;
  }
  if (photo == null) return null;
  const age = v.now - photo.began - photo.exposure;
  return age < 60 ? "Camera, just now" : `Camera, ${span(age)} ago`;
}

// ---------------------------------------------------------------- a move, and how far it goes

/** The move that is under way, or the last one. */
export interface Trip {
  to: string | null;
  /** How far it had to go when it was first seen, in degrees. */
  far: number;
  over: boolean;
  /** Somebody has gone on to the camera's picture since it was over: that it came to nothing is no news any more. */
  left?: boolean;
}

/** What to keep in mind of a move: its last minute is short, and it was a long one all the same. */
export function trip(before: Trip | null, f: Facts): Trip | null {
  const { goto: g, target } = f.session ?? {};
  if (g == null) return null;
  const to = g.target_id ?? null;
  if (!moving(f)) return { ...(before?.to === to ? before : { to, far: Infinity }), over: true };
  if (before != null && before.to === to && !before.over) return before;
  const [at, end, from] = [tube(f), g.destination, stand(f)];
  const far =
    at != null && end != null
      ? separation(at.az, at.alt, end.az_deg, end.alt_deg)
      : from != null && target != null && to != null
        ? separation(from.ra, from.dec, target.ra_deg, target.dec_deg)
        : Infinity;
  return { to, far, over: false };
}

/** A move that ends before anybody has found the place on a map stays with the picture, in degrees. */
const NEAR = 2;
export const nearby = (t: Trip | null) => t != null && t.far < NEAR;
/** The last move came to nothing, and the tube still rolls to rest, or nobody has gone on from there. */
export const cutShort = (f: Facts, t: Trip | null) =>
  broken(f) && (t?.left !== true || f.session?.mount?.moving === true);

// ---------------------------------------------------------------- what is said and offered

/** Told to hold wherever it was pointing, or sent to a place that has no name, it is on no target. */
export function bare(v: Facts): boolean {
  const target = held(v);
  return target == null || target.id === "here" || framed(knownAs(v, target))?.of === null;
}

/** For photos as long as a camera takes here the Moon is far too bright. None is taken of it unless somebody asks for one. */
export const onMoon = (v: Facts) => knownAs(v, held(v)) === MOON;

/**
 * How far off the middle of a photo is what belongs there, in arcseconds. A spot that is only held is wherever the camera
 * looks, and of a photo without a match nobody can tell.
 */
export function off(v: Facts, photo: Taken | null): number | null {
  const target = held(v);
  const match = photo?.match;
  if (target == null || target.id === "here" || match == null || typeof match !== "object") return null;
  return 3600 * separation(match.ra_deg, match.dec_deg, target.ra_deg, target.dec_deg);
}
/** The same, where that is worth a word, or a move. */
export function beside(v: Facts, photo: Taken | null): number | null {
  const far = off(v, photo);
  return far != null && far > IN_IT ? far : null;
}

/** From this length on it is not for want of light that a photo shows no stars. */
const LONG_S = 10;

/** The next length that is worth another try: at least twice as long as this one, and one that the camera takes. */
export function longer(v: Facts, photo: Pick<Taken, "exposure">): number | null {
  const { camera, settings } = v.imaging ?? {};
  const at = Math.max(photo.exposure, (settings?.exposure_ms ?? 0) / 1000);
  const { min = 0, max = Infinity } = camera?.exposure_ms ?? {};
  return SECONDS.find((s) => s >= 2 * at - 0.01 && s * 1000 >= min && s * 1000 <= max) ?? null;
}

/** How long the camera may keep silent past the end of a photo. */
export const LATE_S = 20;
/** One that came to nothing is news for so long. */
const NEWS_S = 600;

/** It should have been heard of by now, or has said that it can't. */
function silent(v: Viewed): boolean {
  const { state, frame } = v.imaging ?? {};
  if (state != null && state !== "ready" && state !== "off") return true;
  const waiting = inFlight(v.imaging);
  if (waiting != null) return v.now > dueAt(waiting) + LATE_S;
  return frame?.state === "failed" && SINGLE.has(frame.purpose) && v.now - begun(frame) < NEWS_S;
}

/** Something else has the camera, and for longer than one photo. */
export const occupied = (v: Viewed) => busyWith(v) != null || running(v) != null || planning(v) != null;
/** A photo would only be turned down. */
export const taken = (v: Viewed) => silent(v) || occupied(v);

/** What has the camera, if it is not this page. */
function busyWith(v: Viewed): string | null {
  const set = taking(v);
  if (set != null) {
    const to = course(v)?.to;
    const what = set.kind === "dark" || set.state === "flat_darks" ? "Darks" : "Flats";
    return to != null ? `${what}, ${span(to - v.now)} left.` : `${takingWords(set)}.`;
  }
  if (focusing(v, false)) return "It is being focused.";
  if (collimating(v)) return "It is checking the collimation.";
  if (liningUp(v) != null) return "The finder is being lined up with it.";
  return v.imaging?.stack?.state === "stacking" ? "Its photos are being stacked, as asked for elsewhere." : null;
}

/** Where it points, for somebody who looks up: "In Orion, 41° up in the southeast." */
function whereabouts(v: Viewed, facing: boolean): string {
  const { pointing: at, track } = v.session ?? {};
  const sign =
    (track?.wanted && track.target?.id === "here" ? track.here?.constellation.name : undefined) ??
    v.live?.report.pointing?.constellation.name;
  const high = at?.alt_deg != null ? `${degrees(at.alt_deg)} up` : null;
  const way = high != null && facing && at?.az_deg != null ? ` in the ${compass(at.az_deg)}` : "";
  const words = [sign != null ? `In ${sign}` : null, high != null ? `${high}${way}` : null].filter(Boolean);
  return words.length > 0 ? `${words.join(", ")}.` : "";
}

const LOOK: Act = { deed: "frame.look", label: "New photo" };
const CHOOSE = { deed: "go.choose" as const };

/** `hint`: its line only says what can be done here, and makes way for any that says what comes. */
export type AimView = View & { hint?: boolean };

/** What there is to know of the photograph that would begin here. */
export interface How {
  /** It begins at once where the telescope stands, and centres nothing. */
  brief?: boolean;
  /** There is no time left for one, and why. */
  late?: "low" | "light" | null;
  /** The last photo's picture is not here yet. */
  loading?: boolean;
}

/** What the viewfinder says and offers. `busy`: what this page has under way. */
export function aimView(v: Viewed, dragged: Dragged | null, busy: string | null, how: How = {}): AimView {
  const { brief = false, late = null, loading = false } = how;
  const target = held(v);
  const track = v.session?.track;
  const spot = bare(v);
  const name = calledHere(v, target) || SPOT;
  const photo = photoOn(v, dragged);
  // A picture that was dragged there says nothing of where the telescope is now.
  const said = dragged?.sent != null && photo === dragged.photo ? null : photo;
  const at = target != null ? framed(exactly(target)) : null;
  const panel = panelAt(v, target);
  const isFramed = at?.of != null && panel == null;
  const shoot: Act =
    late != null
      ? { ...CHOOSE, label: "Another target" }
      : target == null || target.id === "here"
        ? { deed: "frame.spot", label: "Photograph this spot" }
        : { deed: "run.start", label: `Photograph ${name}` };

  if (busy === "frame.move") return { title: "Moving it there", tone: "busy", more: [] };
  if (busy === "frame.middle") return { title: `Centring ${name}`, tone: "busy", more: [] };
  if (loose(dragged, photo))
    return {
      title: "Like this?",
      tone: "plain",
      main: { deed: "frame.move", label: "Move it there" },
      more: [{ deed: "frame.back", label: "Put it back" }],
    };
  const far = beside(v, said);
  const push = pushed(track?.push, spot ? "" : name, v);
  // The next photo is on show before it is known where that one points. Pushed by hand, it is brought nowhere any more.
  const last = push == null && v.aiming?.bring ? (far ?? v.aiming.far) : null;
  if (last != null)
    return {
      title: isFramed ? "Moving it there" : `Centring ${name}`,
      line: `${apart(last)} off.`,
      tone: "busy",
      main: shoot,
      more: [],
    };
  if (moving(v) || cutShort(v, v.trip)) return moveView(v);
  if (silent(v)) return mute(v);
  const has = busyWith(v);
  if (has != null) return aligning(v) ?? { title: "The camera is busy", line: has, tone: "busy", more: [] };
  if (step(v, "first_solve")?.note === "Push-to only")
    return {
      title: "Pointed by hand",
      line: `${whereabouts(v, false)} The stars drift through.`.trim(),
      tone: "plain",
      main: coming(v) ? undefined : LOOK,
      more: [{ ...CHOOSE, label: "Another target" }],
    };
  if (push != null && track?.push?.state === "moving") return { ...push, tone: "busy", more: [] };
  if (push != null) {
    const here: Act = { deed: "frame.spot", label: "Photograph this spot" };
    return spot
      ? { ...push, tone: "plain", main: here, more: [LOOK] }
      : { ...push, tone: "plain", main: { deed: "track.back", label: `Back to ${name}` }, more: [LOOK, here] };
  }
  if (track?.wanted && track.state === "keyhole_wait") return { ...overhead(spot ? "" : name), tone: "busy", more: [] };
  // Told to follow what it never got to, it holds nothing.
  if (!track?.wanted || broken(v)) return adrift(v, target, spot ? "" : name);
  if (track.state !== "tracking" && !landed(v))
    return { title: `Finding ${name} again`, line: "Hands off the tube for a moment.", tone: "busy", more: [] };
  const off = movedOff(spot ? "" : name, v);
  if (off != null)
    return { ...off, tone: "plain", main: { deed: "track.back", label: `Back to ${name}` }, more: [LOOK] };
  if (onMoon(v))
    return {
      title: "On the Moon",
      line: "It is too bright for photos this long.",
      tone: "plain",
      main: { ...CHOOSE, label: "Another target" },
      more: [centreAgain],
    };
  if (late != null)
    return {
      title: `On ${panel ?? name}`,
      line: overFor(late),
      tone: "plain",
      main: shoot,
      more: coming(v) ? [] : [LOOK],
    };
  // With another one on its way, what was wrong with this one is no news.
  if (said?.match === "none" && !coming(v)) return starless(v, said, shoot);
  if (spot)
    return { title: `On ${name}`, line: whereabouts(v, true), hint: true, tone: "good", main: shoot, more: [LOOK] };

  const soon = loading || coming(v) || (said != null && said.match == null && matchable(v.imaging, said));
  if (isFramed)
    return {
      title: `${name}, as you framed it`,
      line:
        far != null
          ? `${apart(far)} off. ${brief ? "You can drag it back." : "A photograph puts that right."}`
          : undefined,
      tone: "good",
      main: shoot,
      more: [LOOK, { deed: "frame.middle", label: "Middle again" }],
    };
  const title = `On ${panel ?? name}`;
  if (loading || said?.match == null || said.match === "none")
    return {
      title,
      line: soon ? "In a moment you can drag the picture." : "Take a new photo to frame it.",
      hint: true,
      tone: "good",
      main: shoot,
      more: soon && !loading ? [] : [LOOK],
    };
  return {
    title,
    line:
      said.match === "untold"
        ? "This photo couldn't be matched, so it can't be dragged."
        : far != null
          ? `${apart(far)} off the middle. ${brief ? "You can drag it there." : "A photograph centres it."}`
          : "Drag the picture to frame it.",
    hint: far == null,
    tone: "good",
    main: shoot,
    more: [LOOK],
  };
}

/** It has just come to stand on what it was sent to, and takes hold of it. That is part of arriving. */
const landed = (v: Viewed) => {
  const { goto: g, target, track } = v.session ?? {};
  return (
    track?.state === "armed" && (track.target?.id === "here" || (g?.state === "done" && g.target_id === target?.id))
  );
};

/** One panel of the mosaic on tonight's list, where the telescope is on that: nobody has framed it. */
function panelAt(v: Viewed, target: Target | null | undefined): string | null {
  const i = v.plan?.items.findIndex((it) => it.panel != null && target != null && it.name === exactly(target)) ?? -1;
  return i >= 0 ? nameOf(v.plan!, i) : null;
}

/** The camera doesn't answer, and what might help. Without the telescope's computer nothing else can answer either. */
function mute(v: Viewed): View {
  if (homeless(v))
    return {
      title: "No telescope yet",
      line: "First the page needs its computer's address.",
      tone: "plain",
      main: { deed: "go.start", label: "Connect it" },
      more: [],
    };
  const all = silence(v);
  const driver = gear(v).find((g) => g.state === "down" && g.key === "indi");
  return {
    title: all?.title ?? (driver != null ? `${driver.name} not answering` : "The camera is silent"),
    line: (all ?? driver)?.help ?? "Check its USB cable and its 12 V.",
    tone: "warn",
    main: { ...LOOK, label: "Try again" },
    more: [],
  };
}

/** Nothing holds the sky still. It was let go of what it was on, or it has only stopped somewhere. */
function adrift(v: Viewed, target: Target | null | undefined, name: string): View {
  const { track, pointing } = v.session ?? {};
  const last = track?.ended_reason != null ? track.target : undefined;
  // Beside it, where somebody had framed it, it followed the same one.
  const followed = last != null && target != null && itself(exactly(last)) === itself(exactly(target));
  if (last?.id === "here" || broken(v) || (!followed && !arrived(v)))
    return {
      title: "Standing still",
      line: "The stars drift through the picture.",
      tone: "plain",
      main: { deed: "frame.hold", label: "Hold this spot" },
      more: [LOOK],
    };
  const far =
    target != null && pointing != null
      ? separation(target.ra_deg, target.dec_deg, pointing.ra_deg, pointing.dec_deg)
      : undefined;
  const why = track?.ended_reason;
  return {
    ...letGo(name, track, far),
    tone: "warn",
    main:
      why === "too_low" || why === "sun_up"
        ? { ...CHOOSE, label: "Choose a target" }
        : { deed: "move.again", label: `Go to ${name || SPOT}` },
    more: [],
  };
}

/** A photo whose stars match nothing. A photograph needs matched ones as well, so its button is the small one here. */
function starless(v: Viewed, photo: Taken, shoot: Act): View {
  const more: Act[] = [{ ...shoot, label: "Photograph anyway" }];
  // The finder's own stars are lost as well.
  if (lost(v))
    return { title: "No stars in this photo", line: "Cloud, or dew on the glass?", tone: "warn", main: LOOK, more };
  const few = { title: "Too few stars in this photo", tone: "warn" as const, more };
  if (!focused(v))
    return {
      ...few,
      line: "The camera hasn't been focused tonight.",
      main: { deed: "focus.start", label: "Focus" },
    };
  const next = photo.exposure < LONG_S ? longer(v, photo) : null;
  if (next != null)
    return {
      ...few,
      line: "Longer ones show more of them.",
      main: { deed: "frame.longer", label: `Take ${next} s photos` },
    };
  return {
    title: "Sharp photos that match nothing",
    line: "Was the finder off, or knocked?",
    tone: "warn",
    main: LOOK,
    more: [...more, { deed: "finderline.start", label: "Line up the finder" }],
  };
}

/**
 * Where a photograph would point that is begun just as the telescope stands: at what the photo on show has in its middle,
 * if that was taken since it has followed the sky, and else at what the finder makes of it.
 */
export function spotOf(v: Viewed): Spot | null {
  const { track, pointing, motion } = v.session ?? {};
  const photo = photoOn(v, null);
  if (photo?.match != null && typeof photo.match === "object" && photo.began >= (motion?.since ?? Infinity))
    return photo.match;
  if (track?.push?.state === "following") return track.push;
  return (track?.target?.id === "here" ? track.here : null) ?? pointing ?? null;
}

/**
 * The picture goes with a finger: the telescope turns with the sky, and where this photo points is known. `busy`: not once
 * something has been asked for, a photograph above all. That begins as soon as the camera is free, framed as it is.
 */
export function drags(v: Viewed, photo: Taken | null, busy: string | null): photo is Taken & { match: Match } {
  const { track } = v.session ?? {};
  const steady = track?.wanted === true && track.state === "tracking" && track.push?.state !== "moving" && !moving(v);
  return busy == null && steady && photo?.match != null && typeof photo.match === "object";
}
