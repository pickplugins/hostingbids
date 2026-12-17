import { fetchPage, toText, num, readSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Shared cards come twice, monthly then annually: "Starter 1 Gb ৳90 /Monthly 1GB SSD Storage 100GB Bandwidth 3 Addon
// Domain 5 Sub Domain 5 Email Accounts 5 Databases ORDER NOW" ... "Starter 1 Gb ৳1080 /Annually ...". The annual price is
// used, with the monthly one as the list price. VPS: "NM-VPS-1 ৳1120 /Monthly 1 Core 3.8 GHz Processor 1 GB Memory DDR-4
// 20GB NVMe PCI Gen 4 1TB Bandwidth Full Root Access ...". No renewal prices are given.
const SHARED_URL = "https://hostpico.com/shared-hosting/";
const VPS_URL = "https://hostpico.com/vps-hosting/";
const CARD = /(\w+) \d+ ?G[Bb] ৳([\d,]+) \/(Monthly|Annually) (.*?) ORDER NOW/g;
const VPS = /([\w-]+) ৳([\d,]+) \/Monthly (\d+) Cores? [\d.]+ GHz Processor (\d+) GB Memory \S+ (\d+)GB NVMe .*? (\d+)TB Bandwidth/g;

export default async function collect() {
  const text = toText(await fetchPage(SHARED_URL));
  const monthly = {};
  const yearly = [];
  for (const m of text.matchAll(CARD)) {
    if (m[3] === "Monthly") monthly[m[1]] = num(m[2]);
    else yearly.push(m);
  }
  const plans = yearly.map((m) => {
    const body = m[4]
      .replace(/(\d+)GB SSD/, "$1 GB SSD")
      .replace(/(\d+)GB Bandwidth/, "$1 GB Bandwidth")
      .replace(/(\d+) Addon Domains?/, (_, n) => `${Number(n) + 1} Websites`);
    const { specs, features } = readSpecs(body);
    return {
      name: m[1],
      category: "shared",
      currency: "BDT",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12, list: monthly[m[1]] ?? null }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
      specs,
      features: [...new Set([...features, "cpanel"])],
      locations: [],
    };
  });
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(VPS)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "BDT",
      url: VPS_URL,
      price: termPrice({ total: num(m[2]), months: 1, note: "Monthly price." }),
      ...vpsSpecs({ body: "Full Root Access", cpu: m[3], ram: m[4], storage: m[5], storageType: "NVMe", bandwidth: Number(m[6]) * 1000 }),
      locations: [],
    });
  }
  return plans;
}
