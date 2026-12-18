import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Cloud web hosting: "Starter Cloud Ideal for beginner/personal websites $11.64 Save 75% $2.91 /mo Details 1 Website ~10,000 Visits
// Monthly 1 GB RAM 25 GB NVMe Storage". The page doesn't state the term the discounted rate needs or the renewal; the crossed-out price
// is kept as the regular monthly price. Data centres in the US and the Netherlands.
const URL_ = "https://namehero.com/web-hosting";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const seen = new Set();
  const plans = [];
  for (const m of text.matchAll(/(\w+ Cloud) [A-Z][^$]{0,60}? \$([\d.]+) Save \d+% \$([\d.]+) \/mo Details (\d+|Unlimited) Websites? .{0,40}?(\d+) GB RAM (\d+) GB NVMe Storage( FREE Domain)?/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: m[1], category: "shared", currency: "USD", url: URL_,
      price: { ...termPrice({ total: Number(m[3]), months: 1, list: Number(m[2]) }), renewalMonthly: null, note: `Discounted monthly rate ($${m[2]}/mo regular); billing term and renewal not stated.` },
      specs: { websites: m[4] === "Unlimited" ? "unlimited" : num(m[4]), storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: null, bandwidthGB: "unmetered", emailAccounts: null },
      features: ["free-ssl", "cpanel", "litespeed", "free-migration", ...(m[7] ? ["free-domain"] : [])], locations: [],
    });
  }
  return plans;
}
