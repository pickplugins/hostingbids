import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Liquid Web (Lansing, Michigan). VPS cards, monthly: "4 GB RAM $18/mo Buy now Self or fully managed 2 vCPU 4 GB RAM 80 GB SSD 3
// TB bandwidth". The page says these are promotions for new accounts; the regular price isn't stated. Its dedicated server page mixes
// promotions and term discounts per card, so dedicated servers aren't collected. Data centres in the US and Europe.
const URL_ = "https://www.liquidweb.com/vps-hosting/";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const seen = new Set();
  const plans = [];
  for (const m of text.matchAll(/(\d+) GB RAM \$([\d.]+)\/mo Buy now Self or fully managed (\d+) vCPU \d+ GB RAM (\d+) GB SSD (\d+) TB bandwidth/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: `VPS ${m[1]} GB`, category: "vps", currency: "USD", url: URL_,
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly promotional price for new accounts; regular price not stated. Self or fully managed." },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[1]), vcpu: num(m[3]), bandwidthGB: num(m[5]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  }
  return plans;
}
