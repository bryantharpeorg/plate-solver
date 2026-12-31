// The collimation check. The latest photo of the ring lies in the window, with a mark where the main mirror's axis
// meets it, and below it one line says what the hands are to do.
import type { CollimationRun, ImagingCameraInfo } from "../api";
import { collimateView, collimation } from "../collimate";
import type { Night } from "../console";
import { flat, tidy, type Box } from "../look/edge";
import type { Slots } from "../look/Frame";
import { footOf, onto, Photo, whole } from "../look/Photo";
import { FinderView, LiveSince } from "../parts/Finder";
import { getUi } from "../ui";

export function collimateSlots(n: Night): Slots {
  const check = collimation(n);
  const run = check != null && check.state !== "idle" ? check : null;
  const camera = n.imaging?.camera;
  const shot = run?.state === "running" && run.frame_id != null && camera != null;
  const view = collimateView(n);
  return {
    scene: shot ? "whole" : "finder",
    turn: "you",
    // While it runs the picture is what counts, beside a title and a line.
    sheet: run?.state === "running" ? "low" : undefined,
    bare: true,
    view,
    picture: (box) =>
      shot ? (
        <>
          <Photo
            src={`/api/imaging/frames/${run.frame_id}/preview.jpg`}
            alt="The camera's last photo"
            place={whole(box, getUi().upright)}
            round={footOf(box, flat)}
          />
          <Axis box={box} camera={camera} run={run} />
        </>
      ) : (
        <FinderView box={box} />
      ),
    caption: shot ? <span>The camera's last photo</span> : <LiveSince n={n} />,
    work: view.main?.deed === "collimate.start" && (
      <div className="tips">
        <p>Put the star about 100 m away, level with the telescope if you can.</p>
        <p>Turn the focuser until the star is a wide ring, on either side of sharp. You may need an extension tube.</p>
      </div>
    ),
  };
}

/**
 * A circle in the middle of the photo, within which the mirror's axis is good, and a dot where the axis is. A dot that
 * would lie outside the photo stands at its edge.
 */
function Axis({ box, camera, run }: { box: Box; camera: ImagingCameraInfo; run: CollimationRun }) {
  const { width: w, height: h, pixel_um } = camera;
  const at = whole(box, getUi().upright)(w, h);
  const pixels = (mm: number) => (mm * 1000) / pixel_um;
  const [x, y] = onto(at, w / 2, h / 2);
  const within = (v: number, size: number) => Math.min(size, Math.max(0, v));
  const dot =
    run.axis == null
      ? null
      : onto(at, within(w / 2 + pixels(run.axis.x_mm), w), within(h / 2 + pixels(run.axis.y_mm), h));
  return (
    <svg className="spots" viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
      <circle
        className="corner"
        data-mark="middle"
        cx={tidy(x)}
        cy={tidy(y)}
        r={tidy(pixels(run.good_within_mm) * at.s)}
      />
      {dot != null && (
        <>
          <line className="fine" x1={tidy(x)} y1={tidy(y)} x2={tidy(dot[0])} y2={tidy(dot[1])} />
          <circle className="now" data-mark="axis" cx={tidy(dot[0])} cy={tidy(dot[1])} r={6} />
        </>
      )}
    </svg>
  );
}
