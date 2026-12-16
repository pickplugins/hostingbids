import { fetchPage, toText, termPrice, readSpecs, resellerSpecs } from "../lib/html.mjs";

// https://chemicloud.com/web-hosting/ shows the 36-month (Triennially) prices first:
// "Starter $ 1.95 /mo $ 11.95 Now 84 % Off! Order Now ... 1 Website 20 GB NVME Storage 2 GB Memory
// Unlimited Email Accounts Free Domain ...". $11.95 is the regular monthly price; the page doesn't
// say what the 36-month term renews at.
const URL = "https://chemicloud.com/web-hosting/";
const CARD = /\b([A-Z][a-z]+) \$ ([\d.]+) \/mo \$ ([\d.]+) Now \d+ % Off! Order Now (.*?)(?=\b[A-Z][a-z]+ \$ [\d.]+ \/mo \$|$)/g;

// Reseller: "Kickstart $17.95 /mo $34.95 Now 49% Off Get Started 1 Month $17.95/mo 6 Months $17.95/mo
// 12 Months Best Value $17.95/mo 24 Months $24.95/mo 36 Months $24.95/mo 60 GB NVMe Storage 3 TB
// Bandwidth 40 cPanel Accounts ... 3 GB RAM & 2 CPU per Account ... Compare Packages". There are
// two tabs (storage- or accounts-optimised); the 12-month price is recorded.
const RESELLER_URL = "https://chemicloud.com/reseller-hosting";
const RESELLER = /\b([A-Z][\w ]{2,20}?) \$([\d.]+) \/mo \$([\d.]+) Now \d+% Off Get Started .*?12 Months (?:Best Value )?\$([\d.]+)\/mo .*?36 Months \$[\d.]+\/mo (.*?)Compare Packages/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  const seen = new Set();
  return [...text.matchAll(RESELLER)].filter((m) => !seen.has(m[1]) && seen.add(m[1])).map((m) => {
    const [, name, , list, yearly, body] = m;
    const { specs, features } = resellerSpecs(body.replace(/(\d+) GB RAM & (\d+) CPU per Account/, "$1 GB RAM $2 CPU Core"));
    return {
      name: `Reseller ${name.replace(/^Most Popular /, "")}`,
      category: "reseller",
      currency: "USD",
      url: RESELLER_URL,
      price: { ...termPrice({ total: Number(yearly) * 12, months: 12, list: Number(list) }), renewalMonthly: null, note: `12-month price (regular ${list}/mo); the page doesn't show what the term renews at.` },
      specs,
      features,
      locations: null,
    };
  });
}

async function collectHosting() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  const seen = new Set();
  for (const m of text.matchAll(CARD)) {
    const [, name, intro, list, body] = m;
    if (seen.has(name)) continue;
    seen.add(name);
    const { specs, features } = readSpecs(body.slice(0, 900));
    plans.push({
      name,
      category: "shared",
      currency: "USD",
      url: URL,
      price: {
        ...termPrice({ total: Number(intro) * 36, months: 36, list: Number(list) }),
        renewalMonthly: null,
        note: `36-month price, ${Math.round((1 - Number(intro) / Number(list)) * 100)}% off the regular $${list}/mo; the page doesn't show what the term renews at.`,
      },
      specs,
      features,
      locations: null,
    });
  }
  return plans;
}

export default async function collect() {
  return (await Promise.all([collectHosting(), collectReseller()])).flat();
}
