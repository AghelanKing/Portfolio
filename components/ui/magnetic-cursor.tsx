"use client";

import { useEffect, useRef, type FC, type ReactNode } from "react";
import gsap from "gsap";
import { vec2, type Vector2 } from "vecteur";

interface MagneticCursorProps {
  children: ReactNode;
  magneticFactor?: number;
  lerpAmount?: number;
  hoverPadding?: number;
  hoverAttribute?: string;
  cursorSize?: number;
  cursorColor?: string;
  blendMode?: "difference" | "exclusion" | "normal" | "screen" | "overlay";
  cursorClassName?: string;
  shape?: "circle" | "square" | "rounded-square";
  disableOnTouch?: boolean;
  speedMultiplier?: number;
  maxScaleX?: number;
  maxScaleY?: number;
  /**
   * Boosts background contrast before blending (backdrop-filter).
   * Use 1 to disable it (cheaper, recommended on dark sites).
   */
  contrastBoost?: number;
  /**
   * "line": over any text the cursor opens into a box around the line of text
   * under the pointer (and follows it from line to line). "off": disabled.
   */
  textMode?: "line" | "off";
  /** Meaningful text blocks whose lines get the box. */
  textSelector?: string;
  /** Text inside these never gets the box (add data-cursor-ignore to opt out anywhere).
   *  Buttons and [data-magnetic] elements are magnetic by default, so their text never gets a text box. */
  ignoreSelector?: string;
  /** Extra space around the line of text, in px. */
  textPadding?: number;
  /** Corner radius of the text box. */
  textRadius?: string;
}

type Box = { x: number; y: number; w: number; h: number };

interface CursorState {
  current: Vector2;
  target: Vector2;
  previous: Vector2;
  isHovered: boolean;
  isDetaching: boolean;
  hoveredEl: HTMLElement | null;
  /** Where the hover box should be right now (re-read every frame). */
  hoverTarget: (() => Box | null) | null;
}

interface CaretApi {
  caretPositionFromPoint?: (
    x: number,
    y: number,
  ) => { offsetNode: Node } | null;
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
}

const radiusFor = (shape: MagneticCursorProps["shape"]) =>
  shape === "square" ? "0px" : shape === "rounded-square" ? "8px" : "50%";

/** Per-element strength: <h1 data-magnetic data-magnetic-factor="0.03"> */
const factorFor = (el: HTMLElement, fallback: number) => {
  const a = el.getAttribute("data-magnetic-factor");
  const n = a === null ? NaN : Number(a);
  return Number.isNaN(n) ? fallback : n;
};

/** The line of text under (x, y) inside `host`: its text node and the index of its line box. */
const lineAt = (
  host: Element,
  x: number,
  y: number,
): { node: Node; index: number } | null => {
  const doc = document as unknown as CaretApi;
  const node =
    doc.caretPositionFromPoint?.(x, y)?.offsetNode ??
    doc.caretRangeFromPoint?.(x, y)?.startContainer ??
    null;
  if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim())
    return null;
  if (!host.contains(node)) return null;

  const range = document.createRange();
  range.selectNodeContents(node);
  const index = Array.from(range.getClientRects()).findIndex(
    (r) =>
      r.width > 2 &&
      r.height < 600 &&
      y >= r.top - 2 &&
      y <= r.bottom + 2 &&
      x >= r.left - 8 &&
      x <= r.right + 8,
  );
  return index < 0 ? null : { node, index };
};

