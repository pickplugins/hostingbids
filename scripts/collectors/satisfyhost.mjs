import { fetchPage, toText, readSpecs, resellerSpecs, termPrice } from "../lib/html.mjs";

// Prices in USD. "Bronze 50% OFF Perfect for beginners ... $1.25 /month For a 3-year term. Renews at
// $2.49 /month Buy Now 5 GB NVMe SSD Storage 5 Websites 200 GB bandwidth ... View More Feature"
// Web hosting cards say "For 1,2 & 3-year term": the 1-year price is the one recorded.
const PAGES = [
  { url: "https://satisfyhost.com/bdix-hosting", category: "bdix", prefix: "BDIX ", locations: ["BD"] },
  { url: "https://satisfyhost.com/web-hosting/", category: "shared", prefix: "", locations: [] },
  { url: "https://satisfyhost.com/bdix-reseller-hosting", category: "reseller", prefix: "BDIX Reseller ", locations: ["BD"] },
  { url: "https://satisfyhost.com/reseller-hosting", category: "reseller", prefix: "Reseller ", locations: [] },
];
const CARD = /\b([A-Z]\w+) \d+% OFF [^$]*?\$([\d.]+) \/month For (a 3-year term|1,2 & 3-year term)\. Renews at \$([\d.]+) \/month Buy Now (.*?)View More Feature/g;

async function collectHosting({ url, category, prefix, locations }) {
  const text = toText(await fetchPage(url));
  // The BDIX page repeats its cards (two pricing tabs); the first set is kept.
  const seen = new Set();
  return [...text.matchAll(CARD)].filter((m) => !seen.has(m[1]) && seen.add(m[1])).map((m) => {
    const [, name, intro, term, renew, body] = m;
    const months = /3-year term$/.test(term) && term.startsWith("a") ? 36 : 12;
    const clean = body.replace(/\(No file limit\)/, "");
    const { specs, features } = category === "reseller" ? resellerSpecs(clean.replace(/(\d+) Cores \| (\d+) GB RAM Per cPanel/, "$1 CPU Core $2 GB RAM")) : readSpecs(clean);
    const cpu = body.match(/(\d+) Core CPU/);
    if (cpu) specs.vcpu = Number(cpu[1]);
    return { name: prefix + name, category, currency: "USD", url, price: termPrice({ total: Number(intro) * months, months, renewalTotal: Number(renew) * months }), specs, features, locations };
  });
}

// The BDIX VPS page is a table: "Storage 25 GB NVMe 50 GB NVMe ... Bandwidth 2 TB 4 TB 6TB ...
// Memory 2 GB ... Core 1 vCPU 2 vCPU ... Price $10.00 /month $14.99 /month ...".
const VPS_URL = "https://satisfyhost.com/bdix-vps";

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  const t = text.match(/Storage (.*?) Bandwidth (.*?) Memory (.*?) Core (.*?) IPv4 .*? Price (.*?) Deploy Now/);
  if (!t) throw new Error("VPS table not found");
  const disks = [...t[1].matchAll(/(\d+) GB (NVMe|SSD)/g)];
  const bw = [...t[2].matchAll(/(\d+)\s?TB/g)];
  const ram = [...t[3].matchAll(/(\d+) GB/g)];
  const cpu = [...t[4].matchAll(/(\d+) vCPU/g)];
  const price = [...t[5].matchAll(/\$([\d.]+) \/month/g)];
  return price.map((p, i) => ({
    name: `BDIX VPS ${cpu[i]?.[1]} vCPU / ${ram[i]?.[1]} GB`,
    category: "vps",
    currency: "USD",
    url: VPS_URL,
    price: termPrice({ total: Number(p[1]), months: 1 }),
    specs: { websites: null, storageGB: Number(disks[i]?.[1]) || null, storageType: disks[i]?.[2] ?? null, ramGB: Number(ram[i]?.[1]) || null, vcpu: Number(cpu[i]?.[1]) || null, bandwidthGB: bw[i] ? Number(bw[i][1]) * 1000 : null, emailAccounts: null },
    features: ["ssh"],
    locations: ["BD"],
  }));
}

export default async function collect() {
  return (await Promise.all([...PAGES.map(collectHosting), collectVps()])).flat();
}
