import { fetchPage, toText, num, readSpecs, resellerSpecs, termPrice } from "../lib/html.mjs";

// Prices in USD, billed yearly: "BDIX Dhaka Port Starter For personal blogs, portfolios, and lightweight web projects.
// $ 1.99 /mo Billed annually ($23.88/yr) 5 GB NVMe Storage 500GB Monthly Bandwidth 1 Core Processor 1 GB DDR4 RAM Host
// 3 Websites ... Get Starter". The USA pages label cards "USA Server". The page doesn't say what plans renew at.
// The VPS pages load their prices by script, so they aren't collected.
const PAGES = [
  { url: "https://hostorient.com/web-hosting", category: "shared", locations: ["US"] },
  { url: "https://hostorient.com/bdix-web-hosting", category: "bdix", locations: ["BD"] },
  { url: "https://hostorient.com/reseller-hosting", category: "reseller", locations: ["US"] },
  { url: "https://hostorient.com/bdix-reseller-hosting", category: "reseller", locations: ["BD"] },
];
const CARD = /(?:BDIX Dhaka Port|USA Server) (\w+(?: Reseller)?) [A-Z][^$]*?\$ ([\d.]+) \/mo Billed annually \(\$([\d.,]+)\/yr\) (.*?) Get [A-Z]/g;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const [, rawName, , yearly, raw] = m;
      const body = raw
        .replace(/(\d+)GB Monthly Bandwidth/, "$1 GB Bandwidth")
        .replace(/Gen4 NVMe SSD Storage/, "NVMe Storage")
        .replace(/([\d.]+) Core (?:Processor|CPU)/, "$1 CPU Core")
        .replace(/([\d.]+) GB DDR4 RAM/, "$1 GB RAM")
        .replace(/Host (\d+|Unlimited) Websites/, "$1 Websites")
        .replace(/(\d+) cPanel Client Accounts/, "$1 cPanel Accounts");
      const spec = page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      const bdix = page.locations[0] === "BD";
      const name = page.category === "reseller" ? (/Reseller/.test(rawName) ? rawName : `${rawName} Reseller`) : rawName;
      plans.push({
        name: `${bdix && page.category !== "bdix" ? "BDIX " : ""}${page.category === "bdix" ? "BDIX " : ""}${name}`,
        category: page.category,
        currency: "USD",
        url: page.url,
        price: { ...termPrice({ total: num(yearly), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
        specs: spec.specs,
        features: [...new Set([...spec.features, "cpanel"])],
        locations: page.locations,
      });
    }
  }
  return plans;
}
