import type { MetadataRoute } from "next";
import { SITE_UPDATED, SITE_URL } from "@/lib/site";

// Single-page portfolio: only the public homepage is listed.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: SITE_UPDATED,
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
