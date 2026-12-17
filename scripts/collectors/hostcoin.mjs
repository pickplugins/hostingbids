import { fetchPage, toText, num, readSpecs, resellerSpecs, termPrice } from "../lib/html.mjs";

// INR, and every card says "Buy And Renew At Same Cost". Shared: "Nano Best for bloggers ... Save 70% ₹199 ₹59 /mo Add
// to Cart Buy And Renew At Same Cost Key Features Host 1 Website 2 GB SSD Storage Unlimited Databases Unlimited Email
// Accounts ...". Reseller: "Beginner Reseller Turn your passion into profit. Save 10% ₹499 ₹449 /mo ... Key Features
// 5 cPanel Accounts 15 GB SSD Storage Unmetered Bandwidth ...". VPS: "SM-V1 Save 50% ₹899 ₹449/mo Add to Cart Key
// Features 2 vCPU 4 GB DDR5 RAM 75 GB NVMe SSD 1 TB Monthly Bandwidth ..." (SM-W plans are Windows and skipped).
// The pages don't say which term the price needs.
const PAGES = [
  { url: "https://www.host.co.in/hosting/linux-hosting", category: "shared" },
  { url: "https://www.host.co.in/hosting/reseller-hosting", category: "reseller" },
];
const CARD = /(?<=(?:Features|policy\.|-->) (?:User's Choice )?)(\w+(?: Reseller)?) [A-Z][^₹]{0,60}Save \d+% ₹([\d,]+) ₹([\d,]+) \/mo Add to Cart Buy And Renew At Same Cost Key Features (.*?) (?:24x7|Free Migration|30-Day)/g;
const VPS_URL = "https://www.host.co.in/hosting/vps-hosting";
const VPS = /(SM-V\d+) Save \d+% ₹([\d,]+) ₹([\d,]+)\/mo Add to Cart Key Features (\d+) vCPU (\d+) GB DDR\d RAM (\d+) GB NVMe SSD (\d+) TB Monthly Bandwidth/g;
const NOTE = "Monthly price; the page says it renews at the same cost.";

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const body = m[4].replace(/Host (\d+) Websites?/, "$1 Websites").replace(/Unmetered Traffic/, "Unmetered Bandwidth");
      const spec = page.category === "reseller" ? resellerSpecs(body) : readSpecs(`${body} Unmetered Bandwidth`);
      plans.push({
        name: m[1],
        category: page.category,
        currency: "INR",
        url: page.url,
        price: termPrice({ total: num(m[3]), months: 1, list: num(m[2]), note: NOTE }),
        specs: spec.specs,
        features: [...new Set([...spec.features, "free-ssl", "cpanel", "daily-backups"])],
        locations: ["IN"],
      });
    }
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(VPS)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "INR",
      url: VPS_URL,
      price: termPrice({ total: num(m[3]), months: 1, list: num(m[2]), note: NOTE }),
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: num(m[7]) * 1000, emailAccounts: null },
      features: ["ssh"],
      locations: ["IN"],
    });
  }
  return plans;
}
