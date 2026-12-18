import { fetchPage, firstNum, num, termPrice, toText } from "../lib/html.mjs";

// Philippine host (ALC Hosting) with prices in USD and PHP; the PHP ones are used. Shared, monthly, VAT exclusive: "₱250.00 /mo Was
// ₱400.00/mo * Titanium ... 15 GB NVMe Storage Hosting for Unlimited Websites Unlimited Email Addresses 500 GB Bandwidth 1 Free Domain
// Included". The "Was" price isn't stated as the renewal. Reseller is yearly: "Bronze Silver Gold ... ₱2,500 /yearly! ... Disk Space
// NVMe Storage 60 GB 100 GB 160 GB Monthly Bandwidth 2 TB 4 TB 8 TB cPanel Accounts 4 8 15". Shared runs in the US, EU and Asia.
const BASE = "https://alchosting.net/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}web-hosting/`));
  for (const m of shared.matchAll(/₱([\d,]+)\.\d\d \/mo Was ₱([\d,]+)\.\d\d\/mo \* (\w+) [^₱$]{0,80}? (\d+ GB|Unlimited) NVMe Storage Hosting for (Unlimited|\d+) Websites? (Unlimited|\d+) Email Addresses ([\d.]+ (?:GB|TB)|Unmetered) Bandwidth/g)) {
    plans.push({
      name: m[3], category: "shared", currency: "PHP", url: `${BASE}web-hosting/`,
      price: { ...termPrice({ total: num(m[1]), months: 1, list: num(m[2]) }), renewalMonthly: null, note: "Monthly price, VAT exclusive; the site shows a crossed-out regular price, renewal not stated." },
      specs: { websites: m[5] === "Unlimited" ? "unlimited" : num(m[5]), storageGB: m[4] === "Unlimited" ? null : firstNum(m[4]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: m[7] === "Unmetered" ? "unmetered" : Number(m[7].match(/[\d.]+/)[0]) * (/TB/.test(m[7]) ? 1000 : 1), emailAccounts: m[6] === "Unlimited" ? "unlimited" : num(m[6]) },
      features: ["free-ssl", "free-domain", "email", "cpanel", "litespeed", "daily-backups", "free-migration"], locations: [],
    });
  }
  const reseller = toText(await fetchPage(`${BASE}reseller-hosting/`));
  const t = reseller.match(/Bronze Silver Gold COMPARE RESELLER HOSTING (.{0,500}?Disk Space .{0,300})/)?.[1] ?? "";
  const prices = [...t.matchAll(/₱([\d,]+) \/yearly!/g)].map((m) => num(m[1]));
  const disk = [...(t.match(/NVMe Storage ((?:\d+ GB ?){3})/)?.[1] ?? "").matchAll(/(\d+) GB/g)].map((m) => num(m[1]));
  const bw = [...(t.match(/Monthly Bandwidth ((?:\d+ TB ?){3})/)?.[1] ?? "").matchAll(/(\d+) TB/g)].map((m) => num(m[1]) * 1000);
  const accounts = (t.match(/cPanel Accounts ((?:\d+ ?){3})/)?.[1] ?? "").trim().split(" ").map(Number);
  ["Bronze", "Silver", "Gold"].forEach((name, i) => {
    if (!prices[i]) return;
    plans.push({
      name: `Reseller ${name}`, category: "reseller", currency: "PHP", url: `${BASE}reseller-hosting/`,
      price: { ...termPrice({ total: prices[i], months: 12 }), note: "Yearly price." },
      specs: { websites: null, accounts: accounts[i] ?? null, storageGB: disk[i] ?? null, storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: bw[i] ?? null, emailAccounts: null },
      features: ["cpanel", "litespeed", "daily-backups"], locations: [],
    });
  });
  return plans;
}
