import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// India VPS in USD. The page has Linux and Windows tabs and one table per region; only the first table (Linux) is read:
// "Starter 1 vCPU Core 1 GB 25 GB 500 GB Ahmedabad 1 Month Plan Best $15.00 3 Month Plan POPULAR $45.00 6 Month Plan
// SAVE 5% $85.50 $90.00 12 Month Plan SAVE 8% $165.60 $180.00 Buy now". The page calls its prices estimates, with the
// final price on the client portal. Monthly price used; no renewal price is given.
const URL = "https://www.serverwala.com/en-in/vps/vps-india";
const HEAD = "Plan CPU RAM Storage Bandwidth Region Price";
const ROW = /(\w+) (\d+) vCPU Core (\d+) GB (\d+) GB (\d+) GB (\w+) 1 Month Plan Best \$([\d.]+) .*? 12 Month Plan SAVE (\d+)% \$([\d.]+)/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const start = text.indexOf(HEAD);
  if (start < 0) return [];
  const next = text.indexOf(HEAD, start + HEAD.length);
  const table = text.slice(start, next > 0 ? next : undefined);
  return [...table.matchAll(ROW)].map((m) => ({
    name: `Linux VPS ${m[1]}`,
    category: "vps",
    currency: "USD",
    url: URL,
    price: { ...termPrice({ total: num(m[7]), months: 1 }), renewalMonthly: null, note: `Monthly price in ${m[6]} (the page calls it an estimate); $${m[9]} for 12 months (${m[8]}% off).` },
    specs: { websites: null, storageGB: num(m[4]), storageType: null, ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: num(m[5]), emailAccounts: null },
    features: ["ssh"],
    locations: ["IN"],
  }));
}
