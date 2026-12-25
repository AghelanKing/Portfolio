"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * Soft pointer-following spotlight. Mount once in the root layout.
 * Only active for fine pointers with hover and without reduced motion.
 */
export function GlobalSpotlight({ size = 640 }: { size?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
      () => {
        gsap.set(el, {
          xPercent: -50,
          yPercent: -50,
          x: window.innerWidth / 2,
          y: window.innerHeight / 2,
          opacity: 0,
        });

        const xTo = gsap.quickTo(el, "x", {
          duration: 0.7,
          ease: "power3.out",
        });
        const yTo = gsap.quickTo(el, "y", {
          duration: 0.7,
          ease: "power3.out",
        });
        let visible = false;

        const show = () => {
          if (visible) return;
          visible = true;
          gsap.to(el, { opacity: 1, duration: 0.6, overwrite: "auto" });
        };
        const hide = () => {
          visible = false;
          gsap.to(el, { opacity: 0, duration: 0.5, overwrite: "auto" });
        };
        const onMove = (e: PointerEvent) => {
          if (e.pointerType !== "mouse") return;
          xTo(e.clientX);
          yTo(e.clientY);
          show();
        };

        window.addEventListener("pointermove", onMove, { passive: true });
        document.documentElement.addEventListener("mouseleave", hide);

        return () => {
          window.removeEventListener("pointermove", onMove);
          document.documentElement.removeEventListener("mouseleave", hide);
        };
      },
    );

    return () => mm.revert();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-40 rounded-full opacity-0 mix-blend-screen will-change-transform"
      style={{
        width: size,
        height: size,
        background:
          "radial-gradient(circle at center, rgba(139,92,246,0.12) 0%, rgba(59,130,246,0.05) 35%, transparent 65%)",
      }}
    />
  );
}
