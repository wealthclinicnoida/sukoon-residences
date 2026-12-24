import type { MetadataRoute } from "next";
import { siteUrl } from "@/data/project";

/**
 * Only finished, indexable routes are listed. The route stubs are noindex and join
 * this list as each one ships. No `lastModified`: under Cache Components a `new Date()`
 * here would make the sitemap render per request instead of at build time.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: new URL("/", siteUrl()).toString(), changeFrequency: "weekly", priority: 1 }];
}
