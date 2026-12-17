import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// INR. Shared (yearly): "Linux Shared 1 2999 Per Year 2 GB Web Space 10 GB Bandwidth 1 Website SSD Drive 2 Email
// Accounts ... 1 Year - Rs. 2999 2 Year - Rs. 5995 3 Year - Rs. 8995 Order Now". VPS (monthly, self-managed): "Linux VPS
// 1 1099 Per Month 4 GB Dedicated RAM 80 GB Storage 1 Cores 4 TB Transfer ...". Reseller (yearly): "WHM - SSD 10 21999
// Per Year 15 GB Space 300 GB Bandwidth 10 cPanel ...". Servers are in the United States. No renewal prices are given.
const SHARED_URL = "https://www.hostjinni.com/linux-shared-web-hosting.html";
const VPS_URL = "https://www.hostjinni.com/linux-vps-hosting.html";
const RESELLER_URL = "https://www.hostjinni.com/linux-reseller-web-hosting.html";
const NOTE = "The page doesn't say what it renews at.";
const bw = (v) => (/unlimited/i.test(v) ? "unmetered" : num(v));

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/Linux Shared (\d+) ([\d,]+) Per Year (\d+) GB Web Space\*? (?:\* )?(\d+ GB|Unlimited) Bandwidth\*? (\d+) (?:Websites?|Domains?) SSD Drive (\d+) Email/g)) {
    plans.push({
      name: `Linux Shared ${m[1]}`,
      category: "shared",
      currency: "INR",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: `Yearly price. ${NOTE}` },
      specs: { websites: num(m[5]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: bw(m[4].replace(" GB", "")), emailAccounts: num(m[6]) },
      features: ["email", "cpanel"],
      locations: ["US"],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/Linux VPS (\d+) ([\d,]+) Per Month (\d+) GB Dedicated RAM (\d+) GB Storage (\d+) Cores (\d+) TB Transfer/g)) {
    plans.push({
      name: `Linux VPS ${m[1]}`,
      category: "vps",
      currency: "INR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: `Monthly price, self-managed. ${NOTE}` },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[3]), vcpu: num(m[5]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh"],
      locations: ["US"],
    });
  }
  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/WHM - SSD (\d+) ([\d,]+) Per Year (\d+) GB Space (\d+ GB|Unlimited) Bandwidth (\d+) cPanel/g)) {
    plans.push({
      name: `WHM SSD ${m[1]}`,
      category: "reseller",
      currency: "INR",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: `Yearly price. ${NOTE}` },
      specs: { websites: "unlimited", accounts: num(m[5]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: bw(m[4].replace(" GB", "")), emailAccounts: "unlimited" },
      features: ["email", "cpanel"],
      locations: ["US"],
    });
  }
  return plans;
}
