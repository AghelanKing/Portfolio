"use client";

import {
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  SiGit,
  SiGithub,
  SiNodedotjs,
  SiSupabase,
  SiTailwindcss,
  SiVercel,
} from "react-icons/si";
import {
  SiHtml5,
  SiJavascript,
  SiNextdotjs,
  SiReact,
  SiTypescript,
} from "react-icons/si";
import { FaCss3 } from "react-icons/fa";
import type { IconType } from "react-icons";
import {
  EXTRA,
  EXTRA_COLORS,
  PASS,
  SCROLL_VH,
  TECHS,
  extraLayout,
} from "./skills-scene/config";
import { DISPLAY, GRADIENT, TITLE, VARS, spot } from "./skills-scene/theme";
import type { SceneProgress } from "./skills-scene/SkillsScene";

import { PROJECTS_VH } from "./skills-scene/projects/data";
import { ProjectsOverlay, StaticProjects } from "./skills-scene/projects/ProjectsDom";
import { MILESTONES, TIMELINE_VH } from "./skills-scene/timeline/data";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/* WebGL only in the browser, never during SSR */
const SkillsScene = dynamic(() => import("./skills-scene/SkillsScene"), {
  ssr: false,
});

const TECH_ICONS: Record<string, IconType> = {
  html: SiHtml5,
  css: FaCss3,
  js: SiJavascript,
  ts: SiTypescript,
  react: SiReact,
  next: SiNextdotjs,
};
const EXTRA_ICONS: {
  name: (typeof EXTRA)[number];
  Icon: IconType;
  color: string;
}[] = [
  { name: "Tailwind CSS", Icon: SiTailwindcss, color: "#06B6D4" },
  { name: "Git", Icon: SiGit, color: "#F05032" },
  { name: "GitHub", Icon: SiGithub, color: "#FFFFFF" },
  { name: "Node.js", Icon: SiNodedotjs, color: "#5FA04E" },
  { name: "Vercel", Icon: SiVercel, color: "#FFFFFF" },
  { name: "Supabase", Icon: SiSupabase, color: "#3FCF8E" },
];

/* ---------- capability detection (hydration-safe external store) ---------- */
type Mode = "pending" | "full-desktop" | "full-mobile" | "static";
let glOk: boolean | null = null;
const hasWebGL = () => {
  if (glOk !== null) return glOk;
  try {
    const c = document.createElement("canvas");
    // three r163+ is WebGL2-only, and the glyph shader uses texelFetch
    const gl = c.getContext("webgl2") as WebGL2RenderingContext | null;
    glOk = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    glOk = false;
  }
  return glOk;
};
const subscribe = (cb: () => void) => {
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  addEventListener("resize", cb);
  return () => {
    mq.removeEventListener("change", cb);
    removeEventListener("resize", cb);
  };
};
const snapshot = (): Mode => {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weak =
    (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2;
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    weak ||
    !hasWebGL()
  )
    return "static";
  return innerWidth <= 860 ? "full-mobile" : "full-desktop";
};

const pad = (n: number) => String(n).padStart(2, "0");

export default function Skills() {
  const mode = useSyncExternalStore(
    subscribe,
    snapshot,
    () => "pending" as Mode,
  );
  return mode === "static" ? (
    <>
      <StaticSkills />
      <StaticTimeline />
      <StaticProjects />
    </>
  ) : (
    <CinematicSkills
      mobile={mode === "full-mobile"}
      ready={mode !== "pending"}
    />
  );
}

