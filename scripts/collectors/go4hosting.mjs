import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Public cloud price table in INR, monthly with an hourly rate: "2400 /mo 3.33 /hr 2 CPU 8 Ram 30 SSD Disk 3 TB Data
// Transfer Select Plan". The NVMe shared hosting page shows no prices, so only cloud servers are read.
const URL = "https://go4hosting.in/services/cloud/public/pricing";
const ROW = /([\d,]+) \/mo ([\d.]+) \/hr (\d+) CPU (\d+) Ram (\d+) SSD Disk (\d+) TB Data Transfer/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const seen = new Set();
  const plans = [];
  for (const m of text.matchAll(ROW)) {
    const name = `Cloud ${m[3]} vCPU / ${m[4]} GB`;
    if (seen.has(name)) continue;
    seen.add(name);
    plans.push({
      name,
      category: "cloud",
      currency: "INR",
      url: URL,
      price: termPrice({ total: num(m[1]), months: 1, note: `Monthly price, or ₹${m[2]}/hour.` }),
      specs: { websites: null, storageGB: num(m[5]), storageType: "SSD", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh", "hourly-billing"],
      locations: ["IN"],
    });
  }
  return plans;
}
