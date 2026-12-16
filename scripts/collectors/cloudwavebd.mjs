import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs, resellerSpecs } from "../lib/html.mjs";

// "BDIX Basic Affordable BDiX hosting for personal sites & beginners. ৳999 /yr Renews at the same
// price 1 GB NVMe storage 100 GB bandwidth 1 addon domain ... Order Now"
const URL = "https://cloudwavebd.com/bdix-hosting/";
const CARD = /(BDIX [A-Z]\w+) [^৳]*?৳([\d,]+) \/yr Renews at the same price (.*?)Order Now/g;

async function collectHosting() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  for (const m of text.matchAll(CARD)) {
    const { specs, features } = readSpecs(m[3]);
    const addons = m[3].match(/(\d+) addon domains?/i);
    if (addons) specs.websites = Number(addons[1]) + 1;
    plans.push({ name: m[1], category: "bdix", currency: "BDT", url: URL, price: termPrice({ total: num(m[2]), months: 12 }), specs, features, locations: ["BD"] });
  }
  return plans;
}

// "BDiX NVMe VPS 1 GB Perfect for small projects. 1 Gbps BDiX 50 Mbps IIG 1 IPv4 CPU 1 vCPU RAM 1 GB
// Storage 15 GB NVMe SSD Traffic 200 GB ৳690 /mo Deploy" (servers in Dhaka)
const VPS_URL = "https://cloudwavebd.com/bdix-vps-in-bangladesh/";
const VPS = /(BDiX NVMe VPS \d+ GB) [^৳]*?CPU (\d+) vCPU RAM (\d+) GB Storage (\d+) GB NVMe SSD Traffic (\d+) GB ৳([\d,]+) \/mo Deploy/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  const plans = [];
  const seen = new Set();
  for (const m of text.matchAll(VPS)) {
    const [, name, cpu, ram, disk, traffic, price] = m;
    if (seen.has(name)) continue;
    seen.add(name);
    const { specs, features } = vpsSpecs({ body: "full root access", cpu, ram, storage: disk, storageType: "NVMe", bandwidth: Number(traffic) });
    plans.push({ name: name.replace("BDiX", "BDIX"), category: "vps", currency: "BDT", url: VPS_URL, price: termPrice({ total: num(price), months: 1 }), specs, features, locations: ["BD"] });
  }
  return plans;
}

// Reseller: "Lite A low-cost start ... ৳ 990 . /mo Billed monthly · cancel any time Renews at ৳990/mo
// 15 cPanel accounts 15 GB NVMe storage Unlimited bandwidth ... Choose Lite"
const RESELLER_URL = "https://cloudwavebd.com/reseller-hosting/";
// A card runs from its name to its own "Choose <name>" button and never past another one.
const RESELLER = /\b([A-Z]\w+) (?:(?!Choose )[^৳])*?৳ ([\d,]+) \. \/mo Billed monthly[^৳]*?Renews at ৳([\d,]+)\/mo ((?:(?!Choose ).)*?)Choose \1\b/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  const seen = new Set();
  return [...text.matchAll(RESELLER)].filter((m) => !seen.has(m[1]) && seen.add(m[1])).map((m) => {
    const { specs, features } = resellerSpecs(m[4]);
    return { name: `Reseller ${m[1]}`, category: "reseller", currency: "BDT", url: RESELLER_URL, price: termPrice({ total: num(m[2]), months: 1, renewalTotal: num(m[3]) }), specs, features, locations: [] };
  });
}

export default async function collect() {
  return (await Promise.all([collectHosting(), collectVps(), collectReseller()])).flat();
}
