import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Shared: "Lite ... Original price: $14.95 $1.95 /month Pre-paid for 12 months. Renews at $14.95/month Core Features 5 Websites
// 25 GB Web Space Unmetered Traffic". Reseller has the same shape ("RH-25 ... 60 GB SSD Disk Space 600 GB Transfer 25 cPanel
// Accounts"). Self-managed VPS: "Self-managed VPS 4GB ... Original price: $19.99 $6.49 /month Today you pay $6.49/mo for 24 months.
// Renews at $19.99/mo for the same term. ... 1 vCPU 4 GB RAM 50 GB NVMe Storage Unmetered Transfer". Data centres in the US,
// Canada and Europe; the plan pages don't say which.
const BASE = "https://greengeeks.com/";
const G = "[^\\w$]*"; // icon glyphs between items

const term = (m, intro, months, renew, list) => ({
  ...termPrice({ total: Number(intro) * num(months), months: num(months), renewalTotal: Number(renew), renewalMonths: 1, list: Number(list) }),
  note: `Price for a ${months}-month term, renews at $${renew}/mo.`,
});

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}pricing/`));
  const seen = new Set();
  const sharedRe = new RegExp(`(Lite|Pro|Premium) [A-Z][^$]{0,120}?Original price: \\$([\\d.]+) \\$([\\d.]+) \\/month Pre-paid for (\\d+) months\\. Renews at \\$([\\d.]+)\\/month Core Features${G}(\\d+|Unlimited) Websites${G}(\\d+) GB Web Space`, "g");
  for (const m of shared.matchAll(sharedRe)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: m[1], category: "shared", currency: "USD", url: `${BASE}pricing/`,
      price: term(m, m[3], m[4], m[5], m[2]),
      specs: { websites: m[6] === "Unlimited" ? "unlimited" : num(m[6]), storageGB: num(m[7]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "free-domain", "email", "cpanel", "litespeed", "daily-backups", "free-migration"], locations: [],
    });
  }
  const reseller = toText(await fetchPage(`${BASE}reseller-hosting/`));
  const resellerRe = new RegExp(`(RH-\\d+) [A-Z][^$]{0,80}?Original price: \\$([\\d.]+) \\$([\\d.]+) \\/month Pre-paid for (\\d+) months\\. Renews at \\$([\\d.]+)\\/month Core Features${G}(\\d+) GB SSD Disk Space${G}(\\d+) GB Transfer${G}(\\d+) cPanel Accounts`, "g");
  for (const m of reseller.matchAll(resellerRe)) {
    plans.push({
      name: `Reseller ${m[1]}`, category: "reseller", currency: "USD", url: `${BASE}reseller-hosting/`,
      price: term(m, m[3], m[4], m[5], m[2]),
      specs: { websites: null, accounts: num(m[8]), storageGB: num(m[6]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: num(m[7]), emailAccounts: null },
      features: ["free-ssl", "cpanel"], locations: [],
    });
  }
  const vps = toText(await fetchPage(`${BASE}vps-hosting/`));
  const vpsRe = new RegExp(`Self-managed VPS (\\d+GB) [A-Z][^$]{0,100}?Original price: \\$([\\d.]+) \\$([\\d.]+) \\/month Today you pay \\$[\\d.]+\\/mo for (\\d+) months\\. Renews at \\$([\\d.]+)\\/mo.{0,60}?Core Resources${G}(\\d+) vCPU${G}(\\d+) GB RAM${G}(\\d+) GB NVMe Storage`, "g");
  for (const m of vps.matchAll(vpsRe)) {
    plans.push({
      name: `Self-managed VPS ${m[1]}`, category: "vps", currency: "USD", url: `${BASE}vps-hosting/`,
      price: term(m, m[3], m[4], m[5], m[2]),
      specs: { websites: null, storageGB: num(m[8]), storageType: "NVMe", ramGB: num(m[7]), vcpu: num(m[6]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  }
  return plans;
}
