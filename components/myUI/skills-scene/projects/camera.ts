import { MathUtils } from "three";
import type { Journey } from "../path";
import { PROJECTS } from "./data";

export const GALLERY_Z = -352;
export const PORTAL_Z = GALLERY_Z - 28;
const LAST = PROJECTS.length - 1;
export const ss = (x: number, a: number, b: number) => MathUtils.smootherstep(x, a, b);

/** Which project is in front (fractional while rotating). Pure function of r. */
export function focusAt(r: number) {
  if (r < 0.14) return -2.5 * (1 - ss(r, 0.04, 0.14));
  const s = MathUtils.clamp((r - 0.14) / 0.65, 0, 1) * (LAST + 0.4);
  const k = Math.floor(s);
  const f = k >= LAST ? LAST : k + ss(s - k, 0.18, 0.82); // rests on every project
  return f + 2.2 * ss(r, 0.8, 0.86); // the last one leaves
}

/** Starts from the Timeline's final pose, so r = 0 changes nothing. */
export function applyProjects(r: number, J: Journey) {
  if (r <= 0) return;
  const z = MathUtils.lerp(J.pos.z, GALLERY_Z, ss(r, 0, 0.13)) - 52 * ss(r, 0.85, 0.985); // always forward: through the portal
  J.pos.z = z;
  J.fov += 9 * Math.sin(Math.PI * ss(r, 0.85, 0.985));
  J.look.set(J.pos.x, J.look.y, z - 16);
}
