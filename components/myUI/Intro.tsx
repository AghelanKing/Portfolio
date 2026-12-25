"use client";

/**
 * Cinematic Typography Intro
 *
 * Layers (bottom → top):
 *   1. The real page (Hero …) — untouched, it simply sits behind this overlay.
 *   2. <svg>: a black "cover" path = full-screen rectangle with the AGHELAN letters
 *      cut out of it (evenodd compound path). Through the letter-shaped holes you
 *      first see a solid plate (black + white letters rising), then — when the plate
 *      fades — the real Hero.
 *   3. The words (Hey. / Welcome. / This is / My World.) as plain HTML text.
 *
 * The zoom-through is a single camera transform on the SVG group; once the hole
 * is larger than the viewport the overlay is removed, so there is no visible seam.
 */

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { INTRO_LAYOUTS, type IntroLayout } from "../../lib/intro-glyphs";

gsap.registerPlugin(useGSAP);

/* ───────────────────────── Config (tweak freely) ───────────────────────── */

const STORAGE_KEY = "aghelan:intro-seen"; // sessionStorage → plays once per browser session
const ATTR = "data-intro"; // on the overlay root: "play" | "skip" | "done"
const ATTR_LIVE = "data-intro-live"; // set by React once it has taken control

const WORDS = [
  // size = font-size in vw (also capped by vh). enter/hold/exit in seconds.
  { text: "Hey.", size: 7, enter: 0.36, hold: 0.16, exit: 0.26 },
  { text: "Welcome.", size: 10, enter: 0.3, hold: 0.1, exit: 0.22 },
  { text: "This is", size: 14, enter: 0.24, hold: 0.06, exit: 0.2 },
  { text: "My World.", size: 16, enter: 0.2, hold: 0.02, exit: 0.18 },
] as const;

const T = {
  start: 0.08, // beat of pure black before the first word
  exitOverlap: 0.45, // next word enters after this fraction of the previous exit
  wordFromScale: 0.7, // words arrive from "far away"…
  wordToScale: 1.9, // …and leave by flying past the camera
  wordBlur: 16, // px
  dollyFrom: 0.72, // AGHELAN camera push-in start scale
  dollyDur: 0.75,
  letterRise: 0.5,
  letterStagger: 0.04,
  beforeZoom: 0.06, // short beat to read AGHELAN
  zoomDur: 0.95,
  revealDur: 0.35, // plate fade (Hero appears inside the letters)
  maxScaleSafety: 1.04,
  skipFade: 0.45,
  heroCue: 0.6,
} as const;

const COVER = "#000";
const LETTER = "#fff";

/* ───────────────────────── Static assets ───────────────────────── */

const LETTER_COUNT = INTRO_LAYOUTS.wide.letters.length;

const CSS = `
html:has(.ix-root[${ATTR}="play"]){overflow:hidden;scrollbar-gutter:stable}
.ix-root[${ATTR}="skip"],.ix-root[${ATTR}="done"]{display:none}
.ix-root{position:fixed;inset:0;z-index:2147483000;background:${COVER};color:#fff;overflow:hidden;touch-action:none;overscroll-behavior:none;-webkit-user-select:none;user-select:none}
.ix-svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.ix-words{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}
.ix-word{grid-area:1/1;margin:0;opacity:0;white-space:nowrap;font-weight:800;line-height:1;letter-spacing:-.045em;text-align:center;will-change:transform,opacity,filter}
.ix-skip{position:absolute;right:max(20px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));opacity:0;padding:10px 18px;border:1px solid rgba(255,255,255,.35);border-radius:999px;background:transparent;color:#fff;font:inherit;font-size:13px;letter-spacing:.02em;cursor:pointer}
.ix-skip:hover{background:rgba(255,255,255,.12)}
.ix-skip:focus-visible{outline:2px solid #fff;outline-offset:3px}
@media (prefers-reduced-motion:reduce){.ix-root{display:none!important}}
`;

