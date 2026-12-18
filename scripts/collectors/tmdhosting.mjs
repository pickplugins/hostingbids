import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Shared, paid triennially: "Starter Affordable cPanel Linux hosting, ideal for beginners. $4.49/mo Paid Triennially. Save 70%!
// $14.99/mo Free Domain ... Plan includes: 1 Website 50GB SSD Space". The crossed-out $14.99 is the monthly-billing price; renewal isn't
// stated. Managed cPanel VPS, monthly: "cPanel 4GB Begin confidently ... $69/mo Paid Monthly. ... Plan includes: 2 CPU cores 4GB
// dedicated RAM 100GB NVMe SSD storage ... 1TB Monthly Bandwidth". Data centres in the US and abroad; the pages don't say which.
const BASE = "https://www.tmdhosting.com/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}shared-hosting.html`));
  const seen = new Set();
  for (const m of shared.matchAll(/(Starter|Business|Enterprise|Professional|Premium) [A-Z][^$]{0,90}? \$([\d.]+)\/mo Paid Triennially\. Save \d+%! \$([\d.]+)\/mo .{0,120}?Plan includes: (\d+|Unlimited) Websites? (\d+GB|Unlimited) SSD Space/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: m[1], category: "shared", currency: "USD", url: `${BASE}shared-hosting.html`,
      price: { ...termPrice({ total: Number(m[2]) * 36, months: 36, list: Number(m[3]) }), renewalMonthly: null, note: `Price paid for 3 years ($${m[3]}/mo paying monthly); renewal not stated.${m[5] === "Unlimited" ? " Disk space advertised as unlimited." : ""}` },
      specs: { websites: m[4] === "Unlimited" ? "unlimited" : num(m[4]), storageGB: m[5] === "Unlimited" ? null : num(m[5].replace("GB", "")), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "free-domain", "email", "cpanel", "litespeed", "free-migration"], locations: [],
    });
  }
  const vps = toText(await fetchPage(`${BASE}vps-hosting.html`));
  const seenV = new Set();
  for (const m of vps.matchAll(/(\d+GB) [A-Z][^$]{0,90}? \$([\d.]+)\/mo Paid Monthly\. .{0,60}?Plan includes: (\d+) CPU cores (\d+)GB dedicated RAM (\d+)GB NVMe SSD storage .{0,200}?(\d+)TB Monthly Bandwidth/g)) {
    if (seenV.has(m[1])) continue;
    seenV.add(m[1]);
    plans.push({
      name: `cPanel VPS ${m[1]}`, category: "vps", currency: "USD", url: `${BASE}vps-hosting.html`,
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: "Monthly price, managed, cPanel Solo included." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access", "managed", "cpanel"], locations: [],
    });
  }
  return plans;
}
