import { fetchPage, toText, num, termPrice, dedicatedSpecs } from "../lib/html.mjs";

// PKR, Lahore. Shared (Linux, intoPanel) cards, yearly: "Launch A first website ... Rs 3,999 / year Rs 7,599 for 2 years 5 GB
// storage 50 GB monthly traffic 1 domain 5 email accounts 2 MySQL databases 1 core CPU, 1 GB RAM intoPanel control panel". The
// Windows (StackRegent) cards repeat the names and are skipped. VPS: a table of Islamabad servers, "Cloud VPS PK1 1 core 2 GB
// 40 GB SSD 200 GB Rs 6,999 / month Order", unmanaged. Reseller (Linux): "Nebula ... Rs 1,999 / month or Rs 19,999 a year 25
// customer accounts 50 GB disk space 500 GB monthly bandwidth ... intoPanel for every customer". Dedicated: one Islamabad server,
// "PK-1 Intel Xeon Quad Core 2.4 GHz 32 GB DDR3 2 × 600 GB SAS, RAID controller 2 TB / month Islamabad Rs 68,500 / month".
const SHARED_URL = "https://winshosting.com/web-hosting-shared.html";
const VPS_URL = "https://winshosting.com/vps-hosting.html";
const RESELLER_URL = "https://winshosting.com/reseller-hosting.html";
const DEDICATED_URL = "https://winshosting.com/dedicated-server.html";
const tb = (n, unit) => (/TB/i.test(unit) ? num(n) * 1000 : num(n));
const many = (v) => (/unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];

  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(?<=(?:Order \w+|\(StackRegent\)) )(\w+) [A-Z][^.]*\. Rs ([\d,]+) \/ year Rs ([\d,]+) for 2 years (\d+) GB storage ([\d.]+) (GB|TB) monthly traffic (\d+) domains? (\w+) email accounts \w+ MySQL databases (\d+) cores? CPU, ([\d.]+) GB RAM intoPanel/g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "PKR",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), note: `Yearly price; Rs. ${m[3]} for 2 years.` },
      specs: { websites: num(m[7]), storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[10]), vcpu: num(m[9]), bandwidthGB: tb(m[5], m[6]), emailAccounts: many(m[8]) },
      features: ["free-ssl", "email"],
      locations: [],
    });
  }

  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/Cloud VPS (PK\d+)(?: Best value)? (\d+) cores? (\d+) GB (\d+) GB SSD ([\d,]+) GB Rs ([\d,]+) \/ month/g)) {
    plans.push({
      name: `Cloud VPS ${m[1]}`,
      category: "vps",
      currency: "PKR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[6]), months: 1 }), note: "Monthly price, unmanaged; Islamabad data centre." },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: num(m[5]), emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: ["PK"],
    });
  }

  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(\w+) For [^.]+\. Rs ([\d,]+) \/ month or Rs ([\d,]+) a year (\d+) customer accounts (\d+) GB disk space ([\d.]+) (GB|TB) monthly bandwidth (?:(?!Order).)*?intoPanel for every customer/g)) {
    plans.push({
      name: `Reseller ${m[1]}`,
      category: "reseller",
      currency: "PKR",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[3]), months: 12 }), note: `Yearly price; Rs. ${m[2]} billed monthly.` },
      specs: { websites: null, accounts: num(m[4]), storageGB: num(m[5]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: tb(m[6], m[7]), emailAccounts: null },
      features: ["free-ssl", "email"],
      locations: [],
    });
  }

  const dedicated = toText(await fetchPage(DEDICATED_URL));
  for (const m of dedicated.matchAll(/(PK-\d+) (Intel [^]+?) (\d+) GB DDR\d (\d+ × \d+ GB \w+)[^]*? (\d+) TB \/ month Islamabad Rs ([\d,]+) \/ month/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[2], cores: /Quad Core/i.test(m[2]) ? 4 : null, ram: m[3], disks: m[4], bandwidthGB: num(m[5]) * 1000 });
    plans.push({
      name: `${m[1]} ${m[2]}`,
      category: "dedicated",
      currency: "PKR",
      url: DEDICATED_URL,
      price: { ...termPrice({ total: num(m[6]), months: 1 }), note: "Monthly price; Islamabad data centre. Linux included; Windows Server costs extra." },
      specs,
      features,
      locations: ["PK"],
    });
  }
  return plans;
}
