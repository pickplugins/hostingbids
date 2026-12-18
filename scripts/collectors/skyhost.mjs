import { fetchPage, toText, num, readSpecs, termPrice, dedicatedSpecs, uniqueNames } from "../lib/html.mjs";

// PKR, Karachi. Shared and WordPress cards are yearly with 2- and 3-year prices and an empty renewal field: "Starter Ideal Web
// Hosting for HTML & Dynamic Websites As low as Annually @ 4,500 Rs/- Renewal Rs/- SAVE 5% Biennially @ 8,100 Rs/- ... Order Now
// 5 GB Ultra-Fast NVMe Storage Unlimited Bandwidth ... 0 Addon Domains Unlimited Email Addresses ... CPU: 1 vCore | RAM: 2 GB".
// Reseller: "Reseller-6 For Heavy Media ... As low as 90,500 Rs/- Yearly Order Now 200 GB Ultra-Fast NVMe Storage Unlimited
// Bandwidth 200 Domains Hosting". VPS: "VPS 10 As low as 550 Rs/- Monthly Order Now 1 vCores Memory 1 GB Disk Space 25 GB SSD 250
// Mbps Network 2 TB Bandwidth". Dedicated: "Intel® Core i7-6700 As low as 16,200 Rs/- Monthly Order Now Quad Core Processor 32 GB
// RAM DDR4 2 x 2 TB HDD 1 Gbps Network Port Unlimited Bandwidth".
const SHARED = [
  { url: "https://www.skyhost.pk/web-hosting-in-pakistan", category: "shared" },
  { url: "https://www.skyhost.pk/wordpress-hosting", category: "wordpress" },
];
const RESELLER_URL = "https://www.skyhost.pk/reseller-hosting-in-pakistan";
const VPS_URL = "https://www.skyhost.pk/vps-hosting-in-pakistan";
const DEDICATED_URL = "https://www.skyhost.pk/dedicated-servers-in-pakistan";
const bwOf = (v) => (v == null ? null : /unlimited/i.test(v) ? "unmetered" : num(v) * 1000);

function hostingSpecs(body) {
  const spec = readSpecs(body.replace(/Ultra-Fast NVMe Storage/, "NVMe Storage").replace(/Email Addresses/, "Email Accounts"));
  const host = body.match(/Host (\d+|Unlimited) Domains/)?.[1] ?? body.match(/(\d+|Unlimited) Domains Hosting/)?.[1];
  const addon = body.match(/(\d+|Unlimited) Addon Domains/)?.[1];
  spec.specs.websites = host ? (/unlimited/i.test(host) ? "unlimited" : Math.max(1, num(host))) : addon != null ? (/unlimited/i.test(addon) ? "unlimited" : num(addon) + 1) : spec.specs.websites;
  spec.specs.ramGB = num(body.match(/RAM: ([\d.]+) GB/)?.[1]);
  spec.specs.vcpu = num(body.match(/CPU: (\d+) vCore/)?.[1]);
  if (/NO Free Domain|No Free Domain/i.test(body)) spec.features = spec.features.filter((f) => f !== "free-domain");
  return spec;
}

export default async function collect() {
  const plans = [];
  for (const page of SHARED) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(/((?:WordPress )?(?:Starter|Business|Professional|Unlimited(?: - \d)?)) [A-Z][^@|]{5,80}? As low as (?:Annually @ ([\d,]+) Rs\/- Renewal Rs\/- .*?|([\d,]+) Rs\/- \| [\d.]+\$ \/Yearly) Order Now (.*?Inodes: \w+)/g)) {
      const { specs, features } = hostingSpecs(m[4]);
      plans.push({
        name: m[1].replace(" - ", " "),
        category: page.category,
        currency: "PKR",
        url: page.url,
        price: { ...termPrice({ total: num(m[2] ?? m[3]), months: 12 }), renewalMonthly: null, note: "Yearly price; the page leaves the renewal price blank." },
        specs,
        features: [...new Set([...features, "cpanel"])],
        locations: [],
      });
    }
  }

  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(Reseller-\d+) .{0,60}?As low as ([\d,]+) Rs\/- Yearly Order Now (.*?Inodes: \w+)/g)) {
    const { specs, features } = hostingSpecs(m[3]);
    plans.push({
      name: m[1].replace("-", " "),
      category: "reseller",
      currency: "PKR",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at or how many client accounts are included." },
      specs: { ...specs, websites: null, accounts: null },
      features: [...new Set([...features, "cpanel"])],
      locations: [],
    });
  }

  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(VPS \d+) As low as ([\d,]+) Rs\/- Monthly Order Now (\d+) vCores Memory (\d+) GB Disk Space (\d+) GB SSD \d+ Mbps Network (Unlimited|[\d.]+ TB) Bandwidth/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "PKR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly \"as low as\" price as the page shows it; it doesn't say which term it needs or what it renews at." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "SSD", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: bwOf(m[6].replace(" TB", "")), emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: [],
    });
  }

  const dedicated = toText(await fetchPage(DEDICATED_URL));
  for (const m of dedicated.matchAll(/(Intel®? [\w -]+?) As low as ([\d,]+) Rs\/- Monthly Order Now (?:(Quad|Hexa|Octa) Core Processor|(\d+) Core (\d+) Threads) (\d+) GB RAM(?: DDR\d)? (\d+ x [\d.]+ (?:GB|TB) [\w ]*?(?:HDD|SSD))/g)) {
    const cores = m[3] ? { Quad: 4, Hexa: 6, Octa: 8 }[m[3]] : num(m[4]);
    const { specs, features } = dedicatedSpecs({ model: m[1].replace("®", ""), cores, threads: m[5] ?? null, ram: m[6], disks: m[7], bandwidthGB: "unmetered" });
    plans.push({
      name: m[1].replace("®", ""),
      category: "dedicated",
      currency: "PKR",
      url: DEDICATED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly \"as low as\" price; the page doesn't say where the servers are or what they renew at." },
      specs,
      features,
      locations: [],
    });
  }
  return uniqueNames(plans);
}
