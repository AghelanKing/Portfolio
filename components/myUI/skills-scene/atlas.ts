import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from "three";
import { mulberry32 } from "./rng";

/**
 * Every glyph in the scene is one of these tokens, used for BOTH the floating code and the logos.
 * The same instance that floats in the world is the one that flies into a logo, so nothing is drawn twice.
 *
 * Colour is decided by syntax role (keywords, hooks, strings, tags ...) with a few nearby shades per role,
 * chosen deterministically. A token can be made of several role-coloured segments (e.g. `const app = 42`),
 * so one code fragment carries several colours.
 *
 * Every token is measured once and packed at its real drawn width. `createAtlas` returns that measured width
 * plus the exact UV rectangle and aspect of its quad, and the logo layout and the shader both use those
 * numbers — there is no hardcoded cell aspect anywhere.
 */
export type SyntaxRole = "kw" | "hook" | "str" | "tag" | "fn" | "type" | "num" | "op" | "ident";
export type Segment = readonly [text: string, role: SyntaxRole];

/** Nearby shades per role: same meaning, different brightness so code has hierarchy and variety. */
const PALETTE: Record<SyntaxRole, readonly string[]> = {
  kw: ["#B39DFF", "#A78BFA", "#C4B5FD"], // lavender / violet
  hook: ["#4FDDF2", "#22D3EE", "#67E8F9"], // cyan / electric blue
  str: ["#7FE3B0", "#6EE7B7", "#9BF0C8"], // mint / soft green
  tag: ["#FF9E6D", "#FB923C", "#FDBA74"], // coral / soft orange
  fn: ["#8DB8FF", "#6FA8FF", "#A5C8FF"], // light blue
  type: ["#BE8CFF", "#A855F7", "#D0A8FF"], // purple
  num: ["#FBCB5B", "#FBBF24", "#FCD34D"], // warm amber
  op: ["#9A9AA6", "#8B8B97", "#AEAEB8"], // muted silver / grey
  ident: ["#DCE6F5", "#C9D8F0", "#EEF2F8"], // soft blue / white
};

const s = (text: string, role: SyntaxRole): Segment => [text, role];
const one = (text: string, role: SyntaxRole): readonly Segment[] => [s(text, role)];

/** [segments, weight] — weight controls how often a token appears. */
const LIST: [readonly Segment[], number][] = [
  // keywords
  [one("const", "kw"), 4], [one("return", "kw"), 3], [one("function", "kw"), 3],
  [one("import", "kw"), 4], [one("export", "kw"), 3], [one("async", "kw"), 2],
  [one("await", "kw"), 2], [one("let", "kw"), 2], [one("from", "kw"), 2], [one("default", "kw"), 2],
  // React / Next hooks and framework names
  [one("useState", "hook"), 4], [one("useEffect", "hook"), 4], [one("useRef", "hook"), 2], [one("useMemo", "hook"), 2],
  [one("React", "hook"), 3], [one("Next.js", "hook"), 3],
  // strings
  [one('"Hello World"', "str"), 2], [one('"portfolio"', "str"), 2],
  // HTML tags (brackets silver, name coral)
  [[s("<", "op"), s("div", "tag"), s(">", "op")], 4],
  [[s("<", "op"), s("main", "tag"), s(">", "op")], 3],
  [[s("<", "op"), s("section", "tag"), s(">", "op")], 2],
  [[s("</", "op"), s("div", "tag"), s(">", "op")], 2],
  [[s("<", "op"), s("Link", "tag"), s(" />", "op")], 1],
  [[s("<", "op"), s("Image", "tag"), s(" />", "op")], 1],
  [[s("<", "op"), s("App", "tag"), s(" />", "op")], 1],
  [[s("<", "op"), s("button", "tag"), s(">", "op")], 1],
  [[s("<", "op"), s("h1", "tag"), s(">", "op")], 1],
  // types / interfaces
  [one("interface", "type"), 3], [one("type", "type"), 3], [one("string", "type"), 2],
  [one("number", "type"), 2], [one("boolean", "type"), 2], [one("Props", "type"), 2], [one("Promise", "type"), 1],
  // function names
  [one("onClick", "fn"), 2], [one("render", "fn"), 1], [one("createRoot", "fn"), 1],
  // identifiers, attributes and CSS properties
  [one("className", "ident"), 3], [one("props", "ident"), 3], [one("page.tsx", "ident"), 1],
  [one("layout.tsx", "ident"), 1], [one("@media", "ident"), 1], [one("padding", "ident"), 1],
  [one("grid", "ident"), 1], [one("flex-1", "ident"), 1], [one("z-index", "ident"), 1], [one("opacity", "ident"), 1],
  // numbers / booleans
  [one("42", "num"), 2], [one("true", "num"), 2], [one("false", "num"), 2], [one("null", "num"), 1],
  // operators / punctuation
  [one("=>", "op"), 3], [one("{}", "op"), 1], [one("()", "op"), 1], [one("</>", "op"), 1],
  [one("&&", "op"), 1], [one("...", "op"), 1], [one("[]", "op"), 1],
  // whole code fragments with several colours in one token
  [[s("const ", "kw"), s("app", "ident"), s(" = ", "op"), s("42", "num")], 1],
  [[s("export ", "kw"), s("default ", "kw"), s("Page", "fn")], 1],
  [[s("return ", "kw"), s("<", "op"), s("main", "tag"), s(">", "op")], 1],
  [[s("<", "op"), s("div", "tag"), s(" ", "op"), s("className", "ident"), s("=", "op"), s('"hero"', "str"), s(">", "op")], 1],
  [[s("import ", "kw"), s('"portfolio"', "str")], 1],
  [[s("useState", "hook"), s("(", "op"), s("false", "num"), s(")", "op")], 1],
  [[s("useEffect", "hook"), s("(() => {})", "op")], 1],
  [[s("interface ", "type"), s("Props", "ident")], 1],
  [[s("type ", "type"), s("User", "ident"), s(" = ", "op"), s("string", "type")], 1],
  [[s("if ", "kw"), s("(", "op"), s("!ready", "ident"), s(") ", "op"), s("return", "kw")], 1],
  [[s("React", "hook"), s(".", "op"), s("FC", "fn"), s("<", "op"), s("Props", "type"), s(">", "op")], 1],
  [[s("props", "ident"), s(".", "op"), s("onClick", "fn"), s("()", "op")], 1],
];

