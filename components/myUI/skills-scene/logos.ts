/**
 * Logo silhouettes → lines of real code.
 *
 * Outlines come from the official vector paths in `react-icons`. Each path is rasterised to a mask
 * (so counters / negative spaces are exact). The mask is then filled like justified text: row by row,
 * each row's inside-runs are filled with whole tokens (const, useState, <div> …) chosen from the SAME
 * tokens that float in the world near the station. A token is only placed where its full height is inside
 * the mask at three heights, so the code never spills outside the silhouette, and each run is justified so
 * the line ends meet the edge. The result is a per-token target table read by the vertex shader.
 */
import type { IconType } from "react-icons";
import {
  SiGit, SiGithub, SiHtml5, SiJavascript, SiNextdotjs, SiNodedotjs, SiReact, SiSupabase, SiTailwindcss,
  SiTypescript, SiVercel,
} from "react-icons/si";
import { FaCss3 } from "react-icons/fa";
import { extraLayout } from "./config";
import { CELL_PX_PER_H } from "./atlas";
import { FRAMES, PATH_N, STATION_KEY, arcAt } from "./path";
import { mulberry32 } from "./rng";
import type { World } from "./world";

export const MAIN_ICONS: IconType[] = [SiHtml5, FaCss3, SiJavascript, SiTypescript, SiReact, SiNextdotjs];
export const EXTRA_ICONS_SRC: IconType[] = [SiTailwindcss, SiGit, SiGithub, SiNodedotjs, SiVercel, SiSupabase];

/* ---------- read the path data out of a react-icons component ---------- */
interface ElLike {
  props?: { d?: unknown; children?: unknown; attr?: { viewBox?: string } };
}
function collect(node: unknown, out: string[]) {
  if (Array.isArray(node)) {
    node.forEach((n) => collect(n, out));
  } else if (node && typeof node === "object" && "props" in node) {
    const p = (node as ElLike).props;
    if (p && typeof p.d === "string") out.push(p.d);
    if (p) collect(p.children, out);
  }
}
export function iconPaths(Icon: IconType): { paths: string[]; viewBox: [number, number, number, number] } {
  const el = (Icon as unknown as (p: object) => ElLike)({});
  const paths: string[] = [];
  collect(el, paths);
  const raw = el?.props?.attr?.viewBox ?? "0 0 24 24";
  const vb = raw.split(/[\s,]+/).map(Number);
  const viewBox: [number, number, number, number] =
    vb.length === 4 && vb.every(Number.isFinite) ? [vb[0], vb[1], vb[2], vb[3]] : [0, 0, 24, 24];
  return { paths, viewBox };
}

