// Finds each provider's favicon on its own homepage and saves the URL as
// `favicon` in data/providers.json. Run with `npm run favicons`.
//
// It reads the page's <link rel="icon">, "apple-touch-icon" and "shortcut icon"
// tags, prefers a PNG/SVG of 32 px or larger, then falls back to /favicon.ico,
// and keeps a URL only if it answers with an image that other sites may show
// (no Cross-Origin-Resource-Policy of same-site/same-origin). A site that refuses the
// request keeps the URL it already has (entered by hand), or none; a site with no
// usable icon loses its URL. `"favicon": null` means "always show the letter"
// (chosen for Intel Web Host and Web Host BD), and the script leaves it alone.

import { readFile, writeFile } from "node:fs/promises";
import { fetchPage } from "./lib/html.mjs";

const FILE = new URL("../data/providers.json", import.meta.url);
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const attr = (tag, name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1];

/** Icon links in a page, best first. */
function iconLinks(html, base) {
  const links = [];
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = (attr(tag, "rel") ?? "").toLowerCase();
    const href = attr(tag, "href");
    if (!href || !/\bicon\b/.test(rel) || /mask-icon/.test(rel)) continue;
    const size = Number((attr(tag, "sizes") ?? "").match(/(\d+)x\d+/)?.[1] ?? 0);
    const type = (attr(tag, "type") ?? href).toLowerCase();
    // Prefer crisp images about 32-192 px; an apple-touch-icon is 180 px with a solid background.
    let score = size >= 32 && size <= 192 ? 3 : size > 192 ? 2 : 1;
    if (/svg/.test(type)) score += 2;
    if (/png/.test(type)) score += 1;
    if (/apple-touch/.test(rel)) score -= 1;
    links.push({ url: new URL(href.replace(/&amp;/g, "&"), base).href, score });
  }
  return links.sort((a, b) => b.score - a.score).map((l) => l.url);
}

async function isImage(url) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, redirect: "follow", signal: AbortSignal.timeout(15000) });
    const type = res.headers.get("content-type") ?? "";
    // The site forbids showing the image elsewhere: respect it, the app shows a letter instead.
    if (/same-(site|origin)/i.test(res.headers.get("cross-origin-resource-policy") ?? "")) return false;
    return res.ok && (/^image\//.test(type) || /\.(ico|png|svg)(\?|$)/i.test(url) && !/text\/html/.test(type));
  } catch {
    return false;
  }
}

const providers = JSON.parse(await readFile(FILE, "utf8"));
for (const p of providers) {
  if (p.favicon === null) {
    console.log(`- ${p.name}: set to the letter tile, skipped`);
    continue;
  }
  let found = null;
  try {
    const html = await fetchPage(p.website);
    const candidates = [...iconLinks(html, p.website), new URL("/favicon.ico", p.website).href];
    for (const url of candidates) {
      if (await isImage(url)) {
        found = url;
        break;
      }
    }
  } catch (e) {
    console.log(`✗ ${p.name}: ${e.message}${p.favicon ? " (kept the saved URL)" : ""}`);
    continue;
  }
  if (found) {
    p.favicon = found;
    console.log(`✓ ${p.name}: ${found}`);
  } else {
    // The page loaded but no icon may be shown elsewhere: drop any old URL.
    delete p.favicon;
    console.log(`✗ ${p.name}: no icon other sites may show; the app shows a letter`);
  }
}
await writeFile(FILE, JSON.stringify(providers, null, 2) + "\n");
