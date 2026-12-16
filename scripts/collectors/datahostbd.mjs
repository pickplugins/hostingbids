import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs, resellerSpecs } from "../lib/html.mjs";

// "Starter 1 website ৳499 /mo Billed annually · Renews at full price 1 website 5 GB NVMe SSD
// 100 GB bandwidth 5 email accounts ... Order now". The page doesn't give the full price.
const URL = "https://datahostbd.com/shared-hosting";
const CARD = /\b([A-Z]\w+) (\d+) websites? ৳([\d,]+) \/mo Billed annually · Renews at full price (.*?)Order now/g;

async function collectHosting() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(CARD)].map((m) => {
    const monthly = num(m[3]);
    const { specs, features } = readSpecs(m[4]);
    specs.websites = Number(m[2]);
    return {
      name: m[1],
      category: "shared",
      currency: "BDT",
      url: URL,
      price: { ...termPrice({ total: monthly * 12, months: 12 }), renewalMonthly: null, note: "Billed annually; the page says it renews at the full price without giving it." },
      specs,
      features,
      locations: null,
    };
  });
}

// "Plan CPU RAM NVMe Bandwidth Price/mo VPS-1 1 vCPU 1 GB 25 GB 1 TB ৳1,500 Order ..."
const VPS_URL = "https://datahostbd.com/vps";
const VPS = /(VPS-\d+) (\d+) vCPU (\d+) GB (\d+) GB (\d+) TB ৳([\d,]+) Order/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  return [...text.matchAll(VPS)].map((m) => {
    const { specs, features } = vpsSpecs({ body: "full root SSH", cpu: m[2], ram: m[3], storage: m[4], storageType: "NVMe", bandwidth: Number(m[5]) * 1000 });
    return { name: m[1], category: "vps", currency: "BDT", url: VPS_URL, price: termPrice({ total: num(m[6]), months: 1 }), specs, features, locations: [] };
  });
}

// Reseller: "R-Starter 25 cPanel accounts ৳1,999 /mo Billed annually · Renews at full price 20 cPanel
// 50 GB WHM White-label Order now". The headline account count is used; the card's list gives another.
const RESELLER_URL = "https://datahostbd.com/reseller-hosting";
const RESELLER = /\b(R-\w+) (\d+|Unlimited) (?:cPanel )?accounts ৳([\d,]+) \/mo Billed annually · Renews at full price (.*?)Order now/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const listed = m[4].match(/(\d+) cPanel/)?.[1];
    const { specs, features } = resellerSpecs(m[4].replace(/(\d+) GB/, "$1 GB storage"), m[2]);
    const mismatch = listed && listed !== m[2] ? ` The card also lists "${listed} cPanel"; the headline ${m[2]} accounts is used.` : "";
    return {
      name: m[1],
      category: "reseller",
      currency: "BDT",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[3]) * 12, months: 12 }), renewalMonthly: null, note: `Billed annually; the page says it renews at the full price without giving it.${mismatch}` },
      specs,
      features,
      locations: ["BD", "SG", "NL", "US"],
    };
  });
}

export default async function collect() {
  return (await Promise.all([collectHosting(), collectVps(), collectReseller()])).flat();
}