/* ====================================================================
   Cinematic version: one pinned stage, scroll drives a 3D camera journey
==================================================================== */
function CinematicSkills({
  mobile,
  ready,
}: {
  mobile: boolean;
  ready: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const progress = useRef<SceneProgress>({ t: 0, entry: 0, q: 0, r: 0, rd: 0 });
  const pid = useId().replace(/:/g, "");
  const [active, setActive] = useState(false);
  const [near, setNear] = useState(false);

  /* mount WebGL only when the section is a couple of screens away (not during the Intro),
     and run the render loop only while it is actually near the viewport */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const far = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true);
          far.disconnect();
        }
      },
      { rootMargin: "1600px 0px" },
    );
    const vis = new IntersectionObserver(([e]) => setActive(e.isIntersecting), {
      rootMargin: "200px",
    });
    far.observe(el);
    vis.observe(el);
    return () => {
      far.disconnect();
      vis.disconnect();
    };
  }, []);

  /* Intro locks scroll while it plays. Refresh ScrollTrigger when it ends. */
  useEffect(() => {
    if (!ready) return;
    const refresh = () => ScrollTrigger.refresh();
    const intro = document.querySelector<HTMLElement>(".ix-root");
    if (!intro || intro.getAttribute("data-intro") !== "play") {
      const id = requestAnimationFrame(refresh);
      return () => cancelAnimationFrame(id);
    }
    const onReveal = () => refresh();
    window.addEventListener("intro:reveal", onReveal);
    const mo = new MutationObserver(() => {
      if (intro.getAttribute("data-intro") !== "play") refresh();
    });
    mo.observe(intro, { attributes: true, attributeFilter: ["data-intro"] });
    return () => {
      window.removeEventListener("intro:reveal", onReveal);
      mo.disconnect();
    };
  }, [ready]);

  /* pointer spotlight on the title (same effect as AboutMe) */
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    el.addEventListener("pointermove", move);
    return () => el.removeEventListener("pointermove", move);
  }, []);

  /* ---------------- scroll progress → 3D world ----------------
     Two triggers write to the same ref the scene reads, nothing else drives the camera:
       1. master  (pinned, 0..1)  the whole journey
       2. entry   (unpinned)      About Me's last screen → Skills, while the stage rises into view */
  useGSAP(
    () => {
      if (!ready) return;
      const state = progress.current;
      state.t = 0;
      state.entry = 0;
      state.q = 0;
      state.r = 0;
      state.rd = 0;
      const vh = mobile ? SCROLL_VH.mobile : SCROLL_VH.desktop;
      const START = 1.03; // just after the last toolbox label

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: stage.current,
          start: "top top",
          end: () =>
            `+=${Math.round((START * vh + TIMELINE_VH + PROJECTS_VH) * window.innerHeight)}`,
          pin: true,
          scrub: true, // 1:1 with the scroll position; Lenis provides the smoothing
          invalidateOnRefresh: true,
        },
      });

      tl.to(state, { t: 1, duration: 1, ease: "none" }, 0);
      tl.fromTo(
        "[data-rail]",
        { scaleX: 0 },
        { scaleX: 1, duration: START + (TIMELINE_VH + PROJECTS_VH) / vh },
        0,
      );
      // the progress line leaves with the 3D world, so it never sits on the seam with Contact
      tl.to("[data-rail-track]", { autoAlpha: 0, duration: (PROJECTS_VH * 0.06) / vh }, START + (TIMELINE_VH + PROJECTS_VH * 0.86) / vh);
      tl.to(state, { q: 1, duration: TIMELINE_VH / vh }, START);
      tl.to(state, { r: 1, duration: PROJECTS_VH / vh }, START + TIMELINE_VH / vh);
      tl.to("[data-finale]", { autoAlpha: 0, duration: 0.03 }, START);
      const D = TIMELINE_VH / vh;
      tl.fromTo(
        "[data-jt]",
        { autoAlpha: 0, scale: 0.94, filter: "blur(10px)" },
        {
          autoAlpha: 1,
          scale: 1,
          filter: "blur(0px)",
          duration: 0.09 * D,
          ease: "power2.out",
        },
        START + 0.08 * D,
      );
      tl.to(
        "[data-jt]",
        {
          autoAlpha: 0,
          yPercent: -12,
          scale: 1.08,
          filter: "blur(10px)",
          duration: 0.07 * D,
          ease: "power2.in",
        },
        START + 0.23 * D,
      );

      // title leaves as the camera starts to fly
      tl.to("[data-hint]", { autoAlpha: 0, duration: 0.03 }, 0.012);
      tl.to(
        "[data-title]",
        {
          autoAlpha: 0,
          yPercent: -12,
          scale: 1.08,
          filter: "blur(10px)",
          duration: 0.06,
          ease: "power2.in",
        },
        0.015,
      );

      // station captions appear as the camera approaches and leave after the fly-by
      TECHS.forEach((t, i) => {
        const p = PASS[i];
        const cap = `[data-cap="${t.id}"]`;
        tl.fromTo(
          cap,
          { autoAlpha: 0, y: 36, filter: "blur(8px)" },
          {
            autoAlpha: 1,
            y: 0,
            filter: "blur(0px)",
            duration: 0.026,
            ease: "power2.out",
          },
          p - 0.062,
        );
        tl.to(
          cap,
          {
            autoAlpha: 0,
            y: -26,
            filter: "blur(8px)",
            duration: 0.022,
            ease: "power2.in",
          },
          p + 0.026,
        );
      });

      // finale: toolbox labels appear once the code has assembled the logos (t ≈ 0.87)
      const O = 0.885;
      tl.fromTo(
        "[data-extra-head]",
        { autoAlpha: 0, y: 30 },
        { autoAlpha: 1, y: 0, duration: 0.04, ease: "power3.out" },
        O,
      );
      tl.fromTo(
        "[data-extra-item]",
        { autoAlpha: 0, y: 20 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.05,
          stagger: 0.012,
          ease: "power3.out",
        },
        O + 0.02,
      );
      tl.fromTo(
        "[data-extra-bar]",
        { scaleX: 0 },
        { scaleX: 1, duration: 0.05, stagger: 0.012, ease: "power3.inOut" },
        O + 0.025,
      );

      /* ----- entrance: the dark space simply fades in as the stage rises out of About Me ----- */
      const entry = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: stage.current,
          start: "top 94%",
          end: "top top",
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
      entry.to(state, { entry: 1, duration: 1 }, 0);
      entry.fromTo(
        "[data-scene]",
        { opacity: 0 },
        { opacity: 1, duration: 0.8 },
        0.1,
      );
    },
    { scope: root, dependencies: [ready, mobile] },
  );

  const slots = extraLayout(mobile);

  return (
    <section
      ref={root}
      id="skills"
      aria-labelledby={`${pid}-title`}
      style={VARS}
      className="sk relative isolate bg-(--bg) text-(--fg)"
    >
      <div ref={stage} className="relative h-svh w-full overflow-hidden">
        {/* dot grid, same as AboutMe */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-20"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,.28) 1px, transparent 1.5px)",
            backgroundSize: "24px 24px",
            ...spot(300),
          }}
        />

        {/* 3D scene: fades in while the stage rises out of About Me */}
        <div
          data-scene
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10"
          style={{ opacity: 0 }}
        >
          {ready && near && (
            <Suspense fallback={null}>
              <SkillsScene
                progress={progress}
                active={active}
                mobile={mobile}
              />
            </Suspense>
          )}
        </div>

        {/* title */}
        <div
          data-title
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-6 will-change-transform"
        >
          <div className="relative">
            <h2
              id={`${pid}-title`}
              className="m-0 select-none text-center uppercase text-transparent"
              style={{ ...TITLE, WebkitTextStroke: "1.2px var(--ln2)" }}
            >
              <span className="block">Digital Developer</span>
              <span className="block">Universe</span>
            </h2>
            <div
              aria-hidden
              className="absolute inset-0 grid place-items-center"
              style={spot(320)}
            >
              <span
                className="select-none text-center uppercase bg-clip-text text-transparent opacity-95"
                style={{ ...TITLE, backgroundImage: GRADIENT }}
              >
                <span className="block">Digital Developer</span>
                <span className="block">Universe</span>
              </span>
            </div>
          </div>
        </div>

        {/* scroll hint */}
        <p
          data-hint
          aria-hidden
          className="absolute inset-x-0 bottom-[clamp(2.5rem,7vh,4.5rem)] z-20 m-0 text-center text-sm text-(--mu)"
        >
          <span className="mr-2 text-(--c)">✦</span>Scroll: fly through the
          Digital Developer Universe
        </p>

        {/* captions (real DOM; the screen-reader list is below) */}
        {TECHS.map((t, i) => (
          <div
            key={t.id}
            data-cap={t.id}
            aria-hidden
            className="pointer-events-none absolute inset-0 z-20 flex items-end px-[clamp(1.25rem,5vw,4.5rem)] pb-[clamp(5rem,12vh,8rem)] min-[861px]:items-center min-[861px]:pb-0"
            style={{ opacity: 0, visibility: "hidden" }}
          >
            <div
              className={`mx-auto flex w-full max-w-300 ${t.side === "left" ? "min-[861px]:justify-end" : "min-[861px]:justify-start"}`}
            >
              <div className="w-full max-w-136 min-[861px]:w-[min(34rem,42%)]">
                <span className="text-sm tracking-[.2em] text-(--mu)">
                  {pad(i + 1)} / {pad(TECHS.length)}
                </span>
                <h3
                  className="m-0 mt-3 text-[clamp(2.4rem,6vw,5rem)] font-bold leading-[1.02] tracking-[-.035em]"
                  style={DISPLAY}
                >
                  {t.name}
                </h3>
                <span
                  className="mt-5 block h-0.5 w-20"
                  style={{
                    background: `linear-gradient(90deg, ${t.color}, transparent)`,
                  }}
                />
                <p className="mt-5 max-w-[40ch] leading-relaxed text-(--mu)">
                  {t.blurb}
                </p>
              </div>
            </div>
          </div>
        ))}

        {/* finale: the logos are built in 3D from code; the DOM carries heading + names.
            Positions use the same fractions of the stage width as the 3D layout (cqw). */}
        <div
          data-finale
          className="pointer-events-none absolute inset-0 z-20"
          style={{ containerType: "inline-size" }}
        >
          <h3
            data-extra-head
            className="absolute inset-x-0 top-[clamp(4rem,12vh,7rem)] m-0 px-6 text-center text-[clamp(2rem,4.6vw,4rem)] font-bold leading-[1.05] tracking-[-.035em]"
            style={{ ...DISPLAY, opacity: 0, visibility: "hidden" }}
          >
            Also in my{" "}
            <span
              className="bg-clip-text text-transparent"
              style={{ backgroundImage: GRADIENT }}
            >
              toolbox
            </span>
          </h3>
          {EXTRA.map((name, g) => {
            const s = slots[g];
            return (
              <div
                key={name}
                data-extra-item
                className="absolute -translate-x-1/2 text-center"
                style={{
                  left: `calc(50% + ${(s.x * 100).toFixed(2)}cqw)`,
                  top: `calc(50% + ${((-s.y + s.size / 2 + 0.03) * 100).toFixed(2)}cqw)`,
                  opacity: 0,
                  visibility: "hidden",
                }}
              >
                <span className="block whitespace-nowrap text-[clamp(.85rem,1.5vw,1.2rem)] font-medium tracking-[-.01em]">
                  {name}
                </span>
                <span
                  data-extra-bar
                  className="mx-auto mt-2 block h-0.5 w-10 origin-left"
                  style={{
                    background: `linear-gradient(90deg, ${EXTRA_COLORS[g]}, transparent)`,
                  }}
                />
              </div>
            );
          })}
        </div>

        <div
          data-jt
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-6"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <div className="relative">
            <h2
              className="m-0 select-none text-center uppercase text-transparent"
              style={{
                ...TITLE,
                WebkitTextStroke: "1.2px rgba(242,239,232,.55)",
              }}
            >
              <span className="block">My</span>
              <span className="block">Journey</span>
            </h2>
            <div
              aria-hidden
              className="absolute inset-0 grid place-items-center"
              style={spot(320)}
            >
              <span
                className="select-none bg-clip-text text-center uppercase text-transparent"
                style={{ ...TITLE, backgroundImage: GRADIENT }}
              >
                <span className="block">My</span>
                <span className="block">Journey</span>
              </span>
            </div>
          </div>
          <p className="mt-8 max-w-[34ch] text-center text-[clamp(1.05rem,1.6vw,1.35rem)] leading-relaxed">
            From learning my first lines of code to building real-world
            projects.
          </p>
        </div>

        <ProjectsOverlay />

        {/* progress rail */}
        <div
          aria-hidden
          data-rail-track
          className="absolute bottom-0 left-0 right-0 z-20 h-px bg-(--ln)"
        >
          <div
            data-rail
            className="h-full origin-left"
            style={{
              background:
                "linear-gradient(90deg, var(--a), var(--b), var(--c))",
              transform: "scaleX(0)",
            }}
          />
        </div>
      </div>

      {/* the full list for assistive tech, always in the DOM */}
      <ul className="sr-only">
        {TECHS.map((t) => (
          <li key={t.id}>
            {t.name}: {t.blurb}
          </li>
        ))}
        {EXTRA.map((n) => (
          <li key={n}>{n}</li>
        ))}
        {MILESTONES.map((m) => (
          <li key={m.title}>
            {m.date}, {m.title}: {m.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StaticTimeline() {
  return (
    <section
      id="journey"
      aria-label="Timeline"
      style={VARS}
      className="bg-(--bg)px-6 py-24 text-(--fg)"
    >
      <h2 className="mx-auto mb-12 max-w-2xl text-5xl font-extrabold uppercase">
        My Journey
      </h2>
      <ol className="mx-auto max-w-2xl space-y-10 border-l border-(--ln2) pl-6">
        {MILESTONES.map((m) => (
          <li key={m.title}>
            <p className="text-sm text-(--d)">{m.date}</p>
            <h3 className="text-2xl font-bold">{m.title}</h3>
            <p className="text-(--mu)">{m.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ====================================================================
   Static version: reduced motion, no WebGL, or very weak device
==================================================================== */
function StaticSkills() {
  const pid = useId().replace(/:/g, "");
  return (
    <section
      id="skills"
      aria-labelledby={`${pid}-title`}
      style={VARS}
      className="relative isolate overflow-hidden bg-(--bg)bg-[color:var(--bg)] px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(5rem,11vw,10rem)] text-(--fg)"
    >
      <div className="mx-auto max-w-300">
        <h2
          id={`${pid}-title`}
          className="m-0 text-[clamp(3.5rem,12vw,9rem)] font-extrabold uppercase leading-[.9] tracking-tighter"
          style={DISPLAY}
        >
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: GRADIENT }}
          >
            Skills
          </span>
        </h2>
        <ul className="m-0 mt-14 grid list-none grid-cols-1 gap-x-8 gap-y-10 p-0 min-[620px]:grid-cols-2 min-[861px]:grid-cols-3">
          {TECHS.map((t) => {
            const Icon = TECH_ICONS[t.id];
            return (
              <li key={t.id} className="border-t border-(--ln2) pt-5">
                <Icon
                  aria-hidden
                  className="mb-4 h-10 w-10"
                  style={{ color: t.color }}
                />
                <h3
                  className="m-0 text-3xl font-bold tracking-[-.03em]"
                  style={DISPLAY}
                >
                  {t.name}
                </h3>
                <p className="mt-2 leading-relaxed text-(--mu)">{t.blurb}</p>
              </li>
            );
          })}
        </ul>
        <ul className="m-0 mt-16 flex list-none flex-wrap gap-3 p-0">
          {EXTRA_ICONS.map(({ name, Icon, color }) => (
            <li
              key={name}
              className="flex items-center gap-2 rounded-full border border-(--ln2) px-4 py-2 text-sm"
            >
              <Icon aria-hidden style={{ color }} />
              {name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
