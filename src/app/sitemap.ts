import type { MetadataRoute } from "next";
import { generatedAt, getPlans, getProviders } from "@/lib/data";
import { archivePath } from "@/lib/archiveTitle";
import { CATEGORIES } from "@/lib/pricing";
import { siteUrl } from "@/lib/site";

// Built from the data files, so it changes only when prices are collected again. Dates come
// from the data (not new Date()), which keeps it prerendered under Cache Components.
export default function sitemap(): MetadataRoute.Sitemap {
  const updated = new Date(generatedAt);
  const plans = getPlans();

  // a provider page changes whenever one of its plans was last checked
  const providerUpdated = new Map<string, Date>();
  for (const p of plans) {
    const d = new Date(p.source.checkedAt ?? generatedAt);
    const seen = providerUpdated.get(p.providerId);
    if (!seen || d > seen) providerUpdated.set(p.providerId, d);
  }

  return [
    { url: `${siteUrl}/`, lastModified: updated, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/hosting`, lastModified: updated, changeFrequency: "daily", priority: 0.9 },
    ...CATEGORIES.filter((c) => plans.some((p) => p.category === c.id)).map((c) => ({
      url: `${siteUrl}${archivePath(c.id)}`,
      lastModified: updated,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    { url: `${siteUrl}/providers`, lastModified: updated, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/compare`, lastModified: updated, changeFrequency: "weekly", priority: 0.5 },
    { url: `${siteUrl}/about`, changeFrequency: "monthly", priority: 0.4 },
    ...getProviders().map((p) => ({
      url: `${siteUrl}/providers/${p.id}`,
      lastModified: providerUpdated.get(p.id) ?? updated,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...plans.map((p) => ({
      url: `${siteUrl}/plans/${p.id}`,
      lastModified: new Date(p.source.checkedAt ?? generatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
