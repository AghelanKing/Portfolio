"use client";

import { useEffect, useRef } from "react";

const TOKENS = [
  "const",
  "let",
  "=>",
  "</>",
  "<div>",
  "{ }",
  "();",
  "useState",
  "useRef",
  "flex",
  "grid",
  "css",
  "js",
  "tsx",
  "gsap",
  ".map()",
  "import",
  "async",
  "await",
  "null",
  "px",
  "rem",
  "0.5s",
  "#1b3dff",
  "class",
  "return",
  "x:1",
  "&&",
  "||",
  "<h1>",
  "</div>",
  "[]",
  "key",
  "ref",
  "props",
  "next",
  "react",
  "html",
  "z:120",
  "ease",
  "vw",
  "svh",
  "::",
  "===",
  "...",
  "fn()",
  "npm",
  "git",
  "<a>",
  "{}",
  "0",
  "1",
  "//",
  "@media",
  "top:0",
  "hsl()",
  "export",
  "<p>",
  "span",
  "var()",
  "calc()",
  "void",
  "new",
  "type",
  "if",
  "else",
];

const PAL = ["#6fe3ff", "#7fa0ff", "#b39dff", "#ff9ad5", "#8a96b3", "#5f7bff"];

const PAPER = "#f2efe8";
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

const T_FORM = 1.4;
const FORM = 1.5;
const T_MORPH = 3.1;
const MORPH = 0.7;
const END = T_MORPH + MORPH + 0.1;

const FRAME = 33;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

const ease = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

const rt = () => TOKENS[(Math.random() * TOKENS.length) | 0];
const rc = () => (Math.random() * PAL.length) | 0;

const COPY = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "letter-spacing",
  "line-height",
  "word-spacing",
  "font-kerning",
  "font-feature-settings",
  "font-variation-settings",
  "text-transform",
  "text-align",
  "word-break",
  "overflow-wrap",
];