/* ---------- rasterise ---------- */
const R = 256;
interface Mask {
  m: Uint8Array;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  ext: number;
  inside: Int32Array;
  edge: Int32Array;
}
function rasterise(Icon: IconType): Mask {
  const { paths, viewBox } = iconPaths(Icon);
  const cv = document.createElement("canvas");
  cv.width = cv.height = R;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  const sc = (R * 0.92) / Math.max(viewBox[2], viewBox[3]);
  g.setTransform(sc, 0, 0, sc, (R - viewBox[2] * sc) / 2 - viewBox[0] * sc, (R - viewBox[3] * sc) / 2 - viewBox[1] * sc);
  g.fillStyle = "#fff";
  if (paths.length) {
    for (const d of paths) g.fill(new Path2D(d));
  } else {
    g.fillRect(viewBox[0] + viewBox[2] * 0.1, viewBox[1] + viewBox[3] * 0.1, viewBox[2] * 0.8, viewBox[3] * 0.8);
  }
  const px = g.getImageData(0, 0, R, R).data;
  const m = new Uint8Array(R * R);
  let x0 = R, y0 = R, x1 = 0, y1 = 0, n = 0;
  for (let y = 0; y < R; y++)
    for (let x = 0; x < R; x++) {
      if (px[(y * R + x) * 4 + 3] > 127) {
        m[y * R + x] = 1;
        n++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  const inside = new Int32Array(n);
  const edgeList: number[] = [];
  let k = 0;
  for (let y = 0; y < R; y++)
    for (let x = 0; x < R; x++) {
      const i = y * R + x;
      if (!m[i]) continue;
      inside[k++] = i;
      if (x === 0 || y === 0 || x === R - 1 || y === R - 1 || !m[i - 1] || !m[i + 1] || !m[i - R] || !m[i + R]) {
        edgeList.push(i);
      }
    }
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  return {
    m, x0, y0, x1, y1, inside, edge: Int32Array.from(edgeList),
    cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2, ext: Math.max(w, h),
  };
}

/* ---------- fill the mask with justified lines of code ---------- */
export interface Layouts {
  /** [station][token] → x, y (local), group, flag (1 = participates, -1 = stays in the world) */
  data: Float32Array;
  width: number;
  height: number;
  /** token height in local units per station (× station scale = world) */
  h: number[];
  counts: number[];
}

const LINE_PITCH = 0.74; // line spacing as a fraction of the token height
const GAP = 0.42; // minimum gap between tokens in a line (× h)
const MAX_GAP = 1.5;

type Put = (token: number, x: number, y: number) => void;

function layoutLogo(mask: Mask, h: number, queue: number[], widthOf: (t: number) => number, put: Put, rnd: () => number) {
  const { m, x0, x1, y0, y1, cx, cy, ext } = mask;
  const bottom = -(y1 + 1 - cy) / ext;
  const top = -(y0 - cy) / ext;
  const insideAt = (xi: number, y: number) => {
    const py = Math.floor(cy - y * ext);
    return py >= 0 && py < R && m[py * R + xi] === 1;
  };
  for (let yc = bottom + 0.45 * h; yc < top - 0.2 * h; yc += LINE_PITCH * h) {
    // runs where the whole text height (3 sample heights) is inside the logo
    const runs: [number, number][] = [];
    let start = -1;
    for (let xi = x0; xi <= x1 + 1; xi++) {
      const ok = xi <= x1 && insideAt(xi, yc - 0.27 * h) && insideAt(xi, yc) && insideAt(xi, yc + 0.27 * h);
      if (ok && start < 0) start = xi;
      if (!ok && start >= 0) {
        runs.push([(start - cx) / ext, (xi - cx) / ext]);
        start = -1;
      }
    }
    for (const [xa, xb] of runs) {
      const W = xb - xa;
      const used: { t: number; w: number }[] = [];
      let sum = 0;
      for (;;) {
        const cur = sum + GAP * h * Math.max(0, used.length - 1);
        let best = -1;
        let bw = 0;
        // best fit among the next few tokens (keeps tokens close to their row); if none fits, look at all of them
        for (const win of [Math.min(40, queue.length), queue.length]) {
          for (let k = 0; k < win; k++) {
            const w = widthOf(queue[k]);
            const need = used.length ? w + GAP * h : w;
            if (cur + need <= W && w > bw) {
              best = k;
              bw = w;
            }
          }
          if (best >= 0) break;
        }
        if (best < 0) break;
        used.push({ t: queue.splice(best, 1)[0], w: bw });
        sum += bw;
      }
      if (!used.length) continue;
      for (let i = used.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [used[i], used[j]] = [used[j], used[i]];
      }
      const n = used.length;
      let gap = n > 1 ? (W - sum) / (n - 1) : 0;
      gap = Math.min(gap, MAX_GAP * h);
      const block = sum + gap * (n - 1);
      let x = xa + (W - block) / 2;
      for (const u of used) {
        put(u.t, x + u.w / 2, yc);
        x += u.w + gap;
      }
    }
  }
}

/**
 * Assign tokens to every station. world = the persistent token world, widthPx = drawn width of each atlas token.
 * Tokens are taken from the ones nearest to the station at the moment the camera passes it, so they travel
 * the shortest way, and they are assigned bottom → top in rows so the logo builds up cleanly.
 */
export function buildLayouts(world: World, widthPx: number[], mobile: boolean): Layouts {
  const N = world.count;
  const stations = MAIN_ICONS.length + 1;
  const data = new Float32Array(N * stations * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = -1;
  const counts: number[] = [];
  const hs: number[] = [];
  const widthOf = (h: number) => (t: number) => (widthPx[world.cell[t]] / CELL_PX_PER_H) * h;

  const queueFor = (s: number, M: number) => {
    const f = FRAMES[s];
    const arc = arcAt(s < MAIN_ICONS.length ? STATION_KEY[s] : PATH_N - 1);
    // nearest tokens to the station at pass time, ordered bottom → top; no clones inside the sort
    const picked = Array.from({ length: N }, (_, i) => {
      const dx = world.posV[i].x + world.driftV[i].x * arc - f.c.x;
      const dy = world.posV[i].y + world.driftV[i].y * arc - f.c.y;
      const dz = world.posV[i].z + world.driftV[i].z * arc - f.c.z;
      return { i, d2: dx * dx + dy * dy + dz * dz, y: dx * f.u.x + dy * f.u.y + dz * f.u.z };
    });
    picked.sort((a, b) => a.d2 - b.d2);
    picked.length = Math.min(M, picked.length);
    picked.sort((a, b) => a.y - b.y);
    return picked.map((q) => q.i);
  };
  const put = (s: number, t: number, x: number, y: number, g: number) => {
    const o = (s * N + t) * 4;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = g;
    data[o + 3] = 1;
  };

  // Every logo gets the largest token height that still gives enough tokens to describe its shape
  // (thin logos such as React need smaller tokens to follow their strokes).
  const k = mobile ? 1.45 : 1;
  const fits = (mask: Mask, s: number, hList: number[], want: number, scale = 1) => {
    let chosen = hList[hList.length - 1];
    let placed: [number, number, number, number][] = [];
    for (const h of hList) {
      const tryPlaced: [number, number, number, number][] = [];
      layoutLogo(mask, h, queueFor(s, Math.min(N, 560)), widthOf(h), (t, x, y) => tryPlaced.push([t, x, y, 0]), mulberry32(300 + s));
      chosen = h;
      placed = tryPlaced;
      if (tryPlaced.length >= want) break;
    }
    return { h: chosen, placed, scale };
  };
  MAIN_ICONS.forEach((Icon, s) => {
    const r = fits(rasterise(Icon), s, [0.034 * k, 0.03 * k, 0.027 * k, 0.024 * k], 170);
    r.placed.forEach(([t, x, y]) => put(s, t, x, y, 0));
    counts.push(r.placed.length);
    hs.push(r.h);
  });

  // toolbox: six small logos side by side; every logo is laid out in its own local square
  const layout = extraLayout(mobile);
  const q = queueFor(MAIN_ICONS.length, Math.min(N, 560));
  let c = 0;
  let hExtra = 0;
  EXTRA_ICONS_SRC.forEach((Icon, g) => {
    const L = layout[g];
    const mask = rasterise(Icon);
    let h = 0.1 * k;
    for (const hh of [0.1 * k, 0.085 * k, 0.07 * k, 0.06 * k]) {
      h = hh;
      const probe: number[] = [];
      layoutLogo(mask, hh, q.slice(), widthOf(hh), (t) => probe.push(t), mulberry32(900 + g));
      if (probe.length >= 22) break;
    }
    hExtra = Math.max(hExtra, h);
    layoutLogo(mask, h, q, widthOf(h), (t, x, y) => (put(MAIN_ICONS.length, t, L.x + x * L.size, L.y + y * L.size, g), c++), mulberry32(900 + g));
  });
  counts.push(c);
  hs.push(hExtra * layout[0].size);
  return { data, width: N, height: stations, h: hs, counts };
}
