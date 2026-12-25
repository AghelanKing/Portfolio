/**
 * The camera journey as a pure function of scroll progress.
 *
 *   sampleJourney(t, entry, aspect, mobile, out)
 *
 * No timelines, no autoplay: the same `t` always yields the same camera, code-train
 * frame and active station. That is what makes reverse scrolling exact.
 */
import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import {
  BASE_FOV, END_CAM, END_T, EXTRA_CENTER, EXTRA_WINDOW, GATE, GATE_T, LOGO_SIZE, MIDS, PASS, START, TECHS,
  type V3,
} from "./config";

const UP = new Vector3(0, 1, 0);
const v3 = (a: V3) => new Vector3(a[0], a[1], a[2]);
const sm = (x: number, a: number, b: number) => MathUtils.smoothstep(x, a, b);

/* ---------------- keys: time (scroll) ↔ control point ---------------- */
interface Key {
  t: number;
  p: Vector3;
  slow: number; // 1 = nominal speed, <1 = dwell, 0 = come to rest
}
const keys: Key[] = [
  { t: 0, p: v3(START), slow: 0.8 },
  { t: GATE_T, p: v3(GATE), slow: 1.25 },
];
export const STATION_KEY: number[] = [];
TECHS.forEach((tech, i) => {
  STATION_KEY.push(keys.length);
  keys.push({ t: PASS[i], p: v3(tech.cam), slow: 0.42 });
  const t = i < TECHS.length - 1 ? (PASS[i] + PASS[i + 1]) / 2 : PASS[i] + 0.055;
  keys.push({ t, p: v3(MIDS[i]), slow: 1 });
});
keys.push({ t: END_T, p: v3(END_CAM), slow: 0 });

export const PATH_N = keys.length;
const T = keys.map((k) => k.t);
const secant = T.slice(0, -1).map((t, i) => 1 / (T[i + 1] - t));
const slope = keys.map((k, i) => {
  const s = i === 0 ? secant[0] : i === PATH_N - 1 ? secant[PATH_N - 2] : (secant[i - 1] + secant[i]) / 2;
  const lim = 3 * Math.min(i > 0 ? secant[i - 1] : Infinity, i < PATH_N - 1 ? secant[i] : Infinity);
  return Math.min(k.slow * s, lim * 0.95); // monotone Hermite → the camera never moves backwards
});

/** scroll progress → curve parameter (in "control point" units, 0..PATH_N-1) */
export function paramAt(t: number): number {
  if (t <= T[0]) return 0;
  if (t >= T[PATH_N - 1]) return PATH_N - 1;
  let k = 0;
  while (k < PATH_N - 2 && t >= T[k + 1]) k++;
  const dt = T[k + 1] - T[k];
  const s = (t - T[k]) / dt;
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    (2 * s3 - 3 * s2 + 1) * k +
    (s3 - 2 * s2 + s) * dt * slope[k] +
    (-2 * s3 + 3 * s2) * (k + 1) +
    (s3 - s2) * dt * slope[k + 1]
  );
}

export const curve = new CatmullRomCurve3(keys.map((k) => k.p), false, "centripetal");

export function pointAtP(P: number, out: Vector3): Vector3 {
  return curve.getPoint(MathUtils.clamp(P / (PATH_N - 1), 0, 1), out);
}
/** arc-length parameterised access (u = 0..1 along the whole route) */
export function pointAtU(u: number, out: Vector3): Vector3 {
  return curve.getPointAt(MathUtils.clamp(u, 0, 1), out);
}
export function tangentAtU(u: number, out: Vector3): Vector3 {
  return curve.getTangentAt(MathUtils.clamp(u, 0, 1), out);
}
const _ta = new Vector3();
const _tb = new Vector3();
export function tangentAtP(P: number, out: Vector3): Vector3 {
  const e = 0.03;
  pointAtP(MathUtils.clamp(P + e, 0, PATH_N - 1), _ta);
  pointAtP(MathUtils.clamp(P - e, 0, PATH_N - 1), _tb);
  return out.subVectors(_ta, _tb).normalize();
}

