// The Moon as it looks tonight: the part of it that the Sun lights, and the dark plains there that people call seas.
import type { Phase } from "./sights";

const RAD = Math.PI / 180;

/** The seas, in degrees on the Moon: how far each lies east and north of its middle, and how far it reaches. */
// prettier-ignore
const SEAS: [east: number, north: number, across: number, up: number][] = [
  [-16, 33, 25, 22], [18, 27, 16, 15], [30, 9, 21, 16], [59, 17, 11, 9], [49, -5, 14, 18], [35, -15, 10, 9],
  [-17, -19, 18, 15], [-39, -24, 11, 10], [-52, 20, 22, 34], [-34, 2, 24, 18], [4, 13, 12, 9], [0, 57, 40, 6],
];

/** Draws it with its middle at the canvas's own, `r` pixels from there to its rim, north up and east left. */
export function drawMoon(ctx: CanvasRenderingContext2D, r: number, { lit, side, north }: Phase, colour: string) {
  ctx.save();
  ctx.fillStyle = colour;
  // What the Sun leaves dark still shows a little.
  ctx.globalAlpha = 0.1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 2 * Math.PI);
  ctx.fill();
  // The bright rim, then back along the edge of the light. That is a circle seen from the side, and it bulges into the
  // dark half when more than half is lit.
  ctx.rotate(-side * RAD);
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 2 * Math.PI);
  ctx.ellipse(0, 0, r, r * Math.abs(1 - 2 * lit), 0, 0, Math.PI, lit < 0.5);
  // Dimmer than it is: on this page nothing may dazzle.
  ctx.globalAlpha = 0.66;
  ctx.fill();
  ctx.clip();
  ctx.rotate((side - north) * RAD);
  ctx.globalAlpha = 0.42;
  for (const [east, north, across, up] of SEAS) {
    ctx.save();
    // On a ball, what is toward the rim is seen from the side, and looks narrower. The Moon's own east is to our right.
    ctx.translate(r * Math.sin(east * RAD) * Math.cos(north * RAD), -r * Math.sin(north * RAD));
    ctx.scale(r * across * RAD * Math.cos(east * RAD), r * up * RAD * Math.cos(north * RAD));
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shade.addColorStop(0.35, "#000");
    shade.addColorStop(1, "transparent");
    ctx.fillStyle = shade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.restore();
}
