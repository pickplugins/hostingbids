import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Every card gives USD and BDT monthly prices; BDT is used: "CloudLite Perfect for personal websites $2.00 /mo ৳246.00 /mo
// Order Now ✓ 5 GB ULTRA SSD Storage ✓ 50 GB Data Transfer ✓ 5 Domain Hosted ✓ 5 E-Mail Accounts ... ✓ 30 Days Money Back
// Guarantee". VPS: "✓ CPU 1 Core ✓ NVMe Storage 50 GB ✓ RAM 2 GB ✓ Bandwidth 1 TB". Reseller: "Reseller StarterX ...
// ✓ 25 cPanel Accounts ✓ 40 GB SSD Disk Space ✓ 800 GB Data Transfer". No renewal prices are given.
const PAGES = [
  { url: "https://hostcmt.com/budget-web-hosting", category: "shared", panel: "directadmin" },
  { url: "https://hostcmt.com/premium-web-hosting", category: "shared", panel: "cpanel" },
  { url: "https://hostcmt.com/kvm-vps", category: "vps" },
  { url: "https://hostcmt.com/reseller-hosting", category: "reseller", panel: "cpanel" },
];
const CARD = /((?:Reseller )?[A-Z][a-z]+[A-Z]\w*) [A-Z][^$৳]{0,60}\$[\d.]+ \/mo ৳([\d,.]+) \/mo Order Now (.*?)(?= (?:Most Popular )?(?:Reseller )?[A-Z][a-z]+[A-Z]\w* [A-Z][^$৳]{0,60}\$[\d.]+ \/mo|$)/g;
const NOTE = "Monthly price; the page doesn't say which term it needs or what it renews at.";

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const raw = m[3].split(/ (?:🚀|Why |Frequently)/)[0].replace(/✓ /g, "");
      const body = raw
        .replace(/(\d+) GB ULTRA SSD Storage/, "$1 GB SSD Storage")
        .replace(/(\d+) GB Data Transfer/, "$1 GB Bandwidth")
        .replace(/(\d+) Domain Hosted/, "$1 Websites")
        .replace(/(\d+) GB SSD Disk Space/, "$1 GB SSD Storage");
      let spec;
      if (page.category === "vps") {
        const g = (re) => raw.match(re)?.[1];
        spec = vpsSpecs({ body: `${raw} root access`, cpu: g(/CPU (\d+) Cores?/), ram: g(/RAM (\d+) GB/), storage: g(/NVMe Storage (\d+) GB/), storageType: "NVMe", bandwidth: Number(g(/Bandwidth (\d+) TB/)) * 1000 || null });
      } else spec = page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      plans.push({
        name: m[1],
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: NOTE },
        specs: spec.specs,
        features: page.panel ? [...new Set([...spec.features, page.panel])] : spec.features,
        locations: [],
      });
    }
  }
  return plans;
}
