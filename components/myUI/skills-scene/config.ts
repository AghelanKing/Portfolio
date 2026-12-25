/**
 * Single source of truth for the Skills journey.
 * Everything that depends on scroll progress (0..1) is declared here.
 */
export type V3 = [number, number, number];

export interface Tech {
  id: string;
  name: string;
  color: string;
  /** which side of the screen the LOGO sits on (desktop). The caption takes the other side. */
  side: "left" | "right";
  blurb: string;
  /** camera position when it passes the station */
  cam: V3;
  /** centre of the logo formation */
  logo: V3;
  /** small roll (radians) applied to camera + logo at this station */
  roll: number;
}

export const TECHS: readonly Tech[] = [
  {
    id: "html",
    name: "HTML5",
    color: "#E34F26",
    side: "left",
    blurb: "The foundation of every page: semantic, accessible markup that browsers and screen readers understand.",
    cam: [1, 1, -36],
    logo: [-6, 1.5, -46],
    roll: 0,
  },
  {
    id: "css",
    name: "CSS3",
    color: "#1572B6",
    side: "right",
    blurb: "Layout, typography and responsive design: the visual layer that turns structure into an interface.",
    cam: [12, 2, -76],
    logo: [20, 3, -88],
    roll: -0.1,
  },
  {
    id: "js",
    name: "JavaScript",
    color: "#F7DF1E",
    side: "left",
    blurb: "The language of the browser: interaction, state and the logic behind every interface.",
    cam: [-8, 5, -112],
    logo: [-4, 7, -124],
    roll: 0.14,
  },
  {
    id: "ts",
    name: "TypeScript",
    color: "#3178C6",
    side: "right",
    blurb: "Typed JavaScript that keeps large interfaces predictable and refactors safe.",
    cam: [-24, -4, -146],
    logo: [-14, -2, -154],
    roll: -0.16,
  },
  {
    id: "react",
    name: "React",
    color: "#61DAFB",
    side: "left",
    blurb: "Component-driven interfaces with hooks, composition and a clear flow of data.",
    cam: [6, -6, -184],
    logo: [12, -3, -194],
    roll: 0.18,
  },
  {
    id: "next",
    name: "Next.js",
    color: "#FFFFFF",
    side: "right",
    blurb: "The React framework for routing, rendering and production-ready performance.",
    cam: [4, 6, -222],
    logo: [-1, 5, -234],
    roll: 0,
  },
];

export const EXTRA = ["Tailwind CSS", "Git", "GitHub", "Node.js", "Vercel", "Supabase"] as const;
export const EXTRA_COLORS = ["#06B6D4", "#F05032", "#FFFFFF", "#5FA04E", "#FFFFFF", "#3FCF8E"] as const;

/** Scroll progress at which the camera passes each main station. */
export const PASS: readonly number[] = [0.135, 0.255, 0.375, 0.495, 0.615, 0.735];

/** Pinned scroll length in viewport heights. */
export const SCROLL_VH = { desktop: 12, mobile: 10 };

/* ---------------- camera path ---------------- */
export const START: V3 = [0, 0, 4];
export const GATE: V3 = [0, 0.3, -20];
export const GATE_T = 0.065;
/** one transit waypoint after every station (the last one leads to the finale) */
export const MIDS: V3[] = [
  [10, -1, -55],
  [2, 6, -98],
  [-16, 0, -128],
  [-8, -8, -166],
  [12, 4, -206],
  [0, 2, -248],
];
export const END_CAM: V3 = [0, 0, -262];
export const END_T = 0.89;
/** centre of the "toolbox" formation, straight ahead of the final camera position */
export const EXTRA_CENTER: V3 = [0, 0, -276];

/* ---------------- finale layout ----------------
   Units are fractions of the viewport WIDTH, measured from the screen centre.
   The 3D formation and the DOM labels both read this, so they line up. */
export const EXTRA_WINDOW = [0.8, 0.87] as const;

export interface ExtraSlot {
  x: number;
  y: number;
  size: number;
}
export function extraLayout(mobile: boolean): ExtraSlot[] {
  return EXTRA.map((_, g) =>
    mobile
      ? { x: ((g % 2) - 0.5) * 0.44, y: (1 - Math.floor(g / 2)) * 0.3, size: 0.17 }
      : { x: (g - 2.5) * 0.135, y: 0.02, size: 0.095 },
  );
}

/* ---------------- look & feel ---------------- */
export const LOGO_SIZE = 8.2; // world units, bounding square of a station logo
export const BASE_FOV = 55;
