import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// USD, monthly price first then longer terms: "Foundation $1.95 /Month $5.85 /Quarterly $11.70 /Semi-Annuall $23.40
// /Annually 2 GB SSD Storage Unlimited Bandwidth Unlimited Domains ... Plesk Obsidian Panel ..." (Los Angeles). KVM VPS:
// "KVM-512 $3.99 /Month $11.97 /Quarterly ... 1 x CPU 512 MB Memory 15 GB SSD Storage 1 TB Premium Bandwidth ...".
// The longer terms cost the same per month, so the monthly price is used. No renewal prices are given.
const SHARED_URL = "https://www.hostnamaste.com/linux-plesk-shared-hosting.php";
const VPS_URL = "https://www.hostnamaste.com/kvm-vps.php";
const NOTE = "Monthly price; the page doesn't say what it renews at.";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/([A-Z][a-z]+) \$([\d.]+) \/Month .{0,90}? (\d+) GB SSD Storage (Unlimited|\d+ GB) Bandwidth (Unlimited|\d+) Domains/g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "USD",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: NOTE },
      specs: { websites: m[5] === "Unlimited" ? "unlimited" : num(m[5]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: m[4] === "Unlimited" ? "unmetered" : num(m[4].split(" ")[0]), emailAccounts: "unlimited" },
      features: ["free-ssl", "email", "plesk", "litespeed", "daily-backups"],
      locations: ["US"],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(KVM-\d+) \$([\d.]+) \/Month .{0,90}? (\d+) x CPUs? (\d+) (MB|GB) Memory (\d+) GB SSD Storage ([\d.]+) TB/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "USD",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: NOTE },
      specs: { websites: null, storageGB: num(m[6]), storageType: "SSD", ramGB: m[5] === "MB" ? num(m[4]) / 1024 : num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[7]) * 1000, emailAccounts: null },
      features: ["ssh"],
      locations: [],
    });
  }
  return plans;
}
