import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// PHP. Z.com Philippines (GMO Internet Group). Hosting comparison page: "Single For one simple website ₱ 78 /mo 3 GB SSD Storage 1
// Website 3 Email Account & 1 DB Unmetered Bandwidth" and business plans "Launch ... ₱ 620 /mo 2 GB RAM, 2 vCPUs 100 GB SSD Storage
// 100 Websites"; the hosting page says each "Renews at" the same monthly rate but not the billing term. WordPress: "Starter ... ₱ 166
// /mo 1 Website 5 GB SSD Storage 1 vCPU / 1 GB RAM". Reseller: "Single ... ₱ 284 /mo 1 cPanel Accounts 10GB SSD Disk Space WHM".
// Cloud VPS prices load by script.
const BASE = "https://web.z.com/ph/";
const NOTE = "Monthly rate; the site says it renews at the same rate (billing term not stated).";

export default async function collect() {
  const plans = [];
  const hosting = toText(await fetchPage(`${BASE}hosting/comparison/`));
  const seen = new Set();
  for (const m of hosting.matchAll(/(Single|Starter|Personal|Business|Launch|Grow|Scale|Thrive) For [^₱]{0,90}₱ ([\d,]+) \/mo (?:(\d+) GB RAM, (\d+) vCPUs )?(\d+) GB SSD Storage (\d+|Unlimited) Websites? (?:(\d+|Unlimited) Email)?/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    const business = !!m[3];
    plans.push({
      name: business ? `Business ${m[1]}` : m[1], category: business ? "managed-cloud" : "shared", currency: "PHP", url: `${BASE}hosting/comparison/`,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), note: NOTE },
      specs: { websites: m[6] === "Unlimited" ? "unlimited" : num(m[6]), storageGB: num(m[5]), storageType: "SSD", ramGB: business ? num(m[3]) : null, vcpu: business ? num(m[4]) : null, bandwidthGB: "unmetered", emailAccounts: m[7] === "Unlimited" || business ? "unlimited" : num(m[7]) },
      features: ["free-ssl", "free-domain", "email", "cpanel", "daily-backups"], locations: [],
    });
  }
  const wp = toText(await fetchPage(`${BASE}wordpress-hosting/`));
  const seenWp = new Set();
  for (const m of wp.matchAll(/(Starter|Growth|Pro) Recommended for: [^₱]{0,80}₱ ([\d,]+) \/mo (\d+) Website (\d+) GB SSD Storage (\d+) vCPU \/ (\d+) GB RAM/g)) {
    if (seenWp.has(m[1])) continue;
    seenWp.add(m[1]);
    plans.push({
      name: `WordPress ${m[1]}`, category: "wordpress", currency: "PHP", url: `${BASE}wordpress-hosting/`,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), note: "Monthly rate; billing term not stated." },
      specs: { websites: num(m[3]), storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[6]), vcpu: num(m[5]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["free-ssl", "daily-backups"], locations: [],
    });
  }
  const reseller = toText(await fetchPage(`${BASE}hosting/reseller/`));
  const seenR = new Set();
  for (const m of reseller.matchAll(/(Single|Standard|Growth|Enterprise) [A-Z][^₱]{0,70}₱ ([\d,]+) \/mo (\d+) cPanel Accounts (\d+)GB SSD Disk Space WHM/g)) {
    if (seenR.has(m[1])) continue;
    seenR.add(m[1]);
    plans.push({
      name: `Reseller ${m[1]}`, category: "reseller", currency: "PHP", url: `${BASE}hosting/reseller/`,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), note: "Monthly rate; billing term not stated." },
      specs: { websites: null, accounts: num(m[3]), storageGB: num(m[4]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: null },
      features: ["cpanel", "litespeed", "daily-backups"], locations: [],
    });
  }
  return plans;
}
