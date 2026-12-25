"use client";

/**
 * The ONE smooth-scroll system for the whole site (Lenis), driven by GSAP's ticker so there is a
 * single RAF loop shared with ScrollTrigger. Smooths wheel input only; touch keeps native momentum.
 *
 *  - Stopped while the Intro is playing (the Intro locks scroll with overflow:hidden, which
 *    programmatic scrolling would otherwise bypass).
 *  - Disabled for prefers-reduced-motion.
 *  - Anchor links (#contact …) are handled by Lenis.
 */
import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { markScrollActivity } from "./skills-scene/scrollActivity";

gsap.registerPlugin(ScrollTrigger);

const CSS = `
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:hidden}
`;

export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({ autoRaf: false, smoothWheel: true, lerp: 0.12, wheelMultiplier: 1, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    lenis.on("scroll", markScrollActivity); // shared idle/scroll signal for the 3D scene
    window.addEventListener("scroll", markScrollActivity, { passive: true }); // native touch / scrollbar drag
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const intro = document.querySelector<HTMLElement>(".ix-root");
    const sync = () => {
      if (intro?.getAttribute("data-intro") === "play") lenis.stop();
      else lenis.start();
    };
    sync();
    const mo = intro ? new MutationObserver(sync) : null;
    mo?.observe(intro!, { attributes: true, attributeFilter: ["data-intro"] });

    return () => {
      mo?.disconnect();
      window.removeEventListener("scroll", markScrollActivity);
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, []);

  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}
