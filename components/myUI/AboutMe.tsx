"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";

/* ------------------------------------------------------------------
   EDIT YOUR CONTENT HERE
------------------------------------------------------------------- */
const NAME = "Mohammad Mahdi Aghelan";
const PORTRAIT = "/about-portrait.png"; // put the photo in /public

const LINES: [string, boolean][] = [
  ["Hi, I’m Mohammad Mahdi.", false],
  ["I design it, then I code it,", false],
  ["then I make it move.", true], // true = animated gradient line
];

const BIO =
  "I’m a web designer and frontend developer who cares about the space between a static layout and a living interface: timing, easing and the small states most people never notice. I start in Figma, finish in React and Next.js, and polish every transition until it feels inevitable.";

const STATS = [
  { to: 5, suffix: "+", label: "years designing for the web" },
  { to: 40, suffix: "+", label: "projects shipped" },
  { to: 100, suffix: "%", label: "sweat on the details" },
];

const ROW1 = [
  "Frontend development",
  "Motion design",
  "UI design",
  "Creative coding",
  "Design systems",
];
const ROW2 = [
  "React",
  "Next.js",
  "GSAP",
  "TypeScript",
  "HTML",
  "CSS",
  "JavaScript",
  "Tailwind",
];

/* ------------------------------------------------------------------
   Theme. --bg must match your site background (slices use it).
------------------------------------------------------------------- */
const VARS = {
  "--bg": "#09090b", // hero INK
  "--fg": "#f2efe8", // hero PAPER
  "--mu": "rgba(242,239,232,.62)",
  "--ln": "rgba(242,239,232,.08)",
  "--ln2": "rgba(242,239,232,.22)",
  "--a": "#5f7bff", // hero blue (lighter, readable on black)
  "--b": "#ff4fa3", // hero PINK
  "--c": "#ffd23f", // hero YELLOW
  "--d": "#7fa0ff",
  "--mx": "50vw",
  "--my": "40vh",
  "--p": "0",
} as CSSProperties;

// Load "Bricolage Grotesque" with next/font/google or a <link>. Falls back gracefully.
const DISPLAY: CSSProperties = {
  fontFamily: '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif',
};

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

const spot = (r: number): CSSProperties => {
  const m = `radial-gradient(circle ${r}px at var(--mx) var(--my), #000, transparent)`;
  return { WebkitMaskImage: m, maskImage: m };
};

const BG_TEXT: CSSProperties = {
  ...DISPLAY,
  fontSize: "clamp(7rem,25vw,23rem)",
  fontWeight: 800,
  lineHeight: 0.85,
  letterSpacing: "-.05em",
  transform: "translateX(calc(var(--p) * -9vw))",
};

