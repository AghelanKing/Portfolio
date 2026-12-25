import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_ROLE, SITE_URL } from "@/lib/site";

/** Shared 1200×630 social preview card (Open Graph and Twitter/X). */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_ALT = `${SITE_NAME} — ${SITE_ROLE}`;

export function renderOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#09090b",
          color: "#f2efe8",
          padding: "72px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 26,
            letterSpacing: "0.06em",
            color: "rgba(242,239,232,0.72)",
          }}
        >
          <span>Portfolio 2026</span>
          <span>{SITE_ROLE}</span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 104,
            fontWeight: 800,
            letterSpacing: "-0.04em",
            lineHeight: 0.95,
          }}
        >
          <span>Mohammad Mahdi</span>
          <span>Aghelan</span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            fontSize: 28,
            color: "rgba(242,239,232,0.76)",
          }}
        >
          <span
            style={{
              width: 120,
              height: 6,
              background: "linear-gradient(90deg,#1b3dff,#ff4fa3,#ffd23f)",
            }}
          />
          <span>{SITE_URL.replace(/^https?:\/\//, "")}</span>
        </div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
