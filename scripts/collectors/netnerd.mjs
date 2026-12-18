import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// GBP, ex VAT ("All quoted prices exclude VAT"). NetNerd (UK). Business hosting: "Business Hosting £5/mo (for 6 months, then
// £14.99/mo) or only £149.99 / year Host up to 11 websites ... Unlimited disk space 200% CPU core availability 3GB RAM"; the yearly
// price is used. Managed VPS, monthly: "Managed Enhance VPS Level 2 Server ... £24.99 /mo 2 CPU Cores 4 GB Ram 60GB SSD disk Unlimited
// bandwidth". cPanel reseller, monthly: "cPanel Reseller Hosting 10 £10.00 /mo Reseller Web Host Manager Account: Up to 10GB Total Disk
// Space Usage Up to 10 cPanel hosting accounts".
const BASE = "https://netnerd.com/";

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const biz = await page("business-hosting/");
  for (const m of biz.matchAll(/(Business|Pro) Hosting £[\d.]+\/mo \(for (\d+) months, then £([\d.]+)\/mo\) or only £([\d.]+) \/ year Host (?:up to (\d+)|unlimited) websites .{0,120}?(Unlimited|\d+GB) disk space (\d+)% CPU core availability (\d+)GB RAM/g)) {
    plans.push({
      name: `${m[1]} Hosting`, category: "shared", currency: "GBP", url: BASE + "business-hosting/",
      price: { ...termPrice({ total: Number(m[4]), months: 12 }), note: `Billed yearly, ex VAT (monthly: £${m[3]}/month after a ${m[2]}-month discount).${m[6] === "Unlimited" ? " Disk space advertised as unlimited." : ""}` },
      specs: {
        websites: m[5] ? num(m[5]) : "unlimited", storageGB: m[6] === "Unlimited" ? null : num(m[6].replace("GB", "")), storageType: null,
        ramGB: num(m[8]), vcpu: num(m[7]) / 100, bandwidthGB: "unmetered", emailAccounts: "unlimited",
      },
      features: ["free-ssl", "email", "free-domain", "daily-backups"], locations: ["GB"],
    });
  }

  const vps = await page("managed-vps/");
  for (const m of vps.matchAll(/(Managed (?:Enhance|cPanel) VPS Level \d+) Server [^£]{0,160}£([\d.]+) \/mo (\d+) CPU Cores? (\d+) GB Ram (\d+)GB SSD disk/g)) {
    plans.push({
      name: m[1], category: "vps", currency: "GBP", url: BASE + "managed-vps/",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: "Monthly price, ex VAT; fully managed with a control panel licence." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "SSD", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["managed", "daily-backups", ...(m[1].includes("cPanel") ? ["cpanel"] : [])], locations: ["GB"],
    });
  }

  const resel = await page("reseller-hosting/");
  const seen = new Set();
  for (const m of resel.matchAll(/(cPanel Reseller Hosting \d+) £([\d.]+) \/mo Reseller Web Host Manager Account: Up to (\d+)GB Total Disk Space Usage Up to (\d+) cPanel/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: m[1], category: "reseller", currency: "GBP", url: BASE + "reseller-hosting/",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: "Monthly price, ex VAT." },
      specs: { websites: null, accounts: num(m[4]), storageGB: num(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "cpanel", "litespeed", "daily-backups"], locations: ["GB"],
    });
  }
  return plans;
}
