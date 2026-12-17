import { fetchPage, toText, num, readSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Annual plans in BDT. Shared: "Basic A portfolio or personal blog. ৳1,200 / year Choose Basic 1 website 1 GB RAID-10 SSD
// 20 GB data per month 15 email accounts ...". BDIX: "Basic For a blog or portfolio. ৳4,200 / year Billed annually in BDT
// Choose Basic Up to 2 websites 5 GB SSD storage 250 GB bandwidth ...". VPS (Frankfurt): "PLAN - 01 ৳48,000 billed yearly
// ৳ 4500 Month 2 vCPU 4 GB DDR4 ECC RAM 80 GB NVMe SSD 1 TB Bandwidth cPanel ...". No renewal prices are given.
const PAGES = [
  { url: "https://arhostbd.com/shared-hosting/", category: "shared", prefix: "", locations: [] },
  { url: "https://arhostbd.com/bdix-hosting-in-bangladesh/", category: "bdix", prefix: "BDIX ", locations: ["BD"] },
];
const CARD = /৳([\d,]+) \/ year (?:Billed annually in BDT )?Choose (\w+) (.*?)(?= (?:Recommended )?[A-Z]\w+ [A-Z][^৳]{0,60}৳| Compare all)/g;
const VPS_URL = "https://arhostbd.com/vps-hosting/";
const VPS = /PLAN - (\d+) ৳([\d,]+) billed yearly ৳ ([\d,]+) Month (\d+) vCPU (\d+) GB (?:DDR4 ECC )?Ram (\d+) GB NVMe SSD (\d+) TB Bandwidth/gi;
const NOTE = "The page doesn't say what it renews at.";

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const body = m[3]
        .replace(/(?:Up to )?(\d+) websites?/i, "$1 Websites")
        .replace(/(\d+) GB (?:RAID-10 SSD|SSD storage)/, "$1 GB SSD Storage")
        .replace(/([\d,]+) GB (?:data per month|bandwidth)/, "$1 GB Bandwidth");
      const { specs, features } = readSpecs(body);
      plans.push({
        name: page.prefix + m[2],
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: { ...termPrice({ total: num(m[1]), months: 12 }), renewalMonthly: null, note: `Yearly price. ${NOTE}` },
        specs,
        features: [...new Set([...features, "free-ssl", "cpanel", "litespeed"])],
        locations: page.locations,
      });
    }
  }
  const text = toText(await fetchPage(VPS_URL));
  for (const m of text.matchAll(VPS)) {
    plans.push({
      name: `Managed VPS ${Number(m[1])}`,
      category: "vps",
      currency: "BDT",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12, list: num(m[3]) }), renewalMonthly: null, note: `Yearly price (৳${m[3]}/mo billed monthly); managed, with cPanel. ${NOTE}` },
      ...vpsSpecs({ body: "cPanel root", cpu: m[4], ram: m[5], storage: m[6], storageType: "NVMe", bandwidth: Number(m[7]) * 1000 }),
      locations: ["DE"],
    });
  }
  return plans;
}
