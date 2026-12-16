import { fetchPage, toText, termPrice, vpsSpecs, num } from "../lib/html.mjs";

// https://contabo.com/en/vps/ (Cloud VPS, prices in EUR) lists each plan twice; the spec list
// reads "Cloud VPS 4 €6.40 € 5 76 € / month Including VAT Excluding VAT • 4 vCPU Cores • 8 GB RAM
// • 100 GB SSD ... Unlimited Traffic*". €5.76 is the monthly price on the page's default 24-month
// term ("for the first 24 months"); €6.40 is the crossed-out price. Contabo localises prices by
// visitor region and the page shows a VAT toggle, so the note says so.
const URL = "https://contabo.com/en/vps/";
const CARD = /(Cloud VPS \d+) €([\d.]+) € (\d+) (\d+) € \/ month Including VAT Excluding VAT • (\d+) vCPU Cores • (\d+) GB RAM • (\d+) ?GB (SSD|NVMe)/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const term = Number(text.match(/for the first (\d+) months/)?.[1] ?? 1);
  const plans = [];
  const seen = new Set();
  for (const m of text.matchAll(CARD)) {
    const [, name, list, whole, cents, cpu, ram, disk, type] = m;
    if (seen.has(name)) continue;
    seen.add(name);
    const monthly = Number(`${whole}.${cents}`);
    const { specs, features } = vpsSpecs({ body: m[0] + " full root access", cpu, ram, storage: disk, storageType: type, bandwidth: "unlimited" });
    plans.push({
      name,
      category: "vps",
      currency: "EUR",
      url: URL,
      price: {
        ...termPrice({ total: monthly * term, months: term, list: num(list) }),
        renewalMonthly: null,
        note: `Monthly price on a ${term}-month term (regular €${list}); Contabo sets prices by region and the page doesn't say whether VAT is included or what the term renews at.`,
      },
      specs,
      features,
      locations: ["EU", "GB", "US", "SG", "JP", "IN", "AU"], // the page's region list
    });
  }
  return plans;
}