const SEGMENTS: readonly (readonly Segment[])[] = LIST.map((l) => l[0]);
export const TOKENS = SEGMENTS.map((segs) => segs.map((g) => g[0]).join(""));
const CUM: number[] = [];
LIST.reduce((a, l, i) => (CUM[i] = a + l[1]), 0);
export const pickToken = (r: number): number => {
  const x = r * CUM[CUM.length - 1];
  const i = CUM.findIndex((c) => x < c);
  return i < 0 ? CUM.length - 1 : i;
};

const CELL_H = 64;
const FONT_PX = 44;
const PAD_X = 6;
const ATLAS_W = 1024;
const FONT = `700 ${FONT_PX}px ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`;
export const CELL_PX_PER_H = CELL_H; // texture pixels that correspond to one unit of quad height

export interface Atlas {
  texture: CanvasTexture;
  /** real drawn width (px) of every token at CELL_H height */
  widthPx: number[];
  /** per token: u0, v0, width, height — the exact quad rectangle in atlas UV space */
  uv: Float32Array;
  /** per token: quad width / height in world units (measured cell width ÷ CELL_H) */
  aspect: Float32Array;
}

/** One RGBA texture holding every token in its syntax colours, plus the real dimensions of every cell. */
export function createAtlas(): Atlas {
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = FONT;
  const widthPx = TOKENS.map((t) => probe.measureText(t).width);
  // cell width follows the measured text width, so nothing is squeezed and layout == rendering
  const cellW = widthPx.map((w) => Math.max(16, Math.ceil(w) + PAD_X * 2));

  const cells: { x: number; y: number; w: number }[] = [];
  let x = 0;
  let row = 0;
  for (let i = 0; i < TOKENS.length; i++) {
    const w = cellW[i];
    if (x > 0 && x + w > ATLAS_W) {
      x = 0;
      row++;
    }
    cells.push({ x, y: row * CELL_H, w });
    x += w;
  }

  const c = document.createElement("canvas");
  c.width = ATLAS_W;
  c.height = (row + 1) * CELL_H;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height);
  g.font = FONT;
  g.textAlign = "left";
  g.textBaseline = "middle";

  SEGMENTS.forEach((segs, i) => {
    const cell = cells[i];
    const rnd = mulberry32(7919 + i * 31);
    let px = cell.x + PAD_X;
    const py = cell.y + CELL_H / 2 + 2;
    for (const [text, role] of segs) {
      const shades = PALETTE[role];
      g.fillStyle = shades[Math.floor(rnd() * shades.length)];
      g.fillText(text, px, py);
      px += g.measureText(text).width;
    }
  });

  const texture = new CanvasTexture(c);
  texture.colorSpace = NoColorSpace;
  texture.premultiplyAlpha = true; // mipmaps filter premultiplied colour, so edges keep their hue
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;

  const uv = new Float32Array(TOKENS.length * 4);
  const aspect = new Float32Array(TOKENS.length);
  cells.forEach((cell, i) => {
    uv[i * 4] = cell.x / ATLAS_W;
    uv[i * 4 + 1] = 1 - (cell.y + CELL_H) / c.height; // GL v is bottom-up; canvas rows are top-down
    uv[i * 4 + 2] = cell.w / ATLAS_W;
    uv[i * 4 + 3] = CELL_H / c.height;
    aspect[i] = cell.w / CELL_H;
  });

  return { texture, widthPx, uv, aspect };
}