// Inline script, placed right after the overlay in the HTML, so it runs before first paint:
// returning visitors never see a black flash and first-time visitors never see the Hero flash.
// Same rules as decide() below.
const BOOT = `(function(){var r=document.querySelector(".ix-root");if(!r)return;try{var m="skip";if(location.pathname==="/"&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("${STORAGE_KEY}"))m="play";r.setAttribute("${ATTR}",m);if(m==="play")setTimeout(function(){if(r.getAttribute("${ATTR}")==="play"&&!r.hasAttribute("${ATTR_LIVE}"))r.setAttribute("${ATTR}","skip")},8000)}catch(e){r.setAttribute("${ATTR}","skip")}})();`;

/* ───────────────────────── Helpers ───────────────────────── */

function decide(): "play" | "skip" {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return "skip";
    if (window.location.pathname !== "/") return "skip";
    if (window.sessionStorage.getItem(STORAGE_KEY)) return "skip";
    return "play";
  } catch {
    return "skip";
  }
}

type Handler<A extends unknown[]> = (...args: A) => void;

/** Fits the AGHELAN outlines to the viewport and works out the zoom target. */
function computeGeometry(vw: number, vh: number) {
  const layout: IntroLayout =
    vw / vh < 1 ? INTRO_LAYOUTS.tall : INTRO_LAYOUTS.wide;
  const f = Math.min((vw * 0.9) / layout.w, (vh * 0.5) / layout.h); // local unit → px
  const tx = (vw - layout.w * f) / 2;
  const ty = (vh - layout.h * f) / 2;
  const fx = tx + layout.focus.x * f; // zoom target (screen px)
  const fy = ty + layout.focus.y * f;
  const rScreen = layout.focus.r * f; // inscribed circle radius at scale 1
  // When this circle (centred on screen) has radius ≥ half the diagonal it covers the viewport.
  const maxScale = ((Math.hypot(vw, vh) / 2 + 2) / rScreen) * T.maxScaleSafety;
  return { layout, f, tx, ty, fx, fy, maxScale };
}

/* ───────────────────────── Component ───────────────────────── */

