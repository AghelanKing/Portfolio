import type { CSSProperties } from "react";

export const VARS = {
  "--bg": "#09090b",
  "--fg": "#f2efe8",
  "--mu": "rgba(242,239,232,.62)",
  "--ln": "rgba(242,239,232,.08)",
  "--ln2": "rgba(242,239,232,.22)",
  "--a": "#5f7bff",
  "--b": "#ff4fa3",
  "--c": "#ffd23f",
  "--d": "#7fa0ff",
  "--mx": "50vw",
  "--my": "40vh",
} as CSSProperties;

export const DISPLAY: CSSProperties = {
  fontFamily: '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif',
};

export const GRADIENT = "linear-gradient(90deg, var(--a), var(--b), var(--c), var(--d))";

export const TITLE: CSSProperties = {
  ...DISPLAY,
  fontSize: "clamp(2.6rem,9vw,9rem)",
  fontWeight: 800,
  lineHeight: 0.92,
  letterSpacing: "-.045em",
};

export const spot = (r: number): CSSProperties => {
  const m = `radial-gradient(circle ${r}px at var(--mx) var(--my), #000, transparent)`;
  return { WebkitMaskImage: m, maskImage: m };
};
