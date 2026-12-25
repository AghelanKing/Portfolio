/**
 * The code world: a deterministic set of tokens with PERSISTENT world-space positions distributed along
 * and around the whole camera route. Nothing here depends on the camera at runtime.
 *
 * For each token we pick a viewpoint on the route and a place inside the view cone ahead of it
 * (depth 18–160, spread proportional to depth). Seen from the route the tokens therefore fill the
 * frame at every depth, while in world terms they are ordinary fixed objects the camera approaches and passes.
 * Tokens keep clear of the route itself and of the line of sight to every logo.
 *
 * The route is sampled ONCE into flat position/tangent tables. Token placement and clearance tests read
 * those tables with plain arithmetic (no per-token curve calls, no per-check allocations).
 */
import { MathUtils, Vector3 } from "three";
import { END_CAM, EXTRA_CENTER, TECHS } from "./config";
import { ARC_TOTAL, pointAtU, tangentAtU } from "./path";
import { pickToken } from "./atlas";
import { mulberry32 } from "./rng";

export interface World {
  count: number;
  pos: Float32Array;
  face: Float32Array;
  drift: Float32Array;
  size: Float32Array;
  /** deterministic per-token brightness (0.38–1.0) so some tokens are brighter than others */
  bright: Float32Array;
  cell: Int32Array;
  posV: Vector3[];
  driftV: Vector3[];
}

const UP = new Vector3(0, 1, 0);
const RUNOUT = 0.5; // the world keeps going 50% of the route length past the finale
const SAMPLE_N = 320; // reusable route samples
const CLEAR2 = 9 * 9; // token stays this far from the camera route
const SIGHT_CLEAR2 = 9 * 9; // ... and from every camera → logo sight line
const LOGO_CLEAR2 = 18 * 18; // ... and from every logo centre

/* Precomputed once per session: route position + tangent in flat arrays. */
const ROUTE = (() => {
  const pos = new Float32Array((SAMPLE_N + 1) * 3);
  const tan = new Float32Array((SAMPLE_N + 1) * 3);
  const p = new Vector3();
  const t = new Vector3();
  for (let k = 0; k <= SAMPLE_N; k++) {
    const u = k / SAMPLE_N;
    pointAtU(u, p);
    tangentAtU(u, t);
    const k3 = k * 3;
    pos[k3] = p.x;
    pos[k3 + 1] = p.y;
    pos[k3 + 2] = p.z;
    tan[k3] = t.x;
    tan[k3 + 1] = t.y;
    tan[k3 + 2] = t.z;
  }
  return { pos, tan };
})();

/* Camera → logo sight segments that must stay clear of tokens (station cameras + the finale). */
const SIGHTS = (() => {
  const list: number[][] = TECHS.map((t) => [...t.cam, ...t.logo]);
  list.push([...END_CAM, ...EXTRA_CENTER]);
  return { data: Float32Array.from(list.flat()), n: list.length };
})();

