import { fetchPage, toText, num, readSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Hosting cards, monthly in BDT: "🇧🇩 BDIX Server Starter – 5GB ৳ 160 /mo ≈ $1.28 / Per Month 05 GB NVMe SSD Storage 250 GB
// Bandwidth 05 Websites Host LiteSpeed Web Server cPanel Control Panel ... Order Now". The yearly switch isn't read; the
// page doesn't give a renewal price, so the monthly price is taken to renew as it is.
const PAGES = [
  { url: "https://hostserverbd.com/bdix-hosting/", category: "bdix", label: "BDIX", locations: ["BD"] },
  { url: "https://hostserverbd.com/usa-shared-hosting/", category: "shared", label: "USA", locations: ["US"] },
  { url: "https://hostserverbd.com/sg-shared-hosting/", category: "shared", label: "SG|Singapore", locations: ["SG"] },
];

async function collectHosting() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const card = new RegExp(String.raw`(?:${page.label}) Server (\w+) – \d+GB ৳ ([\d,]+) \/mo ≈ \$[\d.]+ \/ Per Month (.*?) Order Now`, "g");
    for (const m of text.matchAll(card)) {
      const body = m[3].replace(/\b0(\d) /g, "$1 ").replace(/(\d+) Websites Host/, "$1 Websites");
      const { specs, features } = readSpecs(body);
      plans.push({
        name: `${page.locations[0] === "BD" ? "BDIX" : page.locations[0] === "US" ? "USA" : "Singapore"} ${m[1]}`,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[2]), months: 1, note: "Monthly price." }),
        specs,
        features: [...new Set([...features, "cpanel", "litespeed"])],
        locations: page.locations,
      });
    }
  }
  return plans;
}

// VPS: "VPS-One VPS Starter 1 vCPU vCPU 1 GB RAM 20 GB NVMe SSD 1 TB Bandwidth ৳ 1,200 /mo".
const VPS_URL = "https://hostserverbd.com/vps-hosting/";
const VPS = /VPS (\w+) (\d+) vCPU vCPU (\d+) GB RAM (\d+) GB NVMe SSD (\d+) TB Bandwidth ৳ ([\d,]+) \/mo/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  return [...text.matchAll(VPS)].map((m) => ({
    name: `VPS ${m[1]}`,
    category: "vps",
    currency: "BDT",
    url: VPS_URL,
    price: termPrice({ total: num(m[6]), months: 1, note: "Monthly price." }),
    ...vpsSpecs({ body: "Full Root Access", cpu: m[2], ram: m[3], storage: m[4], storageType: "NVMe", bandwidth: Number(m[5]) * 1000 }),
    locations: [],
  }));
}

// BDIX reseller, a table in USD: "Reseller-12 Reseller-25 Reseller-50 Reseller-100 Monthly Price $5.99/mo $11.99/mo ...
// NVMe SSD 12 GB 25 GB ... Bandwidth 240 GB 500 GB 1 TB 2 TB cPanel Accounts 10 12 40 80 BDIX Network".
const RESELLER_URL = "https://hostserverbd.com/bdix-reseller-hosting/";

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  const at = text.indexOf("Monthly Price $");
  if (at < 0) return [];
  const names = [...text.slice(Math.max(0, at - 200), at).matchAll(/Reseller-(\d+)/g)].map((m) => m[1]);
  const t = text.slice(at);
  const cells = (from, to, re) => [...(t.match(new RegExp(`${from} (.*?) ${to}`))?.[1] ?? "").matchAll(re)];
  const prices = cells("Monthly Price", "NVMe SSD", /\$([\d.]+)\/mo/g).map((m) => num(m[1]));
  const disk = cells("NVMe SSD", "Bandwidth", /(\d+) GB/g).map((m) => num(m[1]));
  const bw = cells("Bandwidth", "cPanel Accounts", /(\d+) (GB|TB)/g).map((m) => num(m[1]) * (m[2] === "TB" ? 1000 : 1));
  const accounts = cells("cPanel Accounts", "BDIX Network", /(\d+)/g).map((m) => num(m[1]));
  const used = names.slice(-prices.length);
  return prices.map((price, i) => ({
    name: `BDIX Reseller ${used[i] ?? i + 1}`,
    category: "reseller",
    currency: "USD",
    url: RESELLER_URL,
    price: termPrice({ total: price, months: 1, note: "Monthly price, in US dollars on the page." }),
    specs: { websites: null, accounts: accounts[i] ?? null, storageGB: disk[i] ?? null, storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: bw[i] ?? null, emailAccounts: null },
    features: ["free-ssl", "cpanel", "litespeed"],
    locations: ["BD"],
  }));
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps()), ...(await collectReseller())];
}
