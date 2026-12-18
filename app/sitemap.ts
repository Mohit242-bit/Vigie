import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://vigie-nu-six.vercel.app";
const PAGES = ["/", "/start", "/demo", "/about", "/welcome", "/proof", "/film"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${SITE}${p === "/" ? "" : p}` }));
}
