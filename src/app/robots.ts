import type { MetadataRoute } from "next";
import { AGENCY_BRAND } from "@/content/agency";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/"],
      },
    ],
    sitemap: `${AGENCY_BRAND.domain}/sitemap.xml`,
    host: AGENCY_BRAND.domain,
  };
}