export default function AboutMe() {
  const sec = useRef<HTMLElement>(null);
  const fig = useRef<HTMLElement>(null);
  const ring = useRef<SVGSVGElement>(null);
  const mq = useRef<HTMLDivElement>(null);
  const nums = useRef<(HTMLSpanElement | null)[]>([]);
  const pid = useId().replace(/:/g, "");

  const [inView, setInView] = useState(false);

  /* reveal once when scrolled into view */
  useEffect(() => {
    const el = sec.current;
    if (!el) return;

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );

    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* counters */
  useEffect(() => {
    if (!inView) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let alive = true;

    STATS.forEach((s, i) => {
      const el = nums.current[i];
      if (!el) return;
      if (reduce) {
        el.textContent = String(s.to);
        return;
      }

      const t0 = performance.now() + 1400 + i * 160;
      const f = (n: number) => {
        if (!alive) return;
        const p = clamp((n - t0) / 1800, 0, 1);
        el.textContent = String(Math.round(s.to * (1 - Math.pow(1 - p, 4))));
        if (p < 1) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });

    return () => {
      alive = false;
    };
  }, [inView]);

  /* pointer + scroll driven loop (runs only while on screen) */
  useEffect(() => {
    const s = sec.current;
    const f = fig.current;
    const rg = ring.current;
    const m = mq.current;
    if (!s || !f || !rg || !m) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let mx = innerWidth * 0.5,
      my = innerHeight * 0.4,
      tx = mx,
      ty = my;
    let rx = 0,
      ry = 0,
      trx = 0,
      tryy = 0;
    let gx = 50,
      gy = 50,
      tgx = 50,
      tgy = 50;
    let ang = 0,
      lastY = scrollY,
      vel = 0;
    let on = false;
    let raf = 0;

    const onSec = (e: globalThis.PointerEvent) => {
      const r = s.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
    };

    const onFig = (e: globalThis.PointerEvent) => {
      const r = f.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      tryy = (x - 0.5) * 18;
      trx = (0.5 - y) * 14;
      tgx = x * 100;
      tgy = y * 100;
    };

    const onLeave = () => {
      trx = tryy = 0;
      tgx = tgy = 50;
    };

    const tick = () => {
      raf = 0;
      if (!on) return;

      mx += (tx - mx) * 0.12;
      my += (ty - my) * 0.12;
      rx += (trx - rx) * 0.1;
      ry += (tryy - ry) * 0.1;
      gx += (tgx - gx) * 0.12;
      gy += (tgy - gy) * 0.12;

      s.style.setProperty("--mx", `${mx}px`);
      s.style.setProperty("--my", `${my}px`);
      f.style.setProperty("--rx", `${rx}deg`);
      f.style.setProperty("--ry", `${ry}deg`);
      f.style.setProperty("--gx", `${gx}%`);
      f.style.setProperty("--gy", `${gy}%`);

      const dy = scrollY - lastY;
      lastY = scrollY;
      vel += (dy - vel) * 0.1;

      ang += 0.18 + vel * 0.3;
      rg.style.transform = `rotate(${ang}deg)`;
      m.style.setProperty("--sk", `${clamp(vel * -0.35, -7, 7)}deg`);

      const r = s.getBoundingClientRect();
      s.style.setProperty(
        "--p",
        String(clamp((innerHeight - r.top) / (innerHeight + r.height), 0, 1)),
      );

      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(s);

    s.addEventListener("pointermove", onSec);
    f.addEventListener("pointermove", onFig);
    f.addEventListener("pointerleave", onLeave);

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      s.removeEventListener("pointermove", onSec);
      f.removeEventListener("pointermove", onFig);
      f.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  /* magnetic button */
  const magnet = (e: PointerEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${
      (e.clientY - r.top - r.height / 2) * 0.4
    }px)`;
  };
  const unmagnet = (e: PointerEvent<HTMLAnchorElement>) => {
    e.currentTarget.style.transform = "";
  };

  const words = BIO.split(/\s+/);

  return (
    <section
      ref={sec}
      id="about"
      aria-labelledby={`${pid}-title`}
      style={VARS}
      className="ab relative isolate overflow-hidden bg-[color:var(--bg)] px-[clamp(1.25rem,5vw,4.5rem)] pt-[clamp(5rem,11vw,10rem)] text-[color:var(--fg)]"
    >
      {/* keyframes + reduced motion (the only CSS this component needs) */}
      <style>{`
        @keyframes abFl{to{transform:translateY(-10px)}}
        @keyframes abPulse{0%{box-shadow:0 0 0 0 rgba(61,220,151,.6)}100%{box-shadow:0 0 0 10px rgba(61,220,151,0)}}
        @keyframes abFlow{to{background-position:-300% 0}}
        @keyframes abRun{to{transform:translateX(-50%)}}
        @media (prefers-reduced-motion: reduce){
          .ab *,.ab *::before,.ab *::after{transition:none!important;animation:none!important}
        }
      `}</style>

      {/* ---------- background ---------- */}

      <div
        className="pointer-events-none absolute inset-0 -z-20"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,.28) 1px, transparent 1.5px)",
          backgroundSize: "24px 24px",
          ...spot(300),
        }}
      />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <span
          className="absolute left-[-1vw] top-6 whitespace-nowrap text-transparent"
          style={{ ...BG_TEXT, WebkitTextStroke: "1.2px var(--ln2)" }}
        >
          about me
        </span>
        <div className="absolute inset-0" style={spot(260)}>
          <span
            className="absolute left-[-1vw] top-6 whitespace-nowrap bg-clip-text text-transparent opacity-90"
            style={{
              ...BG_TEXT,
              backgroundImage:
                "linear-gradient(90deg, var(--a), var(--b), var(--c), var(--d))",
            }}
          >
            about me
          </span>
        </div>
      </div>

      {/* ---------- content ---------- */}
      <div className="relative mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-[clamp(2rem,6vw,6rem)] min-[861px]:grid-cols-[5fr_6fr]">
        {/* portrait */}
        <figure
          ref={fig}
          className="relative m-0 w-full max-w-[400px] justify-self-center min-[861px]:max-w-[480px]"
          style={{ perspective: "1000px" }}
        >
          <div
            className="relative"
            style={{
              transformStyle: "preserve-3d",
              transform: "rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))",
            }}
          >
            <div
              className="relative aspect-[1199/1312] overflow-hidden rounded-[28px] bg-black"
              style={{
                boxShadow:
                  "0 50px 90px -35px color-mix(in srgb, var(--a) 70%, transparent), 0 0 0 1px var(--ln2)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={PORTRAIT}
                alt={`Portrait of ${NAME}`}
                draggable={false}
                className="h-full w-full object-cover object-[50%_25%] transition-[transform,filter] duration-[1900ms] ease-[cubic-bezier(.16,1,.3,1)]"
                style={{
                  transitionDelay: ".25s",
                  transform: inView ? "none" : "scale(1.35)",
                  filter: inView
                    ? "none"
                    : "saturate(0) brightness(.55) blur(8px)",
                }}
              />

              <div
                className="pointer-events-none absolute inset-0 mix-blend-soft-light"
                style={{
                  background:
                    "radial-gradient(circle at var(--gx,50%) var(--gy,50%), rgba(255,255,255,.2), transparent 55%)",
                }}
              />

              {/* strips that slide away */}
              <div className="pointer-events-none absolute inset-0 z-20 flex">
                {Array.from({ length: 8 }).map((_, i) => (
                  <i
                    key={i}
                    className="flex-1 bg-[color:var(--bg)] transition-transform duration-1000 ease-[cubic-bezier(.7,0,.2,1)]"
                    style={{
                      boxShadow: "0 0 0 1px var(--bg)",
                      transformOrigin: i % 2 ? "bottom" : "top",
                      transform: inView ? "scaleY(0)" : "scaleY(1)",
                      transitionDelay: `${i * 0.07 + 0.15}s`,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* floating chips */}
            {[
              {
                cls: "right-[-2%] top-[7%] min-[861px]:right-[-9%]",
                t: 1.5,
                node: "Frontend developer",
              },
              {
                cls: "left-[-4%] top-[46%] min-[861px]:left-[-12%]",
                t: 1.7,
                node: "React · Next.js · GSAP",
              },
              {
                cls: "bottom-[7%] right-[-2%] min-[861px]:right-[-6%]",
                t: 1.9,
                node: (
                  <>
                    <span className="h-2 w-2 animate-[abPulse_2s_infinite] rounded-full bg-[#3ddc97]" />
                    Open to new projects
                  </>
                ),
              },
            ].map((c, i) => (
              <div
                key={i}
                className={`absolute ${c.cls}`}
                style={{
                  opacity: inView ? 1 : 0,
                  transform: inView
                    ? "translateZ(70px)"
                    : "translateZ(70px) scale(.5)",
                  transition: `opacity .6s ease ${c.t}s, transform .9s cubic-bezier(.34,1.56,.64,1) ${c.t}s`,
                }}
              >
                <div
                  className="flex animate-[abFl_5s_ease-in-out_infinite_alternate] items-center gap-2 whitespace-nowrap rounded-full border border-[color:var(--ln2)] px-3.5 py-2 text-sm backdrop-blur-md"
                  style={{
                    animationDelay: `${c.t}s`,
                    background:
                      "color-mix(in srgb, var(--bg) 72%, transparent)",
                  }}
                >
                  {c.node}
                </div>
              </div>
            ))}

            {/* rotating sticker */}
            <div
              aria-hidden
              className="absolute bottom-[-8%] left-[-4%] w-[32%] min-[861px]:left-[-10%]"
              style={{
                transform: inView
                  ? "translateZ(100px)"
                  : "translateZ(100px) scale(0) rotate(-120deg)",
                transition: "transform 1.3s cubic-bezier(.34,1.3,.64,1) 1.4s",
              }}
            >
              <svg
                ref={ring}
                viewBox="0 0 120 120"
                className="block w-full overflow-visible"
              >
                <defs>
                  <path
                    id={`${pid}-cp`}
                    d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0"
                  />
                </defs>
                <circle
                  cx="60"
                  cy="60"
                  r="58"
                  className="fill-[color:var(--bg)] stroke-[color:var(--ln2)]"
                />
                <text
                  className="fill-[color:var(--fg)]"
                  fontSize="9.5"
                  fontWeight="500"
                >
                  <textPath
                    href={`#${pid}-cp`}
                    textLength="272"
                    lengthAdjust="spacing"
                  >
                    frontend developer ✦ web designer ✦ pixel wrangler ✦{" "}
                  </textPath>
                </text>
                <text
                  x="60"
                  y="68"
                  textAnchor="middle"
                  fontSize="22"
                  className="fill-[color:var(--c)]"
                >
                  ✦
                </text>
              </svg>
            </div>
          </div>
        </figure>

        {/* copy */}
        <div className="min-w-0">
          <h2
            id={`${pid}-title`}
            className="m-0 text-[clamp(2.4rem,5.4vw,4.9rem)] font-bold leading-[1.03] tracking-[-.035em]"
            style={DISPLAY}
          >
            {LINES.map(([text, grad], i) => (
              <span
                key={i}
                className="-mb-[.14em] block overflow-hidden pb-[.14em]"
              >
                <span
                  className={`inline-block origin-[0_100%] transition-transform duration-[1100ms] ease-[cubic-bezier(.16,1,.3,1)] ${
                    grad
                      ? "animate-[abFlow_7s_linear_infinite] bg-clip-text text-transparent"
                      : ""
                  }`}
                  style={{
                    transform: inView
                      ? "none"
                      : "translateY(115%) rotate(4deg)",
                    transitionDelay: `${i * 0.13 + 0.25}s`,
                    ...(grad && {
                      backgroundImage:
                        "linear-gradient(100deg, var(--a), var(--b), var(--c), var(--d), var(--a))",
                      backgroundSize: "300% 100%",
                    }),
                  }}
                >
                  {text}
                </span>
              </span>
            ))}
          </h2>

          <p className="mt-7 max-w-[52ch] leading-relaxed text-[color:var(--mu)]">
            {words.map((w, i) => (
              <span key={i}>
                <span
                  className="inline-block transition-[opacity,filter,transform] duration-[800ms] ease-[cubic-bezier(.2,.8,.2,1)]"
                  style={{
                    opacity: inView ? 1 : 0,
                    filter: inView ? "none" : "blur(8px)",
                    transform: inView ? "none" : "translateY(.6em)",
                    transitionDelay: `${1 + i * 0.026}s`,
                  }}
                >
                  {w}
                </span>{" "}
              </span>
            ))}
          </p>

          <div className="mt-10 grid max-w-[34rem] grid-cols-3 gap-5">
            {STATS.map((st, i) => {
              const d = `${1.3 + i * 0.15}s`;
              return (
                <div
                  key={st.label}
                  className="relative border-t border-[color:var(--ln2)] pt-3.5 transition-[opacity,transform] duration-[900ms] ease-[cubic-bezier(.16,1,.3,1)]"
                  style={{
                    opacity: inView ? 1 : 0,
                    transform: inView ? "none" : "translateY(24px)",
                    transitionDelay: d,
                  }}
                >
                  <span
                    className="absolute -top-px left-0 h-0.5 w-full origin-left transition-transform duration-[1200ms] ease-[cubic-bezier(.7,0,.2,1)]"
                    style={{
                      background: "linear-gradient(90deg, var(--a), var(--c))",
                      transform: inView ? "none" : "scaleX(0)",
                      transitionDelay: `${1.4 + i * 0.15}s`,
                    }}
                  />
                  <b
                    className="block text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold leading-none tracking-[-.03em]"
                    style={DISPLAY}
                  >
                    <span
                      ref={(el) => {
                        nums.current[i] = el;
                      }}
                    >
                      0
                    </span>
                    {st.suffix}
                  </b>
                  <small className="mt-1.5 block text-sm leading-snug text-[color:var(--mu)]">
                    {st.label}
                  </small>
                </div>
              );
            })}
          </div>

          <a
            href="#contact"
            onPointerMove={magnet}
            onPointerLeave={unmagnet}
            className="group relative isolate mt-10 inline-flex items-center gap-3 overflow-hidden rounded-full border border-[color:var(--ln2)] px-6 py-3.5 font-medium text-[color:var(--fg)] no-underline outline-none transition-[opacity,transform,color,border-color] duration-300 before:absolute before:inset-0 before:-z-10 before:origin-left before:scale-x-0 before:bg-[linear-gradient(100deg,var(--a),var(--b),var(--c))] before:transition-transform before:duration-[550ms] before:ease-[cubic-bezier(.7,0,.2,1)] hover:border-transparent hover:text-white hover:before:scale-x-100 focus-visible:border-transparent focus-visible:text-white focus-visible:before:scale-x-100"
            style={{
              opacity: inView ? 1 : 0,
              transitionDelay: inView ? "0s" : "1.9s",
            }}
          >
            <span>Let’s make something</span>
            <i className="inline-block not-italic transition-transform duration-700 ease-[cubic-bezier(.34,1.56,.64,1)] group-hover:rotate-180 group-hover:scale-[1.3]">
              ✦
            </i>
          </a>
        </div>
      </div>

      {/* ---------- marquee ---------- */}
      <div
        ref={mq}
        aria-hidden
        className="border-t border-[color:var(--ln)] pb-10 pt-5"
        style={{
          margin: "clamp(4rem,9vw,8rem) calc(clamp(1.25rem,5vw,4.5rem) * -1) 0",
          transform: "skewX(var(--sk,0deg))",
        }}
      >
        {[ROW1, ROW2].map((row, ri) => (
          <div
            key={ri}
            className="overflow-hidden transition-opacity duration-1000"
            style={{ opacity: inView ? 1 : 0, transitionDelay: "2.2s" }}
          >
            <div
              className={`flex w-max animate-[abRun_40s_linear_infinite] hover:[animation-play-state:paused] ${
                ri
                  ? "[animation-direction:reverse] [animation-duration:46s]"
                  : ""
              }`}
            >
              {[...row, ...row].map((w, i) => (
                <span
                  key={i}
                  className={`whitespace-nowrap pr-6 text-[clamp(2.3rem,6vw,5rem)] font-bold leading-tight tracking-[-.03em] after:ml-6 after:align-middle after:text-[.5em] after:text-[color:var(--c)] after:content-['✦'] ${
                    ri ? "text-transparent" : ""
                  }`}
                  style={{
                    ...DISPLAY,
                    ...(ri && { WebkitTextStroke: "1.3px var(--fg)" }),
                  }}
                >
                  {w}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
