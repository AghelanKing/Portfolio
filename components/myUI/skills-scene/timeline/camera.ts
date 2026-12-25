import { MathUtils } from "three";
import { END_CAM } from "../config";
import type { Journey } from "../path";
import { GAP, MILESTONES, PATH_Z } from "./data";

/** Camera stops: the "My Journey" title, then every milestone. */
export const INTRO_X = -24;
const STOPS = [INTRO_X, ...MILESTONES.map((_, i) => i * GAP)];
const DIST = 24;

/** Pure function of q, so reverse scrolling is exact. */
/** 0..1, how far the old Skills code should step back so the Timeline reads clearly. */
export const timelineDim = { v: 0 };

export function applyTimeline(q: number, J: Journey) {
  timelineDim.v = MathUtils.smoothstep(q, 0, 0.14);
  if (q <= 0) return;
  const a = MathUtils.smootherstep(q, 0, 0.16);
  const s = MathUtils.clamp((q - 0.28) / 0.69, 0, 1) * (STOPS.length - 1);
  const k = Math.min(STOPS.length - 2, Math.floor(s));
  const f = s - k;
  const e = MathUtils.smootherstep(f, 0.12, 0.88); // rests on every milestone
  const x = MathUtils.lerp(STOPS[k], STOPS[k + 1], e);
  const travel = Math.sin(Math.PI * f); // 0 at a stop, 1 between stops
  J.pos.set(
    MathUtils.lerp(END_CAM[0], x, a),
    MathUtils.lerp(END_CAM[1], travel * 0.6, a),
    MathUtils.lerp(END_CAM[2], PATH_Z + DIST + travel * 4, a), // pulls back while travelling
  );
  J.look.set(J.pos.x + travel * 2.2 * a, J.pos.y * 0.4, J.pos.z - 16); // slight turn reveals depth
  J.up.set(0, 1, 0);
  J.form *= 1 - MathUtils.smoothstep(q, 0, 0.09);
}
