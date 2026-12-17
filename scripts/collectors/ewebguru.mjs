import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Cards give USD and INR; INR is used. Shared (yearly, DirectAdmin): "Starter Bronze Plan 1 Domain · Entry Level
// $ 18.50 /yr ₹ 1,295 /yr 1 GB Web Space 5 GB Bandwidth 1 Domain Limit ...". VPS (unmanaged): "Starter UM1 VPS 1 Core ·
// 60 GB NVMe SSD $ 4.66 /mo ₹ 350 /mo 60 GB NVMe SSD Disk 4 GB RAM 1 Core CPU Unlimited Bandwidth". Reseller (monthly):
// "Starter Baby Reseller Unlimited Domains · FTP $ — /mo ₹ 249 /mo 10 GB Web Space 100 GB Bandwidth ...".
// No renewal prices are given.
const SHARED_URL = "https://www.ewebguru.com/linux-hosting.html";
const VPS_URL = "https://www.ewebguru.com/linux-vps.html";
const RESELLER_URL = "https://www.ewebguru.com/linux-reseller-hosting.html";
const size = (v) => (/unlimited/i.test(v) ? "unlimited" : num(v.split(" ")[0]));
const NOTE = "The page doesn't say what it renews at.";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(\w+) Plan [^₹$]{0,40}\$ [\d.]+ \/yr ₹ ([\d,]+) \/yr (\d+ GB|Unlimited) Web Space (\d+ GB|Unlimited) Bandwidth (\d+|Unlimited) Domain/g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "INR",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: `Yearly price. ${NOTE}` },
      specs: { websites: size(m[5]), storageGB: m[3] === "Unlimited" ? null : size(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: m[4] === "Unlimited" ? "unmetered" : size(m[4]), emailAccounts: null },
      features: ["free-ssl", "directadmin"],
      locations: ["IN"],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(UM\d+) VPS [^₹$]{0,40}\$ [\d.]+ \/mo ₹ ([\d,]+) \/mo (\d+) GB NVMe SSD Disk (\d+) GB RAM (\d+) Core CPU (Unlimited|\d+ \w+) Bandwidth/g)) {
    plans.push({
      name: `Linux VPS ${m[1]}`,
      category: "vps",
      currency: "INR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: `Monthly price, unmanaged. ${NOTE}` },
      specs: { websites: null, storageGB: num(m[3]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[5]), bandwidthGB: m[6] === "Unlimited" ? "unmetered" : null, emailAccounts: null },
      features: ["ssh"],
      locations: ["IN"],
    });
  }
  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(\w+) Reseller Unlimited Domains [^₹]{0,40}₹ ([\d,]+) \/mo (\d+) GB Web Space ([\d,]+) GB Bandwidth/g)) {
    plans.push({
      name: `${m[1]} Reseller`,
      category: "reseller",
      currency: "INR",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: `Monthly price. ${NOTE}` },
      specs: { websites: "unlimited", accounts: null, storageGB: num(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: null },
      features: ["directadmin"],
      locations: ["IN"],
    });
  }
  return plans;
}
