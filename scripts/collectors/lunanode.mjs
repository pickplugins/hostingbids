import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD ("All displayed prices are in USD"). LunaNode, a Canadian cloud host (Toronto and Montreal, plus regions abroad). KVM virtual
// machines billed by the hour, with a monthly figure: "s.1 $ 7 PER MONTH $ 0.00972 PER HOUR 1 GB RAM 2 Virtual Cores 20 GB SSD Storage
// 2000 GB Bandwidth" (general-purpose s.*, memory-optimised m.*, compute-optimised c.* with dedicated cores).
const URL_ = "https://www.lunanode.com/pricing";
const LINE = { s: "General purpose", m: "Memory-optimized", c: "Compute-optimized" };

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/\b([smc])\.(\w+) \$ ([\d.]+) PER MONTH \$ [\d.]+ PER HOUR ([\d.]+) GB RAM (\d+) (?:Virtual|Dedicated) Cores? (\d+) GB SSD Storage (\d+) GB Bandwidth/g)].map((m) => ({
    name: `${m[1]}.${m[2]}`, category: "cloud", currency: "USD", url: URL_,
    price: { ...termPrice({ total: Number(m[3]), months: 1 }), note: `${LINE[m[1]]} VM; billed hourly, shown as the monthly total.` },
    specs: { websites: null, storageGB: num(m[6]), storageType: "SSD", ramGB: num(m[4]), vcpu: num(m[5]), bandwidthGB: num(m[7]), emailAccounts: null },
    features: ["ssh", "root-access", "hourly-billing"], locations: ["CA", "FR"],
  }));
}
