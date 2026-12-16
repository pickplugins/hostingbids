import { fetchPage, toText, readSpecs, termPrice, vpsSpecs, resellerSpecs } from "../lib/html.mjs";

// Prices are in USD. Cards: "PROFESSIONAL $3.69 / month 10 GB NVMe Disk space 500 GB Bandwidth
// 5 Domain Usable ... 1 Core CPU 1GB RAM ... Yearly Price: $36.89 Order Now". The yearly price is
// recorded; the free "Trial" card is skipped.
const PAGES = [
  { url: "https://www.cyberdeveloperbd.com/bdix-hosting/", category: "bdix", prefix: "BDIX ", locations: ["BD"] },
  { url: "https://www.cyberdeveloperbd.com/web-hosting/", category: "shared", prefix: "USA ", locations: ["US"] },
];
const CARD = /\b([A-Za-z]+) \$([\d.]+) \/ month (.*?)Yearly Price: \$([\d.]+) Order Now/g;
const title = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

async function collectHosting({ url, category, prefix, locations }) {
  const text = toText(await fetchPage(url));
  const plans = [];
  for (const m of text.matchAll(CARD)) {
    const [, name, , body, yearly] = m;
    if (Number(yearly) === 0) continue;
    const { specs, features } = readSpecs(body.replace(/ Disk space/g, " storage").replace(/(\d+(?:\.\d+)?)GB RAM/, "$1 GB RAM"));
    const sites = body.match(/(\d+|Unlimited) Domain Usable/);
    if (sites) specs.websites = sites[1] === "Unlimited" ? "unlimited" : Math.max(1, Number(sites[1]));
    const cores = body.match(/(\d+(?:\.\d+)?) Core CPU/);
    if (cores) specs.vcpu = Number(cores[1]);
    if (/Unmetered (?:GB )?Bandwidth/.test(body)) specs.bandwidthGB = "unmetered";
    plans.push({ name: prefix + title(name), category, currency: "USD", url, price: termPrice({ total: Number(yearly), months: 12 }), specs, features, locations });
  }
  return plans;
}

// "BDIX VPS Plan #1 $8.26 / month 1 Core CPU 2 GB RAM 25 GB SSD Disk 500 GB Bandwidth ... Data Center Located in Dhaka"
const VPS_URL = "https://www.cyberdeveloperbd.com/bdix-vps/";
const VPS = /BDIX VPS Plan #(\d+) \$([\d.]+) \/ month (\d+) Core CPU (\d+) GB RAM (\d+) GB (SSD|NVMe) Disk (\d+) GB Bandwidth/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  return [...text.matchAll(VPS)].map((m) => {
    const { specs, features } = vpsSpecs({ body: "root access", cpu: m[3], ram: m[4], storage: m[5], storageType: m[6], bandwidth: Number(m[7]) });
    return { name: `BDIX VPS ${m[1]}`, category: "vps", currency: "USD", url: VPS_URL, price: termPrice({ total: Number(m[2]), months: 1 }), specs, features, locations: ["BD"] };
  });
}

// Reseller (USD): "Starter Plan-1 $6.56 / month 10 GB NVMe SSD Disk Space 150 GB Monthly Bandwidth
// 10 cPanel Accounts 1 Core CPU per cPanel Account ... Yearly Price: $65.57 Order Now"
const RESELLER_PAGES = [
  { url: "https://www.cyberdeveloperbd.com/bdix-cpanel-reseller-hosting/", prefix: "BDIX Reseller ", locations: ["BD"] },
  { url: "https://www.cyberdeveloperbd.com/reseller-hosting/", prefix: "USA Reseller ", locations: ["US"] },
];
const RESELLER = /\b(Starter Plan-\d+|[A-Za-z]+) \$([\d.]+) \/ month (.*?)Yearly Price: \$([\d.]+) Order Now/g;

async function collectReseller() {
  const plans = [];
  for (const page of RESELLER_PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(RESELLER)) {
      if (Number(m[4]) === 0) continue;
      const { specs, features } = resellerSpecs(m[3].replace(/ Disk Space/, " storage").replace(/ per cPanel Account/g, ""));
      const name = /Plan-/.test(m[1]) ? m[1].replace("Plan-", "") : title(m[1]);
      plans.push({ name: page.prefix + name, category: "reseller", currency: "USD", url: page.url, price: termPrice({ total: Number(m[4]), months: 12 }), specs, features, locations: page.locations });
    }
  }
  return plans;
}

export default async function collect() {
  return (await Promise.all([...PAGES.map(collectHosting), collectVps(), collectReseller()])).flat();
}
