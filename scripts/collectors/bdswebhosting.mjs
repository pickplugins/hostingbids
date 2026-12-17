import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// The pages mix Bengali and English. BDIX hosting: "Starter Personal blog বা ছোট business website-এর জন্য। ৳1,999 / Year
// Order Now 5 GB NVMe SSD Disk Space 2 Core CPU • 2 GB Physical RAM ... No Addon Domain ...". VPS: "BDIX VPS Starter
// Renews at ৳ 999/monthly & No hidden cost ৳1800 ৳ 999 / monthly Order Now 2 CPU Core 4 GB Dedicated RAM 60 GB NVMe SSD
// Disk Space ...". Reseller: "Reseller Entry ... ৳1800 ৳ 999 / monthly Renews at ৳ 999/monthly Order Now 1 CPU Core 1 GB
// Dedicated RAM Per cPanel 50 GB NVMe SSD Storage ... Unlimited cPanel ...".
const BDIX_URL = "https://bdswebhosting.com/bdix-web-hosting";
const VPS_URL = "https://bdswebhosting.com/bdix-vps";
const RESELLER_URL = "https://bdswebhosting.com/bdix-reseller-hosting";

const clean = (s) =>
  s
    .replace(/(\d+) Core CPU/, "$1 CPU Core")
    .replace(/(\d+) GB (?:Physical|Dedicated) RAM(?: Per cPanel)?/, "$1 GB RAM")
    .replace(/(\d+) GB NVMe SSD (?:Disk Space|Storage)/, "$1 GB NVMe Storage")
    .replace(/No Addon Domain/, "Single Domain");

async function collectBdix() {
  const text = toText(await fetchPage(BDIX_URL));
  const re = /([A-Z]\w+) [A-Z][a-z]+ [a-z][^৳।]*। ৳([\d,]+) \/ Year Order Now (.*?)(?= (?:POPULAR )?[A-Z]\w+ [A-Z][a-z]+ [a-z][^৳।]*। ৳|$)/g;
  return [...text.matchAll(re)].map((m) => {
    const body = clean(m[3].split(/ (?:Why |Frequently|FAQ)/)[0]);
    const { specs, features } = readSpecs(body);
    return {
      name: `BDIX ${m[1]}`,
      category: "bdix",
      currency: "BDT",
      url: BDIX_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
      specs,
      features: [...new Set([...features, "cpanel", "litespeed"])],
      locations: ["BD"],
    };
  });
}

async function collectMonthly(url, category) {
  const text = toText(await fetchPage(url));
  const re =
    category === "vps"
      ? /(BDIX VPS \w+) Renews at ৳ ?([\d,]+)\/monthly & No hidden cost ৳([\d,]+) ৳ ([\d,]+) \/ monthly Order Now (.*?)(?= (?:Best Value )?Save \d+%|$)/g
      : /(?<=Save \d+% )(Reseller \w+) [A-Z][^৳]*?৳([\d,]+) ৳ ([\d,]+) \/ monthly Renews at ৳ ?([\d,]+)\/monthly Order Now (.*?)(?= (?:Popular )?Save \d+%|$)/g;
  return [...text.matchAll(re)].map((m) => {
    const [name, list, price, renewal] = category === "vps" ? [m[1], m[3], m[4], m[2]] : [m[1], m[2], m[3], m[4]];
    const body = clean(m[5].split(/ (?:Why |Frequently|FAQ)/)[0]);
    const spec = category === "vps" ? vpsSpecs({ body }) : resellerSpecs(body.replace(/Unlimited cPanel/, "Unlimited cPanel Accounts"));
    return {
      name,
      category,
      currency: "BDT",
      url,
      price: termPrice({ total: num(price), months: 1, renewalTotal: num(renewal), renewalMonths: 1, list: num(list) }),
      specs: spec.specs,
      features: category === "vps" ? spec.features : [...new Set([...spec.features, "cpanel"])],
      locations: ["BD"],
    };
  });
}

export default async function collect() {
  return [...(await collectBdix()), ...(await collectMonthly(VPS_URL, "vps")), ...(await collectMonthly(RESELLER_URL, "reseller"))];
}
