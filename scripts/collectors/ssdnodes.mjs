import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD, billed yearly. Unmanaged KVM VPS: "KVM / SMALL $83 $66 Per Year Save $342! 8GB RAM 160GB SSD 2x Intel Silver vCPU 4TB/Month
// Outbound Transfer". The first price is crossed out; renewal isn't stated. Data centres in the US, Canada, Europe and Asia.
const URL_ = "https://www.ssdnodes.com/pricing/";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const seen = new Set();
  const plans = [];
  for (const m of text.matchAll(/KVM \/ ([\dX-]*[A-Z]+) \$([\d,]+) \$([\d,]+) Per Year .{0,20}?(\d+)GB RAM ([\d.]+)(GB|TB) (SSD|NVMe) (\d+)x [\w ]{0,20}?vCPU (\d+)TB\/Month/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: `KVM ${m[1][0]}${m[1].slice(1).toLowerCase()}`, category: "vps", currency: "USD", url: URL_,
      price: { ...termPrice({ total: num(m[3]), months: 12, list: num(m[2]) / 12 }), renewalMonthly: null, note: `Yearly price ($${m[2]} crossed out); renewal not stated.` },
      specs: { websites: null, storageGB: Number(m[5]) * (m[6] === "TB" ? 1000 : 1), storageType: m[7], ramGB: num(m[4]), vcpu: num(m[8]), bandwidthGB: num(m[9]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  }
  return plans;
}