/* distance travelled along the path (drives the speed of the code train) */
const ARC_STEPS = 1200;
const arc = new Float32Array(ARC_STEPS + 1);
{
  const a = new Vector3();
  const b = new Vector3();
  pointAtP(0, a);
  for (let i = 1; i <= ARC_STEPS; i++) {
    pointAtP((i / ARC_STEPS) * (PATH_N - 1), b);
    arc[i] = arc[i - 1] + a.distanceTo(b);
    a.copy(b);
  }
}
export const ARC_TOTAL = arc[ARC_STEPS];
export function arcAt(P: number): number {
  const f = MathUtils.clamp(P / (PATH_N - 1), 0, 1) * ARC_STEPS;
  const i = Math.min(ARC_STEPS - 1, Math.floor(f));
  return arc[i] + (arc[i + 1] - arc[i]) * (f - i);
}

/* ---------------- station frames (logo planes) ---------------- */
export interface Frame {
  c: Vector3;
  r: Vector3;
  u: Vector3;
  n: Vector3;
}
function makeFrame(c: Vector3, from: Vector3, roll: number): Frame {
  const n = new Vector3().subVectors(from, c).normalize();
  const r = new Vector3().crossVectors(UP, n).normalize();
  const u = new Vector3().crossVectors(n, r).normalize();
  const cs = Math.cos(roll);
  const sn = Math.sin(roll);
  return {
    c,
    n,
    r: r.clone().multiplyScalar(cs).addScaledVector(u, sn),
    u: u.clone().multiplyScalar(cs).addScaledVector(r, -sn),
  };
}
export const FRAMES: Frame[] = [
  ...TECHS.map((t) => makeFrame(v3(t.logo), v3(t.cam), t.roll)),
  makeFrame(v3(EXTRA_CENTER), v3(END_CAM), 0),
];
export const EXTRA_INDEX = TECHS.length; // 6

/* ---------------- journey state ---------------- */
export interface Journey {
  t: number;
  entry: number;
  P: number;
  arc: number;
  fov: number;
  pos: Vector3;
  look: Vector3;
  up: Vector3;
  tangent: Vector3;
  camR: Vector3;
  camU: Vector3;
  camF: Vector3;
  trainN: Vector3;
  trainB: Vector3;
  /** -1 none, 0..5 main stations, 6 = toolbox */
  station: number;
  /** 0..1, how far the active formation is assembled */
  form: number;
  stC: Vector3;
  stR: Vector3;
  stU: Vector3;
  stN: Vector3;
  stScale: number;
}
export function createJourney(): Journey {
  return {
    t: 0, entry: 0, P: 0, arc: 0, fov: BASE_FOV,
    pos: new Vector3(), look: new Vector3(), up: new Vector3(0, 1, 0), tangent: new Vector3(0, 0, -1),
    camR: new Vector3(1, 0, 0), camU: new Vector3(0, 1, 0), camF: new Vector3(0, 0, -1),
    trainN: new Vector3(1, 0, 0), trainB: new Vector3(0, 1, 0),
    station: -1, form: 0,
    stC: new Vector3(), stR: new Vector3(1, 0, 0), stU: new Vector3(0, 1, 0), stN: new Vector3(0, 0, 1),
    stScale: LOGO_SIZE,
  };
}

const START_T = new Vector3();
tangentAtP(0, START_T);
const PREROLL = 16;
const DOLLY = 1.8;
const CE = v3(EXTRA_CENTER);
const EXTRA_DIST = CE.distanceTo(v3(END_CAM));

const _d = new Vector3();
const _r = new Vector3();
const _tgt = new Vector3();
const _t2 = new Vector3();
const _x = new Vector3();

const bump = (t: number, p: number) => sm(t, p - 0.08, p - 0.03) * (1 - sm(t, p + 0.03, p + 0.08));

