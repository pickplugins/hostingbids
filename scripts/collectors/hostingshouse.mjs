import { fetchPage, toText, num, termPrice, readDisks, uniqueNames } from "../lib/html.mjs";

// Lahore company; the pages render prices in USD. Shared, yearly: "Shared-I $20 /year 3GB SSD storage ... Unmetered bandwidth
// Free domain registration 3 subdomains 10 email accounts 1 database ... Get Started". VPS, monthly: "Plan-1 $15 /mo 1 Core 1
// Core 1 GB RAM 25 GB SSD 1 TB Bandwidth". Dedicated servers are a list of ready servers in Los Angeles, Miami and New Jersey:
// "Rapid Deploy Server - AMD Epyc 4545P 64GB 64 GB DDR5 RAM 1 TB NVMe PNJ Unmetered $198 /mo"; the same server in several
// places is one plan with all its locations.
const SHARED_URL = "https://www.hostingshouse.com/web-hosting";
const VPS_URL = "https://www.hostingshouse.com/vps-hosting";
const DEDICATED_URL = "https://www.hostingshouse.com/dedicated-servers";
const many = (v) => (v == null ? null : /unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];

  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/((?:Shared|Business)-[IV]+) \$([\d,]+) \/year (\d+)GB SSD storage (.*?) Get Started/g)) {
    const body = m[4];
    const addon = body.match(/(\d+|Unlimited) addon domains?/i)?.[1];
    plans.push({
      name: m[1],
      category: "shared",
      currency: "USD",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
      specs: {
        websites: addon == null ? 1 : /unlimited/i.test(addon) ? "unlimited" : num(addon) + 1,
        storageGB: num(m[3]),
        storageType: "SSD",
        ramGB: null,
        vcpu: null,
        bandwidthGB: /Unmetered bandwidth/i.test(body) ? "unmetered" : null,
        emailAccounts: many(body.match(/(\d+|Unlimited) email accounts/i)?.[1]),
      },
      features: ["free-ssl", "email", ...(/Free domain/i.test(body) ? ["free-domain"] : [])],
      locations: [],
    });
  }

  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(Plan-\d+) \$([\d,]+) \/mo (\d+) Core \d+ Core (\d+) GB RAM (\d+) GB SSD (\d+) TB Bandwidth/g)) {
    plans.push({
      name: `VPS ${m[1]}`,
      category: "vps",
      currency: "USD",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly price; the page doesn't say what it renews at or where the servers are." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "SSD", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: [],
    });
  }

  const dedicated = toText(await fetchPage(DEDICATED_URL));
  const servers = new Map();
  for (const m of dedicated.matchAll(/Rapid Deploy Server - ((?:(?!Rapid Deploy|\$).)+?) (?:(\d+) GB [\w+ ]*?RAM|N\/A) ((?:\d+ x )?[\d.]+ ?(?:GB|TB) (?:NVMe|SSD|HDD)(?: \([^)]+\))?) (LAX|MIA|PNJ) Unmetered \$([\d,]+) \/mo/g)) {
    const model = m[1].replace(/ \d+(?:GB|TB)$/, "").replace(/ GPU .*/, (g) => g).trim();
    const key = `${m[1]}|${m[2]}|${m[3]}|${m[5]}`;
    const prev = servers.get(key);
    if (prev) {
      prev.sites.add(m[4]);
      continue;
    }
    const ramFromName = m[1].match(/ (\d+)(GB|TB)$/);
    const ram = m[2] ? num(m[2]) : ramFromName ? num(ramFromName[1]) * (ramFromName[2] === "TB" ? 1024 : 1) : null;
    servers.set(key, { model, ram, disks: m[3].replace(/(\d)(TB|GB)/, "$1 $2"), price: num(m[5]), sites: new Set([m[4]]) });
  }
  const CITY = { LAX: "Los Angeles", MIA: "Miami", PNJ: "New Jersey" };
  for (const s of servers.values()) {
    const disk = readDisks(s.disks);
    plans.push({
      name: s.model,
      category: "dedicated",
      currency: "USD",
      url: DEDICATED_URL,
      price: { ...termPrice({ total: s.price, months: 1 }), renewalMonthly: null, note: `Monthly price; ready server in ${[...s.sites].map((c) => CITY[c]).join(", ")}.` },
      specs: { websites: null, ...disk, ramGB: s.ram, vcpu: null, bandwidthGB: "unmetered", emailAccounts: null, cpu: { model: s.model, cores: null, threads: null } },
      features: ["root-access"],
      locations: ["US"],
    });
  }
  return uniqueNames(plans);
}
