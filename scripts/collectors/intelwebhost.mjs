import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs, resellerSpecs } from "../lib/html.mjs";

// "Starter 5 GB NVMe for single website ৳999 /Yr Details 5 GB NVMe Storage ... Order Now"
// Flat yearly prices; the renewal note on the page is about the free domain, not hosting.
const PAGES = [
  { url: "https://intelwebhost.com/web-hosting/", category: "shared" },
  { url: "https://intelwebhost.com/bdix-hosting/", category: "bdix" },
];
const PLAN = /([A-Z][A-Za-z]+(?: [A-Z][A-Za-z]+)?) (?:\d+ GB NVMe|Unmetered) for .{0,40}?৳\s?([\d,]+) \/Yr Details (.*?)Order Now/g;

async function collectHosting() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(PLAN)) {
      const name = m[1].replace(/^(?:Most Popular|Popular|Plans?) /, "");
      const yearly = num(m[2]);
      const { specs, features } = readSpecs(m[3].replace(/(\b(?:Single|ONE)\b) Website/i, "1 Website").replace(/\bTHREE Website/i, "3 Website").replace(/\bFIVE Website/i, "5 Website").replace(/\bTEN Website/i, "10 Website"));
      plans.push({
        name,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: {
          introMonthly: Math.round((yearly / 12) * 100) / 100,
          renewalMonthly: null,
          termMonths: 12,
          upfront: yearly,
          listMonthly: null,
          note: "Yearly price; the page doesn't show a separate renewal price.",
        },
        specs,
        features,
        locations: ["BD"],
      });
    }
  }
  return plans;
}

// VPS: "Starter VPS Great For Developers ৳999 /mo Details 50GB NVMe SSD 2 GB Dedicated RAM 2 CPU Cores
//  5 TB Bandwidth ... Location Dhaka Order Now". (The USD "Hero ... Cloud" plans are fully managed cloud; skipped.)
const VPS_URL = "https://intelwebhost.com/vps-hosting/";
const VPS_PLAN = /((?:[A-Z][a-z]+ ){1,2}VPS) Great For [\w ]+? ৳\s?([\d,]+) \/mo Details (\d+) ?GB (NVMe|SSD).*? (\d+) GB Dedicated RAM (\d+) CPU Cores? (\d+) TB Bandwidth(.*?)Order Now/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  const plans = [];
  for (const v of text.matchAll(VPS_PLAN)) {
    const { specs, features } = vpsSpecs({ body: v[8], cpu: v[6], ram: v[5], storage: v[3], storageType: v[4], bandwidth: Number(v[7]) * 1000 });
    plans.push({
      name: v[1].replace(/^(?:Most Popular|Popular|Server) /, ""),
      category: "vps",
      currency: "BDT",
      url: VPS_URL,
      price: termPrice({ total: num(v[2]), months: 1 }),
      specs,
      features,
      locations: /Dhaka/.test(v[8]) ? ["BD"] : [],
    });
  }
  return plans;
}

// Reseller: "Stellar 20 GB SSD Reseller ৳999 /mo Details 20GB SSD Storage 25 cPanel Accounts ... Order Now"
// and Netherlands plans in USD: "Silver Reseller (NL) Great for startup resellers $24.95 Save 40% $14.97 /mo
// Details 40 Client Accounts ...". The 40% is the FIRSTMONTH promo code, so the regular price is recorded.
const RESELLER_URL = "https://intelwebhost.com/reseller-hosting/";
const RESELLER_BDT = /\b(Stellar(?: Plus| Pro(?: Max)?)?) \d+ GB SSD Reseller ৳([\d,]+) \/mo Details (.*?)Order Now/g;
const RESELLER_NL = /\b(\w+ Reseller) \(NL\) [^$]*?\$([\d.]+) Save \d+% \$[\d.]+ \/mo Details (.*?)Order Now/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  const bdt = [...text.matchAll(RESELLER_BDT)].map((m) => {
    const { specs, features } = resellerSpecs(m[3]);
    return { name: `${m[1]} Reseller`, category: "reseller", currency: "BDT", url: RESELLER_URL, price: termPrice({ total: num(m[2]), months: 1 }), specs, features, locations: [] };
  });
  const nl = [...text.matchAll(RESELLER_NL)].map((m) => {
    const { specs, features } = resellerSpecs(m[3]);
    return { name: `${m[1]} (Netherlands)`, category: "reseller", currency: "USD", url: RESELLER_URL, price: termPrice({ total: Number(m[2]), months: 1, note: "Regular monthly price; the page offers 40% off the first month with a promo code." }), specs, features, locations: ["NL"] };
  });
  return [...bdt, ...nl];
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps()), ...(await collectReseller())];
}
