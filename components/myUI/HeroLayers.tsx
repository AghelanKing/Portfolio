"use client";
// HeroLayers — "Exploded view"
// The hero is a finished webpage. After the intro it comes apart into its layers in 3D.
//  • Drag to rotate (mouse: any direction, touch: horizontal). Double-click resets the view.
//  • Click (without dragging) to explode / assemble.
//  • Pick a layer in the list to inspect it alone; pick it again to bring the others back.
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as RPE,
  type ReactNode,
} from "react";
import gsap from "gsap";
import CodeName from "./CodeName";

const NAME = "Mohammad Mahdi Aghelan";
const ROLE = "Frontend Developer & Web Designer";
const ABOUT =
  "I design and build websites that feel alive: clear interfaces, careful motion and code I'm proud to read.";
const BLUE = "#1b3dff",
  PINK = "#ff4fa3",
  YELLOW = "#ffd23f",
  PAPER = "#f2efe8",
  INK = "#09090b";
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";
const GAP = 120,
  RX = 54,
  RZ = -14; // distance between layers (px), tilt of the exploded view (deg)
const LAYERS = ["background", "code", "structure", "style", "content"];
const ACC = ["#8a96b3", "#6fe3ff", "#7fa0ff", PINK, PAPER]; // one accent colour per layer
const CODE = `.hero {
  display: grid;
  min-height: 100svh;
  align-content: end;
}

.name {
  font-size: clamp(3.4rem, 12vw, 16rem);
  font-weight: 800;
  letter-spacing: -0.05em;
  line-height: 0.88;
}

useEffect(() => {
  gsap.to(layers, { z: 120 });
}, []);

export default function Hero() {
  return <h1 className="name">{name}</h1>;
}
`;
const TOK =
  /(\b(?:const|export|default|function|return|useEffect)\b)|(\.[a-z]+)|(\b[a-z-]+(?=:))|(-?\d[\w.%-]*)/g;
const TC = ["#b39dff", "#7fb2ff", "#6fe3ff", "#ff9ad5"];
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const dash: CSSProperties = {
  position: "absolute",
  border: "1px dashed rgba(143,170,255,.6)",
  borderRadius: 6,
};
const btn =
  "rounded-full border border-[#f2efe8]/30 bg-[#09090b]/60 px-5 py-2.5 text-sm transition hover:border-[#f2efe8] hover:bg-[#f2efe8]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f2efe8]";

function Code() {
  // tiny syntax highlighter for the code layer
  return (
    <>
      {CODE.split("\n").map((ln, i) => {
        const parts: ReactNode[] = [];
        let last = 0;
        let m: RegExpExecArray | null;

        const regex = new RegExp(TOK.source, TOK.flags);

        while ((m = regex.exec(ln))) {
          if (m.index > last) {
            parts.push(ln.slice(last, m.index));
          }

          parts.push(
            <span
              key={m.index}
              style={{
                color: TC[m.findIndex((g, j) => j > 0 && g !== undefined) - 1],
              }}
            >
              {m[0]}
            </span>,
          );

          last = m.index + m[0].length;
        }

        parts.push(ln.slice(last) || (parts.length ? "" : "\u00a0"));

        return <div key={i}>{parts}</div>;
      })}
    </>
  );
}

