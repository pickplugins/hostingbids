import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Shared: "SHARED Starter The ideal starting point ... $4.39 Save 21 % vs monthly $3.44 /mo $82.59 billed every 2 years Renews at
// $3.44 /mo for 2 years. ... ORDER 1 Domain ~10,000 Visits Monthly 30 GB NVMe SSD Unlimited Bandwidth". The default term is 2 years and
// the page says it renews at the same rate. Data centres worldwide; the plan page doesn't say which.
const URL_ = "https://ultahost.com/shared-hosting";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const seen = new Set();
  const plans = [];
  for (const m of text.matchAll(/SHARED (\w+) [A-Z][^$]{0,100}? \$([\d.]+) Save \d+ % vs monthly \$([\d.]+) \/mo \$([\d.,]+) billed every (\d+) years? Renews at \$([\d.]+) \/mo.{0,40}?ORDER (\d+|Unlimited) Domains? .{0,30}?(\d+) GB NVMe SSD/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    const months = num(m[5]) * 12;
    plans.push({
      name: m[1], category: "shared", currency: "USD", url: URL_,
      price: { ...termPrice({ total: num(m[4]), months, renewalTotal: Number(m[6]), renewalMonths: 1, list: Number(m[2]) }), note: `Price billed every ${m[5]} years ($${m[2]}/mo paying monthly), renews at the same rate.` },
      specs: { websites: m[7] === "Unlimited" ? "unlimited" : num(m[7]), storageGB: num(m[8]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: null },
      features: ["free-ssl", "cpanel", "daily-backups"], locations: [],
    });
  }
  return plans;
}
