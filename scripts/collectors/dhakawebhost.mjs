import { fetchPage, toText, num, toGB, termPrice, vpsSpecs, resellerSpecs } from "../lib/html.mjs";

// Dhaka Web Host's hosting pages end with a comparison table:
// "Most Popular Features Basic Professional Enterprise Unlimited Pricing 2,800tk / 1st Year 299tk / mo
// 299tk / Monthly 2,800tk / 1st yr 3800tk 1,900tk / 1st Year 50% OFF 379tk / mo ... Server Resources
// NVME Space 3 GB 5 GB 10 GB Unmetered ★ Bandwidth 200 GB ... CPU Cores 1 1 2 2 Physical RAM 1 GB ...".
// The 1st-year price is recorded; the crossed-out yearly price before it is the renewal.
const PAGES = [
  { url: "https://www.dhakawebhost.com/bdix-hosting/", category: "bdix", prefix: "BDIX ", locations: ["BD"] },
  { url: "https://www.dhakawebhost.com/web-hosting/", category: "shared", prefix: "", locations: [] },
];
const PRICE = /(?:([\d,]+)tk )?([\d,]+)tk \/ 1st Year(?: \d+% OFF)? [\d,]+tk \/ mo [\d,]+tk \/ Monthly [\d,]+tk \/ 1st (?:Year|yr)/g;
const VALUE = /\d[\d.,]*\s?(?:GB|TB)|Unmetered|Unlimited|\d[\d.]*/g;

function row(text, label, next) {
  const m = text.match(new RegExp(`${label} (.*?) ${next}`));
  return m ? m[1].replace(/★/g, "").match(VALUE) ?? [] : [];
}
const size = (v) => (v == null ? null : /Unmetered|Unlimited/.test(v) ? "unlimited" : toGB(...v.match(/([\d.,]+)\s?(GB|TB)/).slice(1)));

async function collectHosting({ url, category, prefix, locations }) {
  const text = toText(await fetchPage(url));
  const table = text.match(/Most Popular Features ((?:[A-Z]\w+ )+)Pricing (.*?)Hosting Features/);
  if (!table) throw new Error(`comparison table not found on ${url}`);
  const names = table[1].trim().split(" ");
  const prices = [...table[2].matchAll(PRICE)];
  const storage = row(table[2], "NVME Space", "Bandwidth");
  const bandwidth = row(table[2], "Bandwidth", "CPU Cores");
  const cores = row(table[2], "CPU Cores", "Physical RAM");
  const ram = row(table[2], "Physical RAM", "Entry");
  return names.map((name, i) => {
    const p = prices[i];
    if (!p) return null;
    const intro = num(p[2]);
    const renew = p[1] ? num(p[1]) : intro;
    return {
      name: prefix + name,
      category,
      currency: "BDT",
      url,
      price: termPrice({ total: intro, months: 12, renewalTotal: renew, list: p[1] ? Math.round((renew / 12) * 100) / 100 : null }),
      specs: {
        websites: null,
        storageGB: /Unmetered|Unlimited/.test(storage[i] ?? "") ? null : size(storage[i]), // storage is a number; unlimited is left blank
        storageType: "NVMe",
        ramGB: ram[i] ? size(ram[i]) : null,
        vcpu: cores[i] ? Number(cores[i]) : null,
        bandwidthGB: size(bandwidth[i]),
        emailAccounts: "unlimited",
      },
      features: ["free-ssl", "email", "cpanel", "daily-backups", "ssh"],
      locations,
    };
  }).filter(Boolean);
}

// "BDIX VPS A 1200tk / Monthly 400tk / Monthly 1 vCPU 25 GB Space 2 GB RAM 500 GB Traffic/month ... Order Now"
// and "Managed BDIX VPS-DWH-61 4500tk / Monthly 1 vCPU ...".
const VPS_URL = "https://www.dhakawebhost.com/bdix-vps-server/";
const VPS = /((?:Managed )?BDIX VPS[- ][\w-]+) (?:([\d,]+)tk \/ Monthly )?([\d,]+)tk \/ Monthly (\d+) vCPU (\d+) GB Space (\d+) GB RAM (\d+) GB Traffic\/month(.*?)Order Now/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  const plans = [];
  for (const m of text.matchAll(VPS)) {
    const [, name, list, price, cpu, disk, ram, traffic, body] = m;
    const { specs, features } = vpsSpecs({ body: body + " root access", cpu, ram, storage: disk, storageType: null, bandwidth: Number(traffic) });
    if (/Managed/.test(name)) features.push("managed");
    plans.push({
      name,
      category: "vps",
      currency: "BDT",
      url: VPS_URL,
      price: list
        ? { ...termPrice({ total: num(price), months: 1, list: num(list) }), renewalMonthly: null, note: `Monthly price as shown (regular ৳${list}); the page doesn't say how long the lower price lasts.` }
        : termPrice({ total: num(price), months: 1 }),
      specs,
      features,
      locations: ["BD"],
    });
  }
  return plans;
}

// Reseller: "GOLD 21600tk / Yearly 15120tk / 1st Year (30%) 1800tk / Monthly 15GB Web Space 500GB
// Bandwidth 10 cPanel Accounts ... Order Now". The 1st-year price renews at the yearly price.
const RESELLER_URL = "https://www.dhakawebhost.com/reseller-hosting/";
const RESELLER = /\b([A-Z]+(?: PLUS)?) ([\d,]+)tk \/ Yearly ([\d,]+)tk \/ 1st Year \(\d+%\) ([\d,]+)tk \/ Monthly (.*?)Order Now/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const { specs, features } = resellerSpecs(m[5].replace(/Web Space/, "Storage").replace(/([\d.]+)TB Bandwidth/, "$1 TB Bandwidth"));
    const name = m[1].split(" ").map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(" ");
    return { name: `Reseller ${name}`, category: "reseller", currency: "BDT", url: RESELLER_URL, price: termPrice({ total: num(m[3]), months: 12, renewalTotal: num(m[2]), list: num(m[4]) }), specs, features, locations: [] };
  });
}

export default async function collect() {
  const parts = await Promise.all([...PAGES.map(collectHosting), collectVps(), collectReseller()]);
  return parts.flat();
}
