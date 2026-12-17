import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// INR. Shared: "Starter ₹ 366 Save 85% ₹55 / mo* ₹ 99 /mo when you renew Single Domain 15 GB NVMe Disk 150GB Bandwidth
// 1 GB RAM 2 MySQL Databases 10 Email Accounts ...". VPS: "Basic VPS ₹ 908 Save 45% ₹499 / mo 2 Core CPU 40 GB NVMe Disk
// 1 TB Bandwidth 2 GB RAM Full Root Access ...". Reseller: "Standard ₹1198 Save 50% ₹64 9 25 GB NVMe Disk Upto 20 cPanel
// Accounts ..." (the page splits some prices with a space). The pages don't say which term the sale price needs.
const SHARED_URL = "https://www.hostinghome.in/linux-shared-hosting/";
const VPS_URL = "https://www.hostinghome.in/linux-vps-server/";
const RESELLER_URL = "https://www.hostinghome.in/reseller-hosting/";
const WORDS = { Single: 1, Five: 5, Ten: 10, Unlimited: "unlimited" };
const count = (v) => (v == null ? null : /unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/([A-Z][a-z]+) ₹ ?[\d,]+ Save \d+% ₹ ?([\d,]+) \/ mo\* ₹ ?([\d,]+) \/mo when you renew (\w+) Domains? (\d+) GB NVMe Disk (\d+ ?GB|Unlimited) Bandwidth (\d+) GB RAM .*? (\d+|Unlimited) Emails?/g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "INR",
      url: SHARED_URL,
      price: termPrice({ total: num(m[2]), months: 1, renewalTotal: num(m[3]), renewalMonths: 1, note: "Sale price and the stated renewal price, per month; the page doesn't say which term the sale price needs." }),
      specs: { websites: WORDS[m[4]] ?? null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[7]), vcpu: null, bandwidthGB: m[6] === "Unlimited" ? "unmetered" : num(m[6].replace("GB", "")), emailAccounts: count(m[8]) },
      features: ["free-ssl", "email", "cpanel", "weekly-backups", "ssh"],
      locations: ["IN"],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(\w+ VPS) ₹ ?([\d,]+) Save \d+% ₹ ?([\d,]+) \/ mo (\d+) Core CPU (\d+) GB NVMe Disk (\d+) TB Bandwidth (\d+) GB RAM/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "INR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[3]), months: 1, list: num(m[2]) }), renewalMonthly: null, note: "Monthly price, managed; the page doesn't say what it renews at." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[7]), vcpu: num(m[4]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh", "managed", "cpanel", "weekly-backups"],
      locations: ["IN"],
    });
  }
  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/([A-Z][a-z]+) ₹ ?([\d,]+) Save \d+% ₹ ?([\d, ]+?) (\d+) GB NVMe Disk Upto (\d+) cPanel Accounts (\w+) Domains (\d+) GB Bandwidth (\d+) GB RAM/g)) {
    plans.push({
      name: `Reseller ${m[1]}`,
      category: "reseller",
      currency: "INR",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[3].replace(/ /g, "")), months: 1, list: num(m[2]) }), renewalMonthly: null, note: "Monthly price; the page doesn't say what it renews at." },
      specs: { websites: count(m[6]), accounts: num(m[5]), storageGB: num(m[4]), storageType: "NVMe", ramGB: num(m[8]), vcpu: null, bandwidthGB: num(m[7]), emailAccounts: null },
      features: ["cpanel", "weekly-backups"],
      locations: ["IN"],
    });
  }
  return plans;
}
