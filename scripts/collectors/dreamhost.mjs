import { fetchPage, toText, termPrice, readSpecs, vpsSpecs } from "../lib/html.mjs";

// https://www.dreamhost.com/hosting/shared/ lists one card per product: "Web Hosting Launch
// ... First year at $1.99 /mo ... Auto-renews at $10.99 /mo after 1 year. ✓ 25 Websites ...
// ✓ 25 GB NVMe SSD storage ... View more features for Web Hosting Launch".
const URL = "https://www.dreamhost.com/hosting/shared/";
const CARD =
  /(?<!(?:for|about) )(Web Hosting \w+|DreamPress \d+|Managed VPS (?!Hosting)\w+|Stack \d+) [^$]*?First year at \$([\d.]+) \/mo .*?Auto-renews at \$([\d.]+) \/mo after (\d+) years?\. (.*?)View more features for/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  for (const m of text.matchAll(CARD)) {
    const [, rawName, intro, renew, years, body] = m;
    const category = /^Web Hosting/.test(rawName) ? "shared" : /^DreamPress/.test(rawName) ? "wordpress" : "vps";
    const { specs, features } = category === "vps" ? vpsSpecs({ body }) : readSpecs(body);
    if (/^Managed VPS/.test(rawName) && !features.includes("managed")) features.push("managed");
    const months = Number(years) * 12;
    plans.push({
      name: /^Stack/.test(rawName) ? `VPS ${rawName}` : rawName,
      category,
      currency: "USD",
      url: URL,
      price: termPrice({ total: Number(intro) * months, months, renewalTotal: Number(renew) * months }),
      specs,
      features,
      locations: ["US"],
    });
  }
  return plans;
}
