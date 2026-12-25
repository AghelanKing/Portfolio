import { DISPLAY, GRADIENT, TITLE, VARS, spot } from "../theme";
import { PROJECTS } from "./data";

const LINK = "group pointer-events-auto mt-5 inline-flex min-h-11 items-center rounded-full border border-(--ln2) bg-(--bg) px-6 font-medium transition-colors hover:border-(--fg)";

function Tech({ items }: { items: string[] }) {
  return (
    <ul aria-label="Technologies" className="m-0 mt-4 flex list-none flex-wrap justify-center gap-x-4 gap-y-1.5 p-0 font-mono text-xs text-(--mu) min-[861px]:justify-start">
      {items.map((t) => (
        <li key={t} className="border-b border-(--ln2) pb-0.5">{t}</li>
      ))}
    </ul>
  );
}

function Demo({ name, href }: { name: string; href: string }) {
  return (
    <a className={LINK} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Live demo of ${name}`}>
      Live demo <span aria-hidden className="ml-2 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span>
    </a>
  );
}

/** Title and captions over the pinned stage; ProjectsWorld drives their visibility. */
export function ProjectsOverlay() {
  return (
    <>
      <div data-pj-title className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-6" style={{ opacity: 0, visibility: "hidden" }}>
        <div className="relative">
          <h2 className="m-0 select-none text-center uppercase text-transparent" style={{ ...TITLE, WebkitTextStroke: "1.2px var(--ln2)" }}>
            Projects
          </h2>
          <div aria-hidden className="absolute inset-0 grid place-items-center" style={spot(320)}>
            <span className="select-none bg-clip-text text-center uppercase text-transparent" style={{ ...TITLE, backgroundImage: GRADIENT }}>
              Projects
            </span>
          </div>
        </div>
      </div>
      {PROJECTS.map((p, i) => (
        <div key={p.name} data-pj={i} className={`pointer-events-none absolute inset-0 z-30 max-[860px]:bg-[linear-gradient(to_top,#050507_28%,rgba(5,5,7,.86)_38%,transparent_50%)] flex items-end justify-center px-[clamp(1.25rem,4vw,4rem)] pb-[7vh] text-center min-[861px]:items-center min-[861px]:pb-0 min-[861px]:text-left ${i % 2 ? "min-[861px]:justify-end" : "min-[861px]:justify-start"}`} style={{ opacity: 0, visibility: "hidden" }}>
          <div className="relative isolate min-[861px]:w-[24%]" style={{ textShadow: "0 2px 18px #050507, 0 0 6px #050507" }}>
            <div aria-hidden className="absolute -inset-x-14 -inset-y-12 -z-10" style={{ background: "radial-gradient(closest-side, rgba(5,5,7,.94) 45%, rgba(5,5,7,0))" }} />
            <p className="m-0 mb-2 font-mono text-xs tracking-[.2em] text-(--mu)">
              {String(i + 1).padStart(2, "0")} / {String(PROJECTS.length).padStart(2, "0")}
            </p>
            <h3 className="m-0 text-[clamp(2rem,3.6vw,4rem)] font-bold leading-[1.05] tracking-[-.035em]" style={DISPLAY}>
              {p.name}
            </h3>
            <div aria-hidden className="mx-auto mt-4 h-px w-16 min-[861px]:mx-0" style={{ background: GRADIENT }} />
            <Tech items={p.tech} />
            <Demo name={p.name} href={p.demo} />
          </div>
        </div>
      ))}
    </>
  );
}

export function StaticProjects() {
  return (
    <section id="projects" aria-label="Projects" style={VARS} className="bg-(--bg) px-6 py-24 text-(--fg)">
      <h2 className="mx-auto mb-16 max-w-4xl text-5xl font-extrabold uppercase" style={DISPLAY}>Projects</h2>
      <ol className="mx-auto max-w-4xl list-none space-y-20 p-0">
        {PROJECTS.map((p) => (
          <li key={p.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.image} alt={`${p.name} screenshot`} loading="lazy" className="h-auto w-full" />
            <h3 className="mt-6 text-3xl font-bold" style={DISPLAY}>{p.name}</h3>
            <Tech items={p.tech} />
            <Demo name={p.name} href={p.demo} />
          </li>
        ))}
      </ol>
    </section>
  );
}