function Dbox({ style, label }: { style: CSSProperties; label?: string }) {
  return (
    <div style={{ ...dash, ...style }}>
      {label && (
        <span
          style={{
            position: "absolute",
            left: 6,
            top: 4,
            fontFamily: MONO,
            fontSize: 9,
            color: "rgba(143,170,255,.95)",
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

function Plane({
  i,
  hover,
  solo,
  children,
}: {
  i: number;
  hover: number | null;
  solo: number | null;
  children: ReactNode;
}) {
  const acc = ACC[i],
    on = hover === i || solo === i;
  const dim = (hover !== null && hover !== i) || (solo !== null && solo !== i);
  return (
    <div
      className="absolute inset-0"
      style={{
        transformStyle: "preserve-3d",
        transform: `translateZ(calc(${i - 2} * var(--gap) - var(--zc) * var(--gap)))`,
      }}
    >
      <div
        className="absolute inset-0"
        style={
          {
            transformStyle: "preserve-3d",
            transform: "translateZ(var(--lift))",
            transition: "transform .5s cubic-bezier(.16,1,.3,1), opacity .6s",
            opacity: solo !== null && solo !== i ? 0 : 1,
            pointerEvents: "none",
            "--lift": hover === i && solo === null ? "46px" : "0px",
          } as CSSProperties
        }
      >
        <div
          className="hv-face absolute inset-0 overflow-hidden"
          style={{
            borderRadius: 16,
            border: `1px solid ${on ? acc : acc + "73"}`,
            background: i === 0 ? "#0c0d11" : acc + "0a",
            boxShadow: `0 40px 90px -30px rgba(0,0,0,.9), 0 0 60px ${acc}${on ? "40" : "1a"}`,
            opacity: 0,
            transition: "box-shadow .5s, border-color .4s",
          }}
        >
          {children}
          {[
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ].map(([a, b], k) => (
            <i
              key={k}
              aria-hidden
              className="absolute"
              style={
                {
                  [a ? "right" : "left"]: 12,
                  [b ? "bottom" : "top"]: 12,
                  width: 14,
                  height: 14,
                  borderStyle: "solid",
                  borderColor: acc,
                  borderWidth: `${b ? 0 : 1.5}px ${a ? 1.5 : 0}px ${b ? 1.5 : 0}px ${a ? 0 : 1.5}px`,
                  opacity: 0.85,
                } as CSSProperties
              }
            />
          ))}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: INK,
              opacity: dim && solo === null ? 0.7 : 0,
              transition: "opacity .4s",
            }}
          />
        </div>
        <div
          className="absolute left-0 whitespace-nowrap"
          style={{
            top: "100%",
            marginTop: 10,
            padding: "2px 9px",
            borderRadius: 999,
            background: acc,
            color: INK,
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: 11,
            opacity: "var(--f)",
          }}
        >
          {String(i).padStart(2, "0")} · {LAYERS[i]}
        </div>
      </div>
    </div>
  );
}

export default function HeroLayers() {
  const root = useRef<HTMLElement>(null),
    stage = useRef<HTMLDivElement>(null),
    hud = useRef<HTMLDivElement>(null);
  const st = useRef({
    f: 0,
    sf: 0,
    si: 4,
    exp: false,
    on: false,
    px: 0,
    py: 0,
    tpx: 0,
    tpy: 0,
    vis: true,
    ox: 0,
    oy: 0,
    cox: 0,
    coy: 0,
  });
  const drag = useRef({ down: false, moved: false, x: 0, y: 0 });
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [solo, setSolo] = useState<number | null>(null);

  const tween = (vars: Record<string, number>, d = 1.4) => {
    const s = st.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      Object.assign(s, vars);
    else
      gsap.to(s, {
        ...vars,
        duration: d,
        ease: "power3.inOut",
        overwrite: "auto",
      });
  };
  const go = (exp: boolean) => {
    st.current.exp = exp;
    setOpen(exp);
    tween({ f: exp ? 1 : 0 }, 1.8);
  };
  const reset = () => tween({ ox: 0, oy: 0 }, 1.2);
  const pickLayer = (i: number | null) => {
    setSolo(i);
    setHover(null);
    if (i !== null) st.current.si = i;
    tween(i === null ? { sf: 0 } : { sf: 1, ox: 0, oy: 0 }, 1.2);
  };

  const onDown = (e: RPE<HTMLElement>) => {
    if (!st.current.on || (e.target as Element).closest("button, a")) return;
    drag.current = { down: true, moved: false, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPE<HTMLElement>) => {
    const d = drag.current,
      s = st.current;
    if (!d.down) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) {
      d.moved = true;
      root.current!.style.cursor = "grabbing";
      gsap.killTweensOf(s, "ox,oy");
    }
    d.x = e.clientX;
    d.y = e.clientY;
    s.ox += dx * 0.35;
    if (e.pointerType !== "touch") s.oy = clamp(s.oy - dy * 0.25, -120, 120); // on touch, vertical swipes still scroll the page
  };
  const onUp = () => {
    const d = drag.current;
    if (!d.down) return;
    d.down = false;
    if (root.current) root.current.style.cursor = "";
    if (d.moved) return;
    if (solo !== null) pickLayer(null);
    else go(!st.current.exp);
  };

  useEffect(() => {
    const el = root.current,
      S = stage.current,
      H = hud.current;
    if (!el || !S || !H) return;
    const s = st.current;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const io = new IntersectionObserver(([e]) => {
      s.vis = e.isIntersecting;
    });
    io.observe(el);
    const onPtr = (e: PointerEvent) => {
      s.tpx = e.clientX / window.innerWidth - 0.5;
      s.tpy = e.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("pointermove", onPtr);

    let raf = 0;
    let t0: number | null = null;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);

      if (!s.vis) return;

      if (t0 === null) {
        t0 = now;
      }

      const k = reduce ? 1 : 0.1,
        f = s.f,
        sf = s.sf,
        t = reduce ? 0 : (now - t0) / 1000;

      s.px += (s.tpx - s.px) * k;
      s.py += (s.tpy - s.py) * k;
      s.cox += (s.ox - s.cox) * k;
      s.coy += (s.oy - s.coy) * k;
      const gap = 0.6 + f * (GAP + Math.sin(t * 0.5) * 8); // the layers slowly breathe
      const rx = clamp(lerp(f * RX, 26, sf) + s.coy - s.py * 6 * f, -20, 100);
      const rz =
        lerp(f * RZ, -6, sf) +
        s.cox +
        s.px * 8 * f +
        Math.sin(t * 0.25) * 2.5 * f;
      S.style.transform = `scale(${lerp(1 - 0.14 * f, 1, sf)}) rotateX(${rx}deg) rotateZ(${rz}deg)`;
      S.style.setProperty("--gap", `${gap}px`);
      S.style.setProperty("--f", String(f));
      S.style.setProperty("--rail", String(f * (1 - sf)));
      S.style.setProperty("--zc", String((s.si - 2) * sf)); // brings the inspected layer to the centre
      H.textContent = `rx ${rx.toFixed(0)}°  rz ${((((rz % 360) + 540) % 360) - 180).toFixed(0)}°  gap ${gap.toFixed(0)}px${sf > 0.5 ? `  solo ${LAYERS[s.si]}` : ""}`;
    };
    raf = requestAnimationFrame(loop);

    const explodeAfterName = () => {
      if (!s.on || s.exp) return;

      s.exp = true;
      setOpen(true);

      if (reduce) {
        gsap.set(s, { f: 1 });
        return;
      }

      gsap.to(s, {
        f: 1,
        duration: 2.4,
        ease: "power3.inOut",
        overwrite: "auto",
      });
    };

    window.addEventListener("hero:name-animation-complete", explodeAfterName);

    const reveal = () => {
      if (s.on) return;

      s.on = true;

      const faces = Array.from(el.querySelectorAll(".hv-face"));

      if (reduce) {
        gsap.set(faces, { opacity: 1 });
      } else {
        gsap.fromTo(
          faces,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 1,
            stagger: 0.12,
            ease: "power2.out",
          },
        );
      }

      // Start CodeName only after the assembled Hero is revealed.
      window.dispatchEvent(new Event("hero:reveal"));
    };

    // sync with <Intro/>: start when it opens, finishes or is skipped
    let timer: ReturnType<typeof setTimeout> | undefined,
      mo: MutationObserver | undefined;
    window.addEventListener("intro:reveal", reveal);
    const startRaf = requestAnimationFrame(() => {
      const ix = document.querySelector(".ix-root"),
        mode = ix?.getAttribute("data-intro");
      if (!ix || (mode !== "play" && mode !== null)) {
        reveal();
        return;
      }
      timer = setTimeout(reveal, 12000);
      mo = new MutationObserver(() => {
        const m = ix.getAttribute("data-intro");
        if (m === "done" || m === "skip") reveal();
      });
      mo.observe(ix, { attributes: true, attributeFilter: ["data-intro"] });
    });

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(startRaf);
      clearTimeout(timer);
      mo?.disconnect();
      io.disconnect();
      window.removeEventListener(
        "hero:name-animation-complete",
        explodeAfterName,
      );
      gsap.killTweensOf(s);
      window.removeEventListener("intro:reveal", reveal);
      window.removeEventListener("pointermove", onPtr);
    };
  }, []);

  return (
    <section
      ref={root}
      className="relative isolate h-svh min-h-136 w-full cursor-grab select-none overflow-hidden"
      style={{ background: INK, color: PAPER, touchAction: "pan-y" }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onDoubleClick={(e) => {
        if ((e.target as Element).closest("button, a")) return;
        reset();
      }}
    >
      <style>{"@keyframes hvScan{from{top:-2%}to{top:102%}}"}</style>

      <div
        className="pointer-events-none absolute inset-0 grid place-items-center"
        style={{ perspective: "2200px", perspectiveOrigin: "50% 45%" }}
      >
        <div
          ref={stage}
          style={
            {
              position: "relative",
              width: "var(--w)",
              height: "var(--h)",
              transformStyle: "preserve-3d",
              transform: "scale(1)",
              marginTop: "-2vh",
              "--w": "min(92vw, 1440px)",
              "--h": "min(70svh, 860px)",
              "--gap": "0.6px",
              "--f": "0",
              "--rail": "0",
              "--zc": "0",
            } as CSSProperties
          }
        >
          {[
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ].map(([a, b], k) => (
            <div
              key={k}
              aria-hidden
              className="absolute"
              style={{
                left: a ? "100%" : 0,
                top: b ? "100%" : 0,
                height: "calc(4 * var(--gap))",
                borderLeft: "1px dashed rgba(242,239,232,.3)",
                transformOrigin: "top left",
                transform: "translateZ(calc(-2 * var(--gap))) rotateX(90deg)",
                opacity: "var(--rail)",
              }}
            />
          ))}

          <Plane i={0} hover={hover} solo={solo}>
            <div
              aria-hidden
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "radial-gradient(rgba(255,255,255,.16) 1px, transparent 1.5px), radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,.55))",
                backgroundSize: "24px 24px, 100% 100%",
              }}
            />
            <div
              aria-hidden
              className="absolute left-1/2 top-0 h-full w-px"
              style={{ background: "rgba(255,255,255,.08)" }}
            />
            <div
              aria-hidden
              className="absolute left-0 top-1/2 h-px w-full"
              style={{ background: "rgba(255,255,255,.08)" }}
            />
            <div
              aria-hidden
              className="absolute left-0 h-0.5 w-full"
              style={{
                background:
                  "linear-gradient(90deg,transparent,#6fe3ff,transparent)",
                opacity: 0.35,
                animation: "hvScan 7s linear infinite",
              }}
            />
          </Plane>

          <Plane i={1} hover={hover} solo={solo}>
            <div
              aria-hidden
              className="absolute inset-0 overflow-hidden p-6"
              style={{
                columnCount: 2,
                columnGap: "2.5rem",
                fontFamily: MONO,
                fontSize: "clamp(8px, calc(var(--w) * 0.0095), 13px)",
                lineHeight: 1.6,
                color: "rgba(255,255,255,.3)",
              }}
            >
              {[0, 1, 2].map((n) => (
                <pre
                  key={n}
                  style={{
                    margin: "0 0 1rem",
                    whiteSpace: "pre-wrap",
                    font: "inherit",
                    opacity: 0.8,
                  }}
                >
                  <Code />
                </pre>
              ))}
            </div>
          </Plane>

          <Plane i={2} hover={hover} solo={solo}>
            <div
              aria-hidden
              className="absolute inset-0"
              style={{ opacity: 0.7 }}
            >
              <Dbox
                label="header"
                style={{ left: "3%", right: "3%", top: "4%", height: "9%" }}
              />
              <Dbox
                style={{ left: "4.5%", top: "6%", width: "8%", height: "5%" }}
                label="logo"
              />
              {[0, 1, 2].map((n) => (
                <Dbox
                  key={n}
                  style={{
                    right: `${4.5 + n * 7}%`,
                    top: "6.5%",
                    width: "5%",
                    height: "4%",
                  }}
                />
              ))}
              <Dbox
                label="hero"
                style={{ left: "3%", right: "3%", top: "19%", bottom: "24%" }}
              />
              <Dbox
                style={{
                  left: "3%",
                  bottom: "9%",
                  width: "34%",
                  height: "3.5%",
                }}
              />
              <Dbox
                style={{
                  left: "3%",
                  bottom: "4%",
                  width: "22%",
                  height: "3.5%",
                }}
              />
              <Dbox
                label="cta"
                style={{
                  right: "3%",
                  bottom: "5%",
                  width: "12%",
                  height: "7%",
                  borderRadius: 999,
                }}
              />
            </div>
          </Plane>

          <Plane i={3} hover={hover} solo={solo}>
            <div aria-hidden className="absolute inset-0">
              <div
                className="absolute rounded-full"
                style={{
                  right: "7%",
                  top: "10%",
                  width: "34%",
                  aspectRatio: "1",
                  background: `radial-gradient(circle at 30% 28%, #5f7bff, ${BLUE} 55%, #0b1fa8)`,
                }}
              />
              <div
                className="absolute"
                style={{
                  left: "47%",
                  bottom: "9%",
                  width: "28%",
                  height: "25%",
                  borderRadius: 32,
                  background: `linear-gradient(135deg, #ff7cc0, ${PINK} 55%, #d4236f)`,
                  transform: "rotate(-8deg)",
                }}
              />
              <div
                className="absolute rounded-full"
                style={{
                  left: "7%",
                  top: "19%",
                  width: "8%",
                  aspectRatio: "1",
                  background: `radial-gradient(circle at 30% 30%, #ffe88a, ${YELLOW})`,
                }}
              />
              <div
                className="absolute rounded-full"
                style={{
                  left: "30%",
                  top: "9%",
                  width: "16%",
                  aspectRatio: "1",
                  border: `2px solid ${PAPER}`,
                }}
              />
              <div
                className="absolute inset-0 flex flex-col"
                style={{
                  padding: "calc(var(--w) * 0.035)",
                  transform:
                    "translate(calc(var(--w) * 0.014), calc(var(--w) * -0.014))",
                }}
              >
                <div
                  style={{
                    visibility: "hidden",
                    fontSize: "max(11px, calc(var(--w) * 0.0115))",
                  }}
                >
                  x
                </div>
                <div
                  style={{
                    marginTop: "auto",
                    fontSize: "calc(var(--w) * 0.112)",
                    lineHeight: 0.88,
                    fontWeight: 800,
                    letterSpacing: "-0.05em",
                    color: "transparent",
                    WebkitTextStroke: "1.5px rgba(255,255,255,.45)",
                  }}
                >
                  {NAME}
                </div>
                <p
                  style={{
                    visibility: "hidden",
                    marginTop: "calc(var(--w) * 0.02)",
                    maxWidth: "calc(var(--w) * 0.34)",
                    fontSize: "max(12px, calc(var(--w) * 0.0125))",
                    lineHeight: 1.6,
                  }}
                >
                  {ABOUT}
                </p>
              </div>
            </div>
          </Plane>

          <Plane i={4} hover={hover} solo={solo}>
            <div
              className="absolute inset-0 flex flex-col"
              style={{ padding: "calc(var(--w) * 0.035)" }}
            >
              <div
                className="flex justify-between gap-4"
                style={{
                  fontSize: "max(11px, calc(var(--w) * 0.0115))",
                  color: "rgba(242,239,232,.8)",
                }}
              >
                <span>Portfolio 2026</span>
                <span>{ROLE}</span>
              </div>
              <h1
                data-magnetic
                data-magnetic-factor="0.03"
                style={{
                  margin: 0,
                  marginTop: "auto",
                  fontSize: "calc(var(--w) * 0.112)",
                  lineHeight: 0.88,
                  fontWeight: 800,
                  letterSpacing: "-0.05em",
                }}
              >
                <CodeName text={NAME} />
              </h1>
              <p
                style={{
                  marginTop: "calc(var(--w) * 0.02)",
                  maxWidth: "calc(var(--w) * 0.34)",
                  fontSize: "max(12px, calc(var(--w) * 0.0125))",
                  lineHeight: 1.6,
                  color: "rgba(242,239,232,.78)",
                }}
              >
                {ABOUT}
              </p>
            </div>
          </Plane>
        </div>
      </div>

      <div
        ref={hud}
        aria-hidden
        className="pointer-events-none absolute left-5 top-5"
        style={{
          fontFamily: MONO,
          fontSize: 11,
          color: "rgba(242,239,232,.45)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-5 top-5 hidden text-right sm:block"
        style={{
          fontFamily: MONO,
          fontSize: 11,
          color: "rgba(242,239,232,.45)",
        }}
      >
        Drag to rotate. Click to explode. Pick a layer to inspect.
      </div>

      <ul
        aria-label="Layers"
        className="absolute bottom-19 left-0 right-0 flex list-none justify-center gap-2 overflow-x-auto px-4 sm:bottom-auto sm:left-5 sm:right-auto sm:top-1/2 sm:block sm:-translate-y-1/2 sm:overflow-visible sm:px-0"
        style={{
          margin: 0,
          fontFamily: MONO,
          fontSize: 11,
          opacity: open ? 1 : 0,
          pointerEvents: open ? "auto" : "none",
          transition: "opacity .6s",
        }}
      >
        {[4, 3, 2, 1, 0].map((i) => {
          const on = solo === i || hover === i;
          return (
            <li key={i}>
              <button
                type="button"
                aria-pressed={solo === i}
                onClick={() => pickLayer(solo === i ? null : i)}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="flex items-center gap-2 whitespace-nowrap py-1.5 text-left transition-colors"
                style={{ color: on ? PAPER : "rgba(242,239,232,.5)" }}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: ACC[i], opacity: on ? 1 : 0.5 }}
                />
                {String(i).padStart(2, "0")} {LAYERS[i]}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="absolute bottom-[clamp(1rem,3vh,2rem)] left-1/2 flex w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap justify-center gap-3">
        <a data-magnetic href="#contact" className={`${btn} text-center`}>
          Contact Me
        </a>
        <button
          type="button"
          aria-pressed={open}
          onClick={() => (solo !== null ? pickLayer(null) : go(!open))}
          className={btn}
        >
          {solo !== null
            ? "Show all layers"
            : open
              ? "Assemble the page"
              : "Explode the page"}
        </button>
        <button type="button" onClick={reset} className={btn}>
          Reset view
        </button>
      </div>
    </section>
  );
}
