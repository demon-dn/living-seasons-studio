import type { MetadataRoute } from "next";
import { AGENCY_BRAND } from "@/content/agency";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${AGENCY_BRAND.domain}/`,
      lastModified: new Date("2026-12-07T00:00:00Z"),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