export default function CodeName({
  text,
  startEvent = "hero:reveal",
}: {
  text: string;
  startEvent?: string;
}) {
  const wrap = useRef<HTMLSpanElement>(null);
  const real = useRef<HTMLSpanElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const w = wrap.current;
    const r = real.current;
    const c = cv.current;

    if (!w || !r || !c) return;

    const ctx = c.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const M = document.createElement("canvas");
    const A = document.createElement("canvas");

    const mctx = M.getContext("2d")!;
    const actx = A.getContext("2d")!;

    let alive = true;
    let started = false;
    let completed = false;

    let raf = 0;
    let t0 = 0;
    let last = 0;

    let built = false;

    let W = 0;
    let H = 0;
    let ts = 0;
    let lineH = 0;
    let slotW = 0;
    let cols = 0;
    let rows = 0;

    let tok: string[] = [];
    let col: number[] = [];

    r.style.opacity = reduce ? "1" : "0";

    const complete = () => {
      if (!alive || completed) return;

      completed = true;

      window.dispatchEvent(new Event("hero:name-animation-complete"));
    };

    // Build an exact mask from the real name.
    const build = () => {
      if (!alive) return;

      const cs = getComputedStyle(w);
      const fs = parseFloat(cs.fontSize) || 100;

      const pad = Math.round(fs * 0.2);

      const bw = w.offsetWidth;
      const bh = w.offsetHeight;

      if (!bw || !bh) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);

      W = bw + pad * 2;
      H = bh + pad * 2;

      for (const canvas of [c, M, A]) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      Object.assign(c.style, {
        width: `${W}px`,
        height: `${H}px`,
        left: `${-pad}px`,
        top: `${-pad}px`,
      });

      for (const context of [ctx, mctx, actx]) {
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      // Measure the actual glyph positions.
      const probe = document.createElement("div");

      probe.style.cssText = `
        position: fixed;
        left: -99999px;
        top: 0;
        visibility: hidden;
        pointer-events: none;
        width: ${bw}px;
        margin: 0;
        padding: 0;
      `;

      for (const property of COPY) {
        probe.style.setProperty(property, cs.getPropertyValue(property));
      }

      probe.textContent = text;
      document.body.appendChild(probe);

      const pr = probe.getBoundingClientRect();
      const tn = probe.firstChild as Text;

      mctx.clearRect(0, 0, W, H);
      mctx.fillStyle = "#fff";
      mctx.textBaseline = "alphabetic";

      mctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;

      const metrics = mctx.measureText("M");
      const asc = metrics.fontBoundingBoxAscent;

      const range = document.createRange();

      for (let i = 0; i < text.length; i++) {
        if (text[i] === " ") continue;

        range.setStart(tn, i);
        range.setEnd(tn, i + 1);

        const rect = range.getClientRects()[0];

        if (!rect) continue;

        mctx.fillText(
          text[i],
          rect.left - pr.left + pad,
          rect.top - pr.top + (asc || rect.height * 0.8) + pad,
        );
      }

      probe.remove();

      // Fine token grid.
      ts = Math.max(5, fs * 0.065);
      lineH = ts * 1.18;
      slotW = ts * 0.6 * 5.5;

      cols = Math.ceil(W / slotW);
      rows = Math.ceil(H / lineH);

      const count = cols * rows;

      tok = Array.from({ length: count }, () => rt());
      col = Array.from({ length: count }, rc);

      built = true;
    };

    // Draw code tokens.
    const drawTokens = (context: CanvasRenderingContext2D, paper: boolean) => {
      context.save();

      context.font = `700 ${ts}px ${MONO}`;
      context.textBaseline = "alphabetic";

      context.shadowBlur = paper ? 8 : 5;
      context.shadowColor = paper
        ? "rgba(242,239,232,.28)"
        : "rgba(111,227,255,.25)";

      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
          const k = i * cols + j;

          context.fillStyle = paper ? PAPER : PAL[col[k]];

          context.fillText(tok[k], j * slotW, (i + 1) * lineH - ts * 0.2);
        }
      }

      context.restore();
    };

    // Clip a canvas to the exact shape of the name.
    const clipToName = (context: CanvasRenderingContext2D) => {
      context.globalCompositeOperation = "destination-in";
      context.drawImage(M, 0, 0, W, H);
      context.globalCompositeOperation = "source-over";
    };

    const loop = (now: number) => {
      if (!alive) return;

      raf = requestAnimationFrame(loop);

      if (!built || now - last < FRAME) return;

      last = now;

      const t = (now - t0) / 1000;

      if (t < 0) return;

      const morph = clamp((t - T_MORPH) / MORPH, 0, 1);

      const appear = clamp(t / 0.35, 0, 1);

      const sweep = ease(clamp((t - T_FORM) / FORM, 0, 1));

      // Fast code changes, gradually calming down.
      const pChange = 0.55 * (1 - morph);

      for (let i = 0; i < tok.length; i++) {
        if (Math.random() < pChange) {
          tok[i] = rt();
          col[i] = rc();
        }
      }

      // Phase 1:
      // Code appears ONLY inside the name silhouette.
      ctx.clearRect(0, 0, W, H);

      ctx.globalAlpha = appear * 0.9;

      drawTokens(ctx, false);

      ctx.globalAlpha = 1;

      // This is the important part:
      // No rectangular wall of code can ever appear.
      clipToName(ctx);

      // Phase 2:
      // The name is gradually built from bright code.
      if (sweep > 0) {
        actx.clearRect(0, 0, W, H);

        drawTokens(actx, true);

        clipToName(actx);

        const soft = W * 0.22;
        const pos = sweep * (W + soft);

        const gradient = actx.createLinearGradient(pos - soft, 0, pos, 0);

        gradient.addColorStop(0, "rgba(0,0,0,1)");

        gradient.addColorStop(1, "rgba(0,0,0,0)");

        actx.globalCompositeOperation = "destination-in";
        actx.fillStyle = gradient;
        actx.fillRect(0, 0, W, H);

        actx.globalCompositeOperation = "source-over";

        ctx.drawImage(A, 0, 0, W, H);
      }

      // Phase 3:
      // Code-made name transforms into real typography.
      c.style.opacity = String(1 - morph);
      r.style.opacity = String(ease(morph));

      if (t >= END) {
        c.style.display = "none";
        r.style.opacity = "1";

        complete();
      }
    };

    const run = () => {
      if (started || !alive) return;

      started = true;

      if (reduce) {
        c.style.display = "none";
        r.style.opacity = "1";
        complete();
        return;
      }

      t0 = performance.now() + 250;

      raf = requestAnimationFrame(loop);
    };

    // Wait for fonts before measuring the glyph mask.
    document.fonts.ready.then(() => {
      if (alive) build();
    });

    window.addEventListener(startEvent, run);

    // Fallback if Intro never dispatches the event.
    const fallback = setTimeout(run, 14000);

    const ro = new ResizeObserver(() => {
      if (alive && !completed) build();
    });

    ro.observe(w);

    return () => {
      alive = false;

      cancelAnimationFrame(raf);
      clearTimeout(fallback);

      ro.disconnect();

      window.removeEventListener(startEvent, run);

      r.style.opacity = "1";
    };
  }, [text, startEvent]);

  return (
    <span
      ref={wrap}
      style={{
        position: "relative",
        display: "block",
      }}
    >
      <span
        ref={real}
        style={{
          display: "block",
        }}
      >
        {text}
      </span>

      <canvas
        ref={cv}
        aria-hidden
        style={{
          position: "absolute",
          pointerEvents: "none",
          opacity: 0,
        }}
      />
    </span>
  );
}
