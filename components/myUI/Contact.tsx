"use client";

/** Contact: plain 2D. After the dark 3D exit, a paper page opens from a circle. Everything follows scroll. */
import { useEffect, useRef, useState } from "react";

const EMAIL = "aghelan945@gmail.com";
const CHANNELS = [
  {
    name: "Telegram",
    handle: "@Aghelanking1357",
    href: "https://t.me/Aghelanking1357",
    color: "#1b3dff",
    ink: "#f2efe8",
  },
  {
    name: "Instagram",
    handle: "@aghelan.developer",
    href: "https://instagram.com/aghelan.developer",
    color: "#ff4fa3",
    ink: "#09090b",
  },
  {
    name: "GitHub",
    handle: "AghelanKing",
    href: "https://github.com/AghelanKing",
    color: "#09090b",
    ink: "#f2efe8",
  },
];
const DISPLAY = {
  fontFamily: '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif',
};
/* The pinned stage adds one viewport of height (its own size) to the page. Pulling Contact up by
   that same 100svh puts its top exactly at the end of the pin: the paper stays closed during the
   whole 3D exit and opens from the middle of the screen only after the exit has finished.
   In the static fallback none of this applies. */
const CSS = `
body:has([data-rail-track]) .ct{margin-top:-100svh}
body:has([data-rail-track]) .ct-space{height:100svh}
body:has([data-rail-track]) .ct-anchor{top:100svh}
`;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export default function Contact() {
  const root = useRef<HTMLElement>(null);
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");

  useEffect(() => {
    const el = root.current!;
    const paper = el.querySelector<HTMLElement>("[data-paper]")!;
    const space = el.querySelector<HTMLElement>(".ct-space")!;
    const word = el.querySelector<HTMLElement>("[data-word]")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const hold = space.offsetHeight; // > 0 only when we come out of the portal
      const top = el.getBoundingClientRect().top;
      const open = still.matches
        ? 1
        : clamp(hold ? -top / hold : (vh * 0.75 - top) / (vh * 0.75));
      // a circle from the centre of the screen that grows until it covers it, then the clip is removed
      paper.style.clipPath =
        open >= 1
          ? "none"
          : `circle(${(Math.pow(open, 1.3) * 80).toFixed(2)}vmax at 50% 50svh)`;
      const rise = still.matches
        ? 1
        : clamp(
            (vh - word.getBoundingClientRect().top) /
              (word.offsetHeight * 0.95),
          );
      word.style.setProperty("--w", rise.toFixed(3));
    };
    const request = () => {
      raf ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopy("done");
    } catch {
      setCopy("failed");
    }
    window.setTimeout(() => setCopy("idle"), 2200);
  };

  const pill =
    "inline-flex min-h-12 items-center rounded-full border border-[#09090b] px-7 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1b3dff]";

  return (
    <section
      ref={root}
      aria-labelledby="contact-title"
      className="ct pointer-events-none relative z-10"
    >
      <style>{CSS}</style>
      <span id="contact" className="ct-anchor absolute top-0" />
      {/* keyboard focus inside shows the whole page even mid-transition */}
      <div
        data-paper
        className="pointer-events-auto sticky top-0 flex min-h-svh flex-col bg-[#f2efe8] text-[#09090b] focus-within:[clip-path:none]!"
      >
        <div className="px-[clamp(1.25rem,5vw,5rem)] pt-[clamp(4rem,12vh,9rem)]">
          <p className="m-0 font-mono text-xs tracking-[.2em] text-[#09090b]/60">
            {"return <Contact />;"}
          </p>
          <h2
            id="contact-title"
            className="m-0 mt-6 text-[clamp(3.2rem,11vw,11rem)] font-extrabold uppercase leading-[.88] tracking-tighter"
            style={DISPLAY}
          >
            Let’s build
            <br />
            <span className="bg-[linear-gradient(90deg,#1b3dff,#ff4fa3,#e8a500)] bg-clip-text text-transparent">
              something.
            </span>
          </h2>

          <div className="mt-[clamp(3rem,8vh,6rem)] border-t-2 border-[#09090b] pt-8">
            <a
              href={`mailto:${EMAIL}`}
              className="group inline-block max-w-full break-all text-[clamp(1.6rem,5.4vw,5.5rem)] font-bold leading-tight tracking-[-.035em]"
              style={DISPLAY}
            >
              <span className="bg-[linear-gradient(#ffd23f,#ffd23f)] bg-size-[0%_38%] bg-bottom-left bg-no-repeat transition-[background-size] duration-500 group-hover:bg-size-[100%_38%] group-focus-visible:bg-size-[100%_38%]">
                {EMAIL}
              </span>
            </a>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={`mailto:${EMAIL}`}
                className={`${pill} bg-[#09090b] text-[#f2efe8] hover:bg-[#1b3dff]`}
              >
                Write an email ↗
              </a>
              <button
                type="button"
                onClick={copyEmail}
                className={`${pill} cursor-pointer hover:bg-[#09090b] hover:text-[#f2efe8]`}
              >
                <span aria-live="polite">
                  {copy === "done"
                    ? "Copied ✓"
                    : copy === "failed"
                      ? "Select the address to copy"
                      : "Copy address"}
                </span>
              </button>
            </div>
          </div>
        </div>

        <ul className="m-0 mt-[clamp(4rem,12vh,8rem)] list-none border-b border-[#09090b]/25 p-0">
          {CHANNELS.map((c) => (
            <li key={c.name} className="border-t border-[#09090b]/25">
              <a
                href={c.href}
                {...(c.href.startsWith("http")
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="group relative isolate flex flex-wrap items-center justify-between gap-x-6 overflow-hidden px-[clamp(1.25rem,5vw,5rem)] py-[clamp(1.25rem,3.5vh,2.5rem)] transition-colors duration-300 hover:text-(--ink) focus-visible:text-(--ink)"
                style={{ "--ink": c.ink } as React.CSSProperties}
              >
                <span
                  aria-hidden
                  className="absolute inset-0 -z-10 origin-bottom scale-y-0 transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:scale-y-100 group-focus-visible:scale-y-100"
                  style={{ background: c.color }}
                />
                <span
                  className="text-[clamp(2rem,6vw,5rem)] font-extrabold uppercase leading-none tracking-[-.04em] transition-transform duration-500 group-hover:translate-x-3"
                  style={DISPLAY}
                >
                  {c.name}
                </span>
                <span className="flex items-center gap-4 font-mono text-sm">
                  {c.handle}
                  <span
                    aria-hidden
                    className="text-2xl transition-transform duration-500 group-hover:rotate-45"
                  >
                    ↗
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-auto bg-[#09090b] px-[clamp(1.25rem,5vw,5rem)] pb-8 pt-[clamp(3rem,8vh,6rem)] text-[#f2efe8]">
          <div
            data-word
            aria-hidden
            className="flex justify-between overflow-hidden text-[13.2vw] font-extrabold leading-[.95]"
            style={DISPLAY}
          >
            {"AGHELAN".split("").map((letter, i) => (
              <span
                key={i}
                className="inline-block transition-colors duration-300 hover:text-[#ff4fa3]"
                style={{
                  translate: `0 calc((1 - clamp(0, var(--w, 1) * 1.8 - ${i * 0.13}, 1)) * 105%)`,
                }}
              >
                {letter}
              </span>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#f2efe8]/20 pt-6 font-mono text-xs text-[#f2efe8]/70">
            <span>Mohammad Mahdi Aghelan · Frontend Developer</span>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="min-h-11 cursor-pointer hover:text-[#f2efe8]"
            >
              Back to top ↑
            </button>
          </div>
        </div>
      </div>
      {/* scroll distance during which the paper stays still and opens */}
      <div aria-hidden className="ct-space" />
    </section>
  );
}
