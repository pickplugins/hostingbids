/**
 * The site's public address, for absolute URLs (sitemap, robots, metadata).
 * SITE_URL overrides it, for example for a staging build.
 */
export const siteUrl = (process.env.SITE_URL || "https://hostingbids.com").replace(/\/+$/, "");
