import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Monthly BDT cards: "Starter ৳ 49 /mo ✓ 1 Website ✓ 5 GB SSD Storage ✓ Unmetered Bandwidth ... Order Now". The VPS page is
// BDIX: "VPS 1 GB ৳ 449 /mo ✓ 1 vCPU Core ✓ 1 GB RAM ✓ 15 GB NVMe SSD ✓ 200 GB Bandwidth ...". Reseller: "Reseller 25
// ৳ 299 /mo ✓ 25 GB SSD Storage ✓ Unmetered Bandwidth ✓ 5 cPanel Accounts ...". No renewal prices are given.
const PAGES = [
  { url: "https://hostlagbe.com/shared-hosting", category: "shared", locations: [] },
  { url: "https://hostlagbe.com/vps-hosting", category: "vps", locations: ["BD"] },
  { url: "https://hostlagbe.com/reseller-hosting", category: "reseller", locations: [] },
];
const CARD = /(?<=(?:prices|Order Now|Most Popular) )([A-Z]\w*(?: \d+(?: GB)?)?) ৳ ([\d,]+) \/mo (.*?) Order Now/g;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const body = m[3].replace(/✓ /g, "").replace(/(\d+) GB NVMe SSD/, "$1 GB NVMe Storage").replace(/Unlimited Email\b(?! Accounts)/, "Unlimited Email Accounts");
      const spec = page.category === "vps" ? vpsSpecs({ body }) : page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      plans.push({
        name: page.category === "vps" ? `BDIX ${m[1]}` : m[1],
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly price; the page doesn't say which term it needs or what it renews at." },
        specs: spec.specs,
        features: page.category === "vps" ? spec.features : [...new Set([...spec.features, "cpanel"])],
        locations: page.locations,
      });
    }
  }
  return plans;
}