export default function Intro() {
  const rootRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<SVGGElement>(null);
  const fitRef = useRef<SVGGElement>(null);
  const plateRef = useRef<SVGPathElement>(null);
  const coverRef = useRef<SVGPathElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const rectRefs = useRef<(SVGRectElement | null)[]>([]);

  useGSAP(
    (_context, contextSafe) => {
      const root = rootRef.current;
      const cam = camRef.current;
      const fit = fitRef.current;
      const plate = plateRef.current;
      const cover = coverRef.current;
      const skipBtn = skipRef.current;
      const words = wordRefs.current.filter(
        (el): el is HTMLSpanElement => !!el,
      );
      const rects = rectRefs.current.filter((el): el is SVGRectElement => !!el);

      if (!root) return;

      // Decide once. The inline boot script normally already did; on client-side
      // navigation to "/" (the script doesn't re-run) we decide here.
      let mode = root.getAttribute(ATTR);
      if (mode !== "play" && mode !== "skip" && mode !== "done") {
        mode = decide();
        root.setAttribute(ATTR, mode);
      }
      if (mode !== "play") return;

      if (
        !cam ||
        !fit ||
        !plate ||
        !cover ||
        !skipBtn ||
        words.length !== WORDS.length ||
        rects.length !== LETTER_COUNT
      ) {
        root.setAttribute(ATTR, "skip");
        return;
      }

      const safe = <A extends unknown[]>(fn: Handler<A>): Handler<A> =>
        contextSafe ? contextSafe(fn) : fn;

      root.setAttribute(ATTR_LIVE, "");
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "instant" as ScrollBehavior,
      });

      /* ── Geometry ── */
      const box = root.getBoundingClientRect();
      const vw = box.width;
      const vh = box.height;
      const cx = vw / 2;
      const cy = vh / 2;
      const g = computeGeometry(vw, vh);
      const { layout } = g;

      fit.setAttribute("transform", `translate(${g.tx} ${g.ty}) scale(${g.f})`);
      const lettersD = layout.letters.map((l) => l.d).join("");
      plate.setAttribute("d", lettersD);
      // Cover = big rectangle (±1 viewport around the centre, enough for dolly scale 0.5)
      const L = (cx - vw - g.tx) / g.f;
      const R = (cx + vw - g.tx) / g.f;
      const Tp = (cy - vh - g.ty) / g.f;
      const B = (cy + vh - g.ty) / g.f;
      cover.setAttribute("d", `M${L} ${Tp}H${R}V${B}H${L}Z${lettersD}`);
      // Letter fills are rects that start with zero height at the bottom of their own
      // letter box (hidden) and grow upward — clipped by the letter-shaped hole.
      const PAD = 4;
      const box$ = layout.letters.map((q) => ({
        top: q.y - PAD,
        bottom: q.y + q.h + PAD,
        height: q.h + PAD * 2,
      }));
      rects.forEach((rect, i) => {
        const q = layout.letters[i];
        rect.setAttribute("x", String(q.x - PAD));
        rect.setAttribute("width", String(q.w + PAD * 2));
        rect.setAttribute("y", String(box$[i].bottom));
        rect.setAttribute("height", "0");
      });
      gsap.set(words, { opacity: 0 });
      root.style.background = "transparent"; // the SVG cover now provides the black

      /* ── Camera (one matrix on <g ref=cam>) ── */
      const cam$: {
        s: number;
        ox: number;
        oy: number;
        px: number;
        py: number;
      } = {
        s: T.dollyFrom,
        ox: cx,
        oy: cy,
        px: cx,
        py: cy,
      };
      const applyCam = () => {
        const e = cam$.px - cam$.s * cam$.ox;
        const f = cam$.py - cam$.s * cam$.oy;
        cam.setAttribute(
          "transform",
          `matrix(${cam$.s} 0 0 ${cam$.s} ${e} ${f})`,
        );
      };
      applyCam();

      /* ── Finish / skip ── */
      let done = false;
      let skipping = false;
      const tl = gsap.timeline();

      const cleanupListeners = () => {
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("resize", onResize);
        skipBtn.removeEventListener("click", skip);
      };
      const finish = () => {
        if (done) return;
        done = true;
        tl.kill();
        cleanupListeners();
        try {
          window.sessionStorage.setItem(STORAGE_KEY, "1");
        } catch {
          /* storage unavailable — fine */
        }
        root.setAttribute(ATTR, "done");
        root.removeAttribute(ATTR_LIVE);
      };
      const skip: Handler<[]> = safe(() => {
        if (done || skipping) return;
        skipping = true;
        tl.pause();
        gsap.to(root, {
          opacity: 0,
          duration: T.skipFade,
          ease: "power2.out",
          onComplete: finish,
        });
      });
      const onKey: Handler<[KeyboardEvent]> = safe((e: KeyboardEvent) => {
        if (e.key === "Escape") skip();
      });
      const onResize: Handler<[]> = safe(() => {
        const r = root.getBoundingClientRect();
        if (Math.abs(r.width - vw) > 40 || Math.abs(r.height - vh) > 160)
          skip();
      });
      window.addEventListener("keydown", onKey);
      window.addEventListener("resize", onResize);
      skipBtn.addEventListener("click", skip);

      /* ── Timeline ── */
      tl.eventCallback("onComplete", finish);

      // Skip button
      tl.to(skipBtn, { opacity: 1, duration: 0.4 }, 0.4);

      // Words: each one arrives from depth and leaves by flying through the camera
      let t: number = T.start;
      let lastExit: number = t;
      WORDS.forEach((w, i) => {
        const el = words[i];
        tl.fromTo(
          el,
          {
            opacity: 0,
            scale: T.wordFromScale,
            y: 24,
            filter: `blur(${T.wordBlur}px)`,
          },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            filter: "blur(0px)",
            duration: w.enter,
            ease: "expo.out",
          },
          t,
        );
        const exitAt = t + w.enter + w.hold;
        tl.to(
          el,
          {
            opacity: 0,
            scale: T.wordToScale,
            filter: `blur(${T.wordBlur + 2}px)`,
            duration: w.exit,
            ease: "power3.in",
          },
          exitAt,
        );
        lastExit = exitAt;
        t = exitAt + w.exit * T.exitOverlap;
      });

      // AGHELAN: camera push-in + letters rise through their own holes
      const tA = lastExit - 0.05;
      tl.to(
        cam$,
        { s: 1, duration: T.dollyDur, ease: "power3.out", onUpdate: applyCam },
        tA,
      );
      rects.forEach((rect, i) => {
        tl.to(
          rect,
          {
            attr: { y: box$[i].top, height: box$[i].height },
            duration: T.letterRise,
            ease: "expo.out",
          },
          tA + i * T.letterStagger,
        );
      });

      // Zoom-through (exponential scale ⇒ constant perceived speed, accelerated by the ease)
      const tZ =
        tA + T.letterRise + T.letterStagger * (LETTER_COUNT - 1) + T.beforeZoom;
      const z = { t: 0, pan: 0 };
      const applyZoom = () => {
        cam$.s = Math.exp(Math.log(g.maxScale) * z.t);
        cam$.ox = g.fx;
        cam$.oy = g.fy;
        cam$.px = g.fx + (cx - g.fx) * z.pan;
        cam$.py = g.fy + (cy - g.fy) * z.pan;
        applyCam();
      };
      tl.to(skipBtn, { opacity: 0, duration: 0.2 }, tZ);
      tl.to(
        z,
        { t: 1, duration: T.zoomDur, ease: "power2.in", onUpdate: applyZoom },
        tZ,
      );
      tl.to(
        z,
        {
          pan: 1,
          duration: T.zoomDur * 0.8,
          ease: "power2.out",
          onUpdate: applyZoom,
        },
        tZ,
      );

      // Hero appears inside the letters (plate fades away)
      tl.to(
        [plate, ...rects],
        { opacity: 0, duration: T.revealDur, ease: "power2.out" },
        tZ + 0.04,
      );

      // Cue the Hero entrance while the letters are still opening up
      tl.add(() => {
        window.dispatchEvent(new Event("intro:reveal"));
      }, tZ + T.heroCue);

      return () => {
        // Unmount (also React StrictMode's simulated unmount in dev). If the component really
        // goes away, the overlay element goes with it, so the scroll lock can never get stuck.
        cleanupListeners();
        root.removeAttribute(ATTR_LIVE);
      };
    },
    { scope: rootRef },
  );

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <noscript>
        <style dangerouslySetInnerHTML={{ __html: ".ix-root{display:none}" }} />
      </noscript>
      <div ref={rootRef} className="ix-root" suppressHydrationWarning>
        <svg className="ix-svg" aria-hidden="true" focusable="false">
          <g ref={camRef}>
            <g ref={fitRef}>
              {/* stroke dilates the plate a hair beyond the hole so anti-aliased edges never leak the Hero */}
              <path
                ref={plateRef}
                fill={COVER}
                fillRule="evenodd"
                stroke={COVER}
                strokeWidth={14}
                strokeLinejoin="round"
              />
              {Array.from({ length: LETTER_COUNT }, (_, i) => (
                <rect
                  key={i}
                  ref={(el) => {
                    rectRefs.current[i] = el;
                  }}
                  fill={LETTER}
                />
              ))}
              <path ref={coverRef} fill={COVER} fillRule="evenodd" />
            </g>
          </g>
        </svg>

        <div className="ix-words" aria-hidden="true">
          {WORDS.map((w, i) => (
            <span
              key={w.text}
              ref={(el) => {
                wordRefs.current[i] = el;
              }}
              className="ix-word"
              style={{
                fontSize: `min(${w.size}vw, ${(w.size * 1.2).toFixed(1)}vh)`,
              }}
            >
              {w.text}
            </span>
          ))}
        </div>

        <button
          ref={skipRef}
          type="button"
          className="ix-skip"
          aria-label="Skip intro animation"
        >
          Skip
        </button>
      </div>
      <script dangerouslySetInnerHTML={{ __html: BOOT }} />
    </>
  );
}