export function sampleJourney(t: number, entry: number, aspect: number, mobile: boolean, J: Journey): Journey {
  const P = paramAt(t);
  J.t = t;
  J.entry = entry;
  J.P = P;

  const baseFov = mobile ? BASE_FOV + 6 : BASE_FOV;
  J.fov = baseFov;
  const tanH = Math.tan(MathUtils.degToRad(J.fov) / 2);

  pointAtP(P, J.pos);
  tangentAtP(P, J.tangent);
  const pre = (1 - MathUtils.clamp(entry, 0, 1)) * PREROLL; // About → Skills: we arrive from behind the start
  J.pos.addScaledVector(START_T, -pre);
  J.arc = arcAt(P) - pre;

  // look-ahead along the path
  pointAtP(P + 0.75, J.look);

  // station influence: dolly in, aim the camera so the logo sits opposite its caption
  let roll = 0;
  for (let i = 0; i < TECHS.length; i++) {
    const w = bump(t, PASS[i]);
    if (w < 0.001) continue;
    const f = FRAMES[i];
    _d.subVectors(f.c, J.pos);
    const dist = _d.length();
    _d.divideScalar(dist);
    J.pos.addScaledVector(_d, w * DOLLY);
    const H = 2 * dist * tanH;
    _tgt.copy(f.c);
    if (aspect > 1.25) {
      _r.crossVectors(_d, UP).normalize();
      _tgt.addScaledVector(_r, (TECHS[i].side === "left" ? 1 : -1) * 0.2 * H * aspect);
    } else {
      _tgt.addScaledVector(UP, -0.17 * H); // portrait: logo sits above the caption
    }
    J.look.lerp(_tgt, w);
    roll += TECHS[i].roll * w;
  }

  // finale: settle, looking straight at the toolbox
  const we = sm(t, 0.78, 0.87);
  if (we > 0) J.look.lerp(CE, we);

  // bank into turns
  tangentAtP(P + 0.5, _t2);
  const bank = _x.crossVectors(J.tangent, _t2).y;
  roll += -MathUtils.clamp(bank * 4, -0.35, 0.35) * (1 - we);
  roll *= 1 - we;

  // camera basis
  J.camF.subVectors(J.look, J.pos).normalize();
  J.up.copy(UP).applyAxisAngle(J.camF, roll);
  J.camR.crossVectors(J.camF, J.up).normalize();
  J.camU.crossVectors(J.camR, J.camF).normalize();

  // code-train frame follows the path tangent (not the look direction) so it never swings sideways
  J.trainN.crossVectors(UP, J.tangent).normalize();
  J.trainB.crossVectors(J.tangent, J.trainN).normalize();

  // which formation is alive, and how complete is it
  J.station = -1;
  J.form = 0;
  for (let i = 0; i < TECHS.length; i++) {
    const p = PASS[i];
    const f = sm(t, p - 0.065, p - 0.03) * (1 - sm(t, p + 0.03, p + 0.055));
    if (f > 0.0005) {
      J.station = i;
      J.form = f;
      break;
    }
  }
  const ex = sm(t, EXTRA_WINDOW[0], EXTRA_WINDOW[1]);
  if (J.station < 0 && ex > 0.0005) {
    J.station = EXTRA_INDEX;
    J.form = ex;
  }
  if (J.station >= 0) {
    const fr = FRAMES[J.station];
    J.stC.copy(fr.c);
    J.stR.copy(fr.r);
    J.stU.copy(fr.u);
    J.stN.copy(fr.n);
    J.stScale =
      J.station === EXTRA_INDEX
        ? 2 * EXTRA_DIST * Math.tan(MathUtils.degToRad(baseFov) / 2) * aspect // 1 local unit = viewport width
        : LOGO_SIZE * MathUtils.clamp(aspect / 1.1, 0.55, 1);
  }
  return J;
}
