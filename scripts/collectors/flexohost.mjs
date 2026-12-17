import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Hosting cards show the 3-year price (the page's default): "Lite Plan WH Perfect for a simple site or portfolio Best value
// TK 4,050 / 3 years TK 113 /mo See price breakdown Select Plan Renews at the same price Features 2GB Nvme SSD ... 1 Websites
// ... 4 E-mail Account ... See More Features". Reseller cards read "Launch Reseller Start your own hosting brand Best value
// TK 31,850 / 3 years ...", BDIX VPS cards "BV1 Small sites & bots ৳ 748 /month Billed monthly Renews at the same price
// Order now 1 vCPU core 1 GB RAM 20 GB NVMe SSD 500 GB @ 1 Gbps BDIX".
const PAGES = [
  { url: "https://flexohost.com/hosting/web-hosting", category: "shared", locations: [] },
  { url: "https://flexohost.com/hosting/bdix-hosting", category: "bdix", locations: ["BD"] },
  { url: "https://flexohost.com/hosting/reseller-hosting", category: "reseller", locations: [] },
];
const CARD = /(\w+) (Plan WH|Plan BDIX|Reseller) [A-Z][^৳]{0,60}?Best value TK ([\d,]+) \/ 3 years TK [\d,]+ \/mo See price breakdown Select Plan Renews at the same price Features (.*?)(?= See More Features| (?:Most Popular )?\w+ (?:Plan WH|Plan BDIX|Reseller) [A-Z][^৳]{0,60}?Best value|$)/g;

async function collectHosting() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const [, name, kind, total, raw] = m;
      const body = raw
        .replace(/(\d+) ?GB Nvme SSD/i, "$1 GB NVMe Storage")
        .replace(/(\d+|Unlimited) E-mail Account/, "$1 Email Accounts")
        .replace(/Unlimited GB Bandwidth/, "Unlimited Bandwidth")
        .replace(/(\d+) Cpanel Account/i, "$1 cPanel Accounts");
      const spec = page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      plans.push({
        name: page.category === "reseller" ? `${name} Reseller` : `${kind === "Plan BDIX" ? "BDIX " : ""}${name}`,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(total), months: 36, note: "3-year price; the page says it renews at the same price." }),
        specs: spec.specs,
        features: [...new Set([...spec.features, "cpanel", "litespeed"])],
        locations: page.locations,
      });
    }
  }
  return plans;
}

const VPS_URL = "https://flexohost.com/server/bdix-vps";
const VPS = /\b(BV\d+) [^৳]*?৳ ([\d,]+) \/month Billed monthly Renews at the same price Order now (\d+) vCPU cores? (\d+) GB RAM (\d+) GB NVMe SSD ([\d.]+) (GB|TB) @/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  return [...text.matchAll(VPS)].map((m) => ({
    name: `BDIX VPS ${m[1]}`,
    category: "vps",
    currency: "BDT",
    url: VPS_URL,
    price: termPrice({ total: num(m[2]), months: 1, note: "Monthly price; the page says it renews at the same price." }),
    ...vpsSpecs({ body: "Full root access", cpu: m[3], ram: m[4], storage: m[5], storageType: "NVMe", bandwidth: Number(m[6]) * (m[7] === "TB" ? 1000 : 1) }),
    locations: ["BD"],
  }));
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps())];
}