function segDist2(px: number, py: number, pz: number, o: number): number {
  const d = SIGHTS.data;
  const ax = d[o], ay = d[o + 1], az = d[o + 2];
  const abx = d[o + 3] - ax, aby = d[o + 4] - ay, abz = d[o + 5] - az;
  const l2 = abx * abx + aby * aby + abz * abz;
  const t = l2 > 0 ? MathUtils.clamp(((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / l2, 0, 1) : 0;
  const dx = px - (ax + abx * t);
  const dy = py - (ay + aby * t);
  const dz = pz - (az + abz * t);
  return dx * dx + dy * dy + dz * dz;
}

export function buildWorld(count: number, mobile: boolean): World {
  const rnd = mulberry32(2025);
  const tanH = Math.tan(MathUtils.degToRad(mobile ? 61 : 55) / 2);
  const aspect = mobile ? 1.15 : 1.78;
  const SPREAD = 2.3; // how much wider than the frame tokens are spread (most are off-screen at any time)

  const w: World = {
    count,
    pos: new Float32Array(count * 3),
    face: new Float32Array(count * 3),
    drift: new Float32Array(count * 3),
    size: new Float32Array(count),
    bright: new Float32Array(count),
    cell: new Int32Array(count),
    posV: [],
    driftV: [],
  };

  const rpos = ROUTE.pos;
  const rtan = ROUTE.tan;
  const sight = SIGHTS;

  const pv = new Vector3();
  const T = new Vector3();
  const Rv = new Vector3();
  const Uv = new Vector3();
  const pos = new Vector3();
  const face = new Vector3();
  const side = new Vector3();
  const drift = new Vector3();

  for (let i = 0; i < count; i++) {
    // stratified along the route (plus a run-out beyond its end) → even coverage of the whole journey
    const vv = ((i + rnd()) / count) * (1 + RUNOUT);
    const v = Math.min(vv, 1);

    // sample the reusable route table (linear interpolation between two adjacent samples)
    const f = v * SAMPLE_N;
    const k0 = Math.min(SAMPLE_N - 1, Math.floor(f));
    const ft = f - k0;
    const a3 = k0 * 3;
    const b3 = a3 + 3;
    pv.set(
      rpos[a3] + (rpos[b3] - rpos[a3]) * ft,
      rpos[a3 + 1] + (rpos[b3 + 1] - rpos[a3 + 1]) * ft,
      rpos[a3 + 2] + (rpos[b3 + 2] - rpos[a3 + 2]) * ft,
    );
    T.set(
      rtan[a3] + (rtan[b3] - rtan[a3]) * ft,
      rtan[a3 + 1] + (rtan[b3 + 1] - rtan[a3 + 1]) * ft,
      rtan[a3 + 2] + (rtan[b3 + 2] - rtan[a3 + 2]) * ft,
    ).normalize();
    if (vv > 1) pv.addScaledVector(T, (vv - 1) * ARC_TOTAL);
    Rv.crossVectors(T, UP).normalize();
    Uv.crossVectors(Rv, T).normalize();

    let d = 0;
    for (let tries = 0; tries < 40; tries++) {
      d = 18 + 140 * Math.pow(rnd(), 0.7);
      let lx = (rnd() * 2 - 1) * tanH * aspect * SPREAD * d;
      let ly = (rnd() * 2 - 1) * tanH * SPREAD * d;
      const r = Math.hypot(lx, ly);
      const k = r < 10 ? 10 / Math.max(r, 1e-3) : r > 130 ? 130 / r : 1; // hollow core, bounded volume
      lx *= k;
      ly *= k;
      pos.copy(pv).addScaledVector(T, d).addScaledVector(Rv, lx).addScaledVector(Uv, ly);
      const px = pos.x, py = pos.y, pz = pos.z;

      // clear of the route (reuses the precomputed table, squared distance, no allocations)
      let ok = true;
      for (let j = 0; j <= SAMPLE_N; j++) {
        const j3 = j * 3;
        const dx = px - rpos[j3], dy = py - rpos[j3 + 1], dz = pz - rpos[j3 + 2];
        if (dx * dx + dy * dy + dz * dz < CLEAR2) {
          ok = false;
          break;
        }
      }
      // clear of every camera → logo sight line and logo centre
      for (let sIdx = 0; ok && sIdx < sight.n; sIdx++) {
        const o = sIdx * 6;
        if (segDist2(px, py, pz, o) < SIGHT_CLEAR2) {
          ok = false;
        } else {
          const ex = px - sight.data[o + 3], ey = py - sight.data[o + 4], ez = pz - sight.data[o + 5];
          if (ex * ex + ey * ey + ez * ez < LOGO_CLEAR2) ok = false;
        }
      }
      if (ok) break;
    }

    // face the viewpoint on the route and the oncoming direction, with a small fixed yaw/pitch (stays readable)
    face.copy(pv).sub(pos).normalize().multiplyScalar(0.65).addScaledVector(T, -0.35).normalize();
    face.applyAxisAngle(UP, (rnd() - 0.5) * 0.7);
    side.crossVectors(UP, face).normalize();
    face.applyAxisAngle(side, (rnd() - 0.5) * 0.35);

    drift.copy(T).multiplyScalar(-(0.04 + 0.12 * rnd())); // per unit of distance travelled

    const i3 = i * 3;
    w.pos[i3] = pos.x;
    w.pos[i3 + 1] = pos.y;
    w.pos[i3 + 2] = pos.z;
    w.face[i3] = face.x;
    w.face[i3 + 1] = face.y;
    w.face[i3 + 2] = face.z;
    w.drift[i3] = drift.x;
    w.drift[i3 + 1] = drift.y;
    w.drift[i3 + 2] = drift.z;
    w.size[i] = (0.85 + 1.2 * Math.pow(rnd(), 1.5)) * (0.9 + 0.0075 * d);
    w.cell[i] = pickToken(rnd());
    w.bright[i] = 0.38 + 0.62 * Math.pow(rnd(), 1.6);
    w.posV.push(pos.clone());
    w.driftV.push(drift.clone());
  }
  return w;
}
