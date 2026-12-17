import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Cards show the yearly term (the page's default): "Starter 50 % OFF ৳200 /mo ৳100 /mo Get 12 months for ৳1,200 (regular
// price ৳2,400 ) Renews at same price Order Now NVMe Storage 5 GB Dedicated RAM 2 GB Domains 5 ✓ 5 GB NVMe Storage ...
// See All Features". The page says the term price renews at the same rate.
const PAGES = [
  { url: "https://binduhost.com/shared-hosting-price-in-bangladesh/", category: "shared", prefix: "", locations: [] },
  { url: "https://binduhost.com/bdix-hosting/", category: "bdix", prefix: "BDIX ", locations: ["BD"] },
  { url: "https://binduhost.com/reseller-hosting-price-in-bangladesh/", category: "reseller", prefix: "", locations: [] },
];
const CARD = /((?:RESELLER )?\w+) (?:\d+ % OFF ৳[\d,]+ \/mo )?৳[\d,]+ \/mo Get 12 months for ৳([\d,]+) (?:\(regular price ৳([\d,]+) \) )?Renews at same price (?:Order Now|Choose Plan) (.*?) See All Features/g;

async function collectHosting() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const [, rawName, total, regular, raw] = m;
      const body = raw
        .replace(/(?:Dedicated RAM|Memory) ([\d.]+) GB/, "$1 GB RAM")
        .replace(/RAM \/ cPanel (\d+) GB/, "$1 GB RAM")
        .replace(/(\d+) Domains Hosted/, "$1 Websites")
        .replace(/(\d+) Websites \/ Addon Domains/, "$1 Websites");
      const spec = page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      const name = rawName.replace(/^RESELLER (\w+)/, "Reseller $1");
      plans.push({
        name: page.prefix + name,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({
          total: num(total),
          months: 12,
          list: regular ? Math.round((num(regular) / 12) * 100) / 100 : null,
          note: "Yearly price; the page says it renews at the same price.",
        }),
        specs: spec.specs,
        features: [...new Set([...spec.features, "cpanel", "litespeed"])],
        locations: page.locations,
      });
    }
  }
  return plans;
}

// VPS table: "NVMe 2 1 Core 2 GB 50 GB 1 TB ৳1,204 /mo Buy Now NVMe 12 Popular 4 Cores 12 GB ...". All BDIX-connected.
const VPS_URL = "https://binduhost.com/vps-hosting-price-in-bangladesh/";
const VPS = /(NVMe \d+\+?) (?:Popular )?(\d+) Cores? (\d+) GB (\d+) GB (\d+) TB ৳([\d,]+) \/mo Buy Now/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  return [...text.matchAll(VPS)].map((m) => ({
    name: `BDIX VPS ${m[1]}`,
    category: "vps",
    currency: "BDT",
    url: VPS_URL,
    price: termPrice({ total: num(m[6]), months: 1, note: "Monthly price." }),
    ...vpsSpecs({ body: "full root access cPanel/WHM available", cpu: m[2], ram: m[3], storage: m[4], storageType: "NVMe", bandwidth: Number(m[5]) * 1000 }),
    locations: ["BD"],
  }));
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps())];
}
