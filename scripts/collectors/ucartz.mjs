import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Indian host (since 2013) selling KVM VPS in its USA data centre. Cards: "VPS Lite ENTRY LEVEL Included features 1 vCPU 4 GB RAM
// 50 GB NVMe SSD Unmetered $120.00 Save 60% $ 10.00 /mo Renews at the same price"; the page's summary lists the yearly totals
// ("Yearly VPS Lite $48.00, VPS Standard $120.00, ..."), which are used.
const URL_ = "https://ucartz.com/kvm-vps";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const yearly = Object.fromEntries([...(text.match(/Yearly (VPS .{0,140}?\$[\d.]+(?:, VPS \w+ \$[\d.]+)*)/)?.[1] ?? "").matchAll(/(VPS \w+) \$([\d.]+)/g)].map((m) => [m[1], Number(m[2])]));
  const seen = new Set();
  const plans = [];
  for (const m of text.matchAll(/(VPS (?:Lite|Standard|Pro|Elite)) [A-Z ]{3,30} Included features (\d+) vCPU (\d+) GB RAM (\d+) GB NVMe SSD Unmetered \$[\d.]+ Save \d+% \$ ([\d.]+) \/mo/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    const year = yearly[m[1]];
    plans.push({
      name: m[1], category: "vps", currency: "USD", url: URL_,
      price: year
        ? { ...termPrice({ total: year, months: 12, list: Number(m[5]) }), note: `Yearly price ($${m[5]}/mo paying monthly); USA data centre.` }
        : { ...termPrice({ total: Number(m[5]), months: 1 }), note: "Monthly price; USA data centre." },
      specs: { websites: null, storageGB: num(m[4]), storageType: "NVMe", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["US"],
    });
  }
  return plans;
}
