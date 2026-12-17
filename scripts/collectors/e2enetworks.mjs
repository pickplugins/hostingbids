import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Cloud price tables in INR (USD beside them), hourly and monthly. Dedicated-CPU instances: "SDC3-4.30GB 4 ≥ 2.8 GHz 30
// 125 GB ₹9.50 $0.099 ₹6,954.00 $72.43" (vCPUs, frequency, RAM GB, NVMe disk, hourly, monthly). E1 Linux instances:
// "E1LC-2.6GB 2 6 ₹4.48 $0.044 ₹894.02 $32.32" (vCPUs, RAM GB, hourly, monthly; disk priced separately).
const URL = "https://www.e2enetworks.com/pricing";
const SDC = /(SDC3-[\d.-]+GB) (\d+) ≥ [\d.]+ GHz (\d+) (\d+) GB ₹([\d,.]+) \$[\d.]+ ₹([\d,.]+)/g;
const E1 = /(E1LC-[\d.]+GB) (\d+) (\d+) ₹([\d,.]+) \$[\d.]+ ₹([\d,.]+)/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  const seen = new Set();
  const add = (plan) => {
    if (seen.has(plan.name)) return;
    seen.add(plan.name);
    plans.push(plan);
  };
  for (const m of text.matchAll(SDC)) {
    add({
      name: m[1],
      category: "cloud",
      currency: "INR",
      url: URL,
      price: termPrice({ total: num(m[6]), months: 1, note: `Monthly price, or ₹${m[5]}/hour; dedicated vCPUs.` }),
      specs: { websites: null, storageGB: num(m[4]), storageType: "NVMe", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "hourly-billing"],
      locations: ["IN"],
    });
  }
  for (const m of text.matchAll(E1)) {
    add({
      name: m[1],
      category: "cloud",
      currency: "INR",
      url: URL,
      price: termPrice({ total: num(m[5]), months: 1, note: `Monthly price, or ₹${m[4]}/hour; storage is billed separately.` }),
      specs: { websites: null, storageGB: null, storageType: null, ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "hourly-billing"],
      locations: ["IN"],
    });
  }
  return plans;
}