export const MagneticCursor: FC<MagneticCursorProps> = ({
  children,
  lerpAmount = 0.1,
  magneticFactor = 0.2,
  hoverPadding = 12,
  hoverAttribute = "data-magnetic",
  cursorSize = 24,
  cursorColor = "white",
  blendMode = "exclusion",
  cursorClassName = "",
  shape = "circle",
  disableOnTouch = true,
  speedMultiplier = 0.02,
  maxScaleX = 1,
  maxScaleY = 0.3,
  contrastBoost = 1.5,
  textMode = "line",
  // Only real text blocks get the line box. No generic spans, links, labels or code fragments.
  textSelector = "h1,h2,h3,h4,h5,h6,p,blockquote,figcaption",
  ignoreSelector = "[data-cursor-ignore],[aria-hidden='true'],input,textarea,select,[contenteditable='true']",
  textPadding = 6,
  textRadius = "6px",
}) => {
  const cursorRef = useRef<HTMLDivElement>(null);

  const configRef = useRef({
    magneticFactor,
    speedMultiplier,
    maxScaleX,
    maxScaleY,
    cursorSize,
    lerpAmount,
    hoverPadding,
    textPadding,
    textRadius,
  });

  useEffect(() => {
    configRef.current = {
      magneticFactor,
      speedMultiplier,
      maxScaleX,
      maxScaleY,
      cursorSize,
      lerpAmount,
      hoverPadding,
      textPadding,
      textRadius,
    };
  }, [
    magneticFactor,
    speedMultiplier,
    maxScaleX,
    maxScaleY,
    cursorSize,
    lerpAmount,
    hoverPadding,
    textPadding,
    textRadius,
  ]);

  useEffect(() => {
    const cursorEl = cursorRef.current;
    if (!cursorEl) return;

    if (
      disableOnTouch &&
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const detachDuration = prefersReducedMotion ? 0.1 : 0.35;
    const restRadius = radiusFor(shape);
    // Magnetic hover targets: real buttons and explicitly magnetic elements.
    const selector = `[${hoverAttribute}],button:not([disabled])`;

    gsap.set(cursorEl, { xPercent: -50, yPercent: -50, opacity: 0 });

    const state: CursorState = {
      current: vec2(-100, -100),
      target: vec2(-100, -100),
      previous: vec2(-100, -100),
      isHovered: false,
      isDetaching: false,
      hoveredEl: null,
      hoverTarget: null,
    };

    /* ---------- Text lines: shared state (logic is defined below) ---------- */
    const textOn = textMode !== "off";
    let textEl: HTMLElement | null = null;
    let textNode: Node | null = null;
    let textIdx = -1;
    let textRaf: number | null = null;
    let leaveTimer: ReturnType<typeof setTimeout> | undefined;
    let lx = -1;
    let ly = -1;

    const scheduleText = () => {
      if (textOn && textRaf === null)
        textRaf = requestAnimationFrame(processText);
    };

    /* ---------- Hover box: follows its target every frame (moving, tilted or scrolling elements) ---------- */
    let box: Box = { x: 0, y: 0, w: 0, h: 0 };

    const startHover = (
      target: () => Box | null,
      radius: string,
      color: string,
    ) => {
      gsap.killTweensOf(cursorEl, "x,y,width,height");
      box = {
        x: gsap.getProperty(cursorEl, "x") as number,
        y: gsap.getProperty(cursorEl, "y") as number,
        w: gsap.getProperty(cursorEl, "width") as number,
        h: gsap.getProperty(cursorEl, "height") as number,
      };
      state.hoverTarget = target;
      gsap.to(cursorEl, {
        borderRadius: radius,
        backgroundColor: color,
        scaleX: 1,
        scaleY: 1,
        rotate: 0,
        duration: prefersReducedMotion ? 0.1 : 0.3,
        ease: "power3.out",
        overwrite: "auto",
      });
    };

    /* ---------- Free-moving cursor ---------- */
    const update = () => {
      if (state.isHovered) {
        const t = state.hoverTarget?.();
        if (t) {
          const k = prefersReducedMotion ? 1 : 0.35;
          box.x += (t.x - box.x) * k;
          box.y += (t.y - box.y) * k;
          box.w += (t.w - box.w) * k;
          box.h += (t.h - box.h) * k;
          gsap.set(cursorEl, {
            x: box.x,
            y: box.y,
            width: box.w,
            height: box.h,
          });
        }
        return;
      }

      const { speedMultiplier, maxScaleX, maxScaleY, lerpAmount } =
        configRef.current;

      state.current.lerp(state.target, prefersReducedMotion ? 1 : lerpAmount);
      const delta = state.current.clone().sub(state.previous);
      state.previous.copy(state.current);

      if (state.isDetaching) {
        gsap.set(cursorEl, {
          x: state.current.x,
          y: state.current.y,
          scaleX: 1,
          scaleY: 1,
          rotate: 0,
          overwrite: "auto",
        });
        return;
      }

      const speed =
        Math.sqrt(delta.x * delta.x + delta.y * delta.y) * speedMultiplier;
      gsap.set(cursorEl, {
        x: state.current.x,
        y: state.current.y,
        rotate: Math.atan2(delta.y, delta.x) * (180 / Math.PI),
        scaleX: 1 + Math.min(speed, maxScaleX),
        scaleY: 1 - Math.min(speed, maxScaleY),
        overwrite: "auto",
      });
    };

    let initialized = false;
    let visible = false;

    const setVisible = (next: boolean) => {
      if (next === visible) return;
      visible = next;
      gsap.to(cursorEl, {
        opacity: next ? 1 : 0,
        duration: 0.25,
        overwrite: "auto",
      });
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const { clientX: x, clientY: y } = event;

      state.target.x = x;
      state.target.y = y;

      if (!initialized) {
        initialized = true;
        state.current.x = x;
        state.current.y = y;
        state.previous.x = x;
        state.previous.y = y;
        gsap.set(cursorEl, { x, y });
      }
      setVisible(true);

      lx = x;
      ly = y;
      scheduleText();
    };

    const hide = () => {
      lx = -1;
      leaveText();
      setVisible(false);
    };

    // the page can scroll under a still pointer: re-check what's under it
    const onScroll = () => scheduleText();

    gsap.ticker.add(update);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.documentElement.addEventListener("mouseleave", hide);

    /* ---------- Magnetic elements ---------- */
    const bound = new Map<HTMLElement, () => void>();

    const release = (el: HTMLElement) => {
      if (state.hoveredEl !== el) return;
      state.hoveredEl = null;
      state.hoverTarget = null;

      const x = gsap.getProperty(cursorEl, "x") as number;
      const y = gsap.getProperty(cursorEl, "y") as number;
      state.current.x = x;
      state.current.y = y;
      state.previous.x = x;
      state.previous.y = y;

      state.isHovered = false;
      state.isDetaching = true;

      const size = configRef.current.cursorSize;
      gsap.to(cursorEl, {
        width: size,
        height: size,
        borderRadius: restRadius,
        backgroundColor: cursorColor,
        scaleX: 1,
        scaleY: 1,
        duration: detachDuration,
        ease: "power3.out",
        overwrite: "auto",
        onComplete: () => {
          state.isDetaching = false;
        },
      });
    };

    const bind = (el: HTMLElement) => {
      if (bound.has(el)) return;

      const xTo = gsap.quickTo(el, "x", {
        duration: 1,
        ease: "elastic.out(1, 0.3)",
      });
      const yTo = gsap.quickTo(el, "y", {
        duration: 1,
        ease: "elastic.out(1, 0.3)",
      });

      const onEnter = () => {
        const { magneticFactor, hoverPadding } = configRef.current;
        const factor = factorFor(el, magneticFactor);

        textEl = null; // a magnetic element takes over from any text box
        textNode = null;
        textIdx = -1;
        state.hoveredEl = el;
        state.isHovered = true;
        state.isDetaching = false;

        const pad = hoverPadding * (1 + factor);
        startHover(
          () => {
            const r = el.getBoundingClientRect();
            return {
              x: r.left + r.width / 2,
              y: r.top + r.height / 2,
              w: r.width + pad * 2,
              h: r.height + pad * 2,
            };
          },
          window.getComputedStyle(el).borderRadius,
          el.getAttribute("data-magnetic-color") || cursorColor,
        );
      };

      const onLeave = () => {
        xTo(0);
        yTo(0);
        release(el);
      };

      let rafId: number | null = null;
      const onMove = (event: PointerEvent) => {
        if (prefersReducedMotion || rafId !== null) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          const { left, top, width, height } = el.getBoundingClientRect();
          const factor = factorFor(el, configRef.current.magneticFactor);
          xTo((event.clientX - (left + width / 2)) * factor);
          yTo((event.clientY - (top + height / 2)) * factor);
        });
      };

      el.addEventListener("pointerenter", onEnter);
      el.addEventListener("pointerleave", onLeave);
      el.addEventListener("pointermove", onMove);

      bound.set(el, () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        el.removeEventListener("pointerenter", onEnter);
        el.removeEventListener("pointerleave", onLeave);
        el.removeEventListener("pointermove", onMove);
        release(el);
      });
    };

    /* ---------- Text lines ---------- */
    const leaveText = () => {
      const el = textEl;
      textEl = null;
      textNode = null;
      textIdx = -1;
      if (el) release(el);
    };

    function processText() {
      textRaf = null;

      // a magnetic element owns the cursor right now
      if (state.hoveredEl && state.hoveredEl !== textEl) {
        textEl = null;
        textNode = null;
        textIdx = -1;
        return;
      }

      const under = lx < 0 ? null : document.elementFromPoint(lx, ly);
      const host =
        under && !under.closest(selector) && !under.closest(ignoreSelector)
          ? (under.closest(textSelector) as HTMLElement | null)
          : null;
      const line = host ? lineAt(host, lx, ly) : null;

      if (!host || !line) {
        // small grace period so the box doesn't flicker in the gap between lines
        if (textEl && leaveTimer === undefined) {
          leaveTimer = setTimeout(() => {
            leaveTimer = undefined;
            leaveText();
          }, 140);
        }
        return;
      }

      clearTimeout(leaveTimer);
      leaveTimer = undefined;

      if (
        textEl === host &&
        textNode === line.node &&
        textIdx === line.index &&
        state.hoveredEl === host
      ) {
        return;
      }

      textEl = host;
      textNode = line.node;
      textIdx = line.index;
      state.hoveredEl = host;
      state.isHovered = true;
      state.isDetaching = false;

      const { textPadding, textRadius } = configRef.current;
      const range = document.createRange();
      range.selectNodeContents(line.node);
      startHover(
        () => {
          const r = range.getClientRects()[line.index];
          if (!r) return null;
          return {
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            w: r.width + textPadding * 2,
            h: r.height + textPadding * 2,
          };
        },
        textRadius,
        cursorColor,
      );
    }

    const scan = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>(selector).forEach(bind);
    };

    const prune = () => {
      bound.forEach((cleanup, el) => {
        if (!el.isConnected) {
          cleanup();
          bound.delete(el);
        }
      });
    };

    scan(document);

    const observer = new MutationObserver((records) => {
      let removed = false;
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          if (node.matches(selector)) bind(node);
          scan(node);
        });
        if (record.removedNodes.length > 0) removed = true;
      }
      if (removed) prune();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      gsap.ticker.remove(update);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      document.documentElement.removeEventListener("mouseleave", hide);
      if (textRaf !== null) cancelAnimationFrame(textRaf);
      clearTimeout(leaveTimer);
      bound.forEach((cleanup) => cleanup());
      bound.clear();
      gsap.killTweensOf(cursorEl);
      gsap.set(cursorEl, { opacity: 0 });
    };
  }, [
    disableOnTouch,
    hoverAttribute,
    cursorColor,
    shape,
    textMode,
    textSelector,
    ignoreSelector,
  ]);

  return (
    <>
      <div
        ref={cursorRef}
        aria-hidden="true"
        className={`magnetic-cursor ${cursorClassName}`}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          zIndex: 9999,
          pointerEvents: "none",
          opacity: 0,
          willChange: "transform, width, height",
          backgroundColor: cursorColor,
          mixBlendMode: blendMode,
          width: cursorSize,
          height: cursorSize,
          borderRadius: radiusFor(shape),
          backdropFilter:
            contrastBoost !== 1 ? `contrast(${contrastBoost})` : "none",
          WebkitBackdropFilter:
            contrastBoost !== 1 ? `contrast(${contrastBoost})` : "none",
        }}
      />
      {children}
    </>
  );
};
