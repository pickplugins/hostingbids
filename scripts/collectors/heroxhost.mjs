import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// INR. Shared: "Basic Plan 60% OFF For a personal website ... ₹ 69.00 /mo $ 0.72 /mo* Constant & Transparent Pricing
// Get Started Now Same Renewal Price - Yearly Shared Hosting Resources 1 website 10 GB NVMe SSD storage 1 Business Email
// ... 250 GB Bandwidth 1 vCPU Core 1 GB DDR4 RAM ...": a monthly rate billed yearly that renews at the same price.
// VPS (India): "VPSIN 01 35% OFF ₹ 450 /mo $ 5.39 /mo ... Renewal continues at the locked-in price. 1 vCore 2 GB DDR4
// RAM 20 GB NVMe SSD 500 GB Bandwidth". The reseller page shows no plan cards in its HTML.
const SHARED_URL = "https://www.heroxhost.com/shared-hosting";
const VPS_URL = "https://www.heroxhost.com/servers/vps-hosting";
const SHARED = /(\w+) Plan \d+% OFF [^₹]{0,90}₹ ([\d,.]+) \/mo .{0,120}?Resources (\d+) website (\d+) GB NVMe SSD storage (\d+) Business Email .*? ([\d.]+) (GB|TB) bandwidth (\d+) vCPU core (\d+) GB (?:DDR4 )?RAM/gi;
const VPS = /(VPSIN \d+) \d+% OFF ₹ ([\d,.]+) \/mo .{0,160}?(\d+) vCores? (\d+) GB DDR\d RAM (\d+) GB NVMe SSD ([\d.]+) (GB|TB) Bandwidth/g;

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(SHARED)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "INR",
      url: SHARED_URL,
      price: termPrice({ total: num(m[2]) * 12, months: 12, renewalTotal: num(m[2]) * 12, renewalMonths: 12, note: "Monthly rate billed yearly; the page says it renews at the same price." }),
      specs: { websites: num(m[3]), storageGB: num(m[4]), storageType: "NVMe", ramGB: num(m[9]), vcpu: num(m[8]), bandwidthGB: num(m[6]) * (m[7].toUpperCase() === "TB" ? 1000 : 1), emailAccounts: num(m[5]) },
      features: ["email", "cpanel", "litespeed", "daily-backups", "ssh"],
      locations: [],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(VPS)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "INR",
      url: VPS_URL,
      price: termPrice({ total: num(m[2]), months: 1, note: "Monthly price; the page says renewal stays at the locked-in price." }),
      specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]) * (m[7] === "TB" ? 1000 : 1), emailAccounts: null },
      features: ["ssh"],
      locations: ["IN"],
    });
  }
  return plans;
}
