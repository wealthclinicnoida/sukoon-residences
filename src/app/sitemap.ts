import type { MetadataRoute } from "next";
import { siteUrl } from "@/data/project";

/**
 * Only indexable routes are listed. The six supporting routes are built but stay noindex
 * until client data replaces the placeholders; add each one here when its `robots` flips
 * (ASSET_REPLACEMENT_GUIDE.md, launch checklist). No `lastModified`: under Cache Components
 * a `new Date()` here would make the sitemap render per request instead of at build time.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: new URL("/", siteUrl()).toString(), changeFrequency: "weekly", priority: 1 }];
}
