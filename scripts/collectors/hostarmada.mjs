import { fetchPage, firstNum, num, termPrice, toText } from "../lib/html.mjs";

// USD. Cards: "Start Dock 84% OFF $1.91 /mo Regular Price: $11.95 /mo Free domain Powered by Specifications 15 GB NVMe Storage 2 Cores
// CPU 2 GB RAM 1 Website(s)". Reseller: "Sitedust 30% OFF The best plan ... $19.60 /mo Regular Price: $28.00 /mo Powered by
// Specifications 50 GB NVMe Storage 40 cPanel Accounts Unlimited Website(s) 3 TB Bandwidth". Cloud servers (managed VPS with cPanel):
// "... $29.95 /mo Regular Price: $59.90 /mo Powered by Specifications 50 GB NVMe Storage 1 Core CPU 2 GB RAM Unlimited Website(s) 2 TB
// Bandwidth". The page's term switch defaults to yearly ("Pay every 12 months"), so the discounted rate is taken as the yearly one;
// renewal isn't stated. Data centres in the US, Europe and Asia; the plan pages don't say which.
const BASE = "https://hostarmada.com/";
const CARD = /((?:[A-Z][a-z]+ ){0,2}[A-Z][a-z]+) (\d+)% OFF (?:[A-Z][^$]{0,140}? )?\$([\d.]+) \/mo Regular Price: \$([\d.]+) \/mo (?:Free domain )?Powered by Specifications (.{0,160}?) Features/g;

export default async function collect() {
  const plans = [];
  for (const [path, category] of [["cloud-ssd-shared-hosting/", "shared"], ["cloud-ssd-Reseller-hosting/", "reseller"], ["cloud-ssd-VPS-hosting/", "vps"]]) {
    const url = BASE + path;
    const text = toText(await fetchPage(url));
    const seen = new Set();
    for (const m of text.matchAll(CARD)) {
      const name = m[1].replace(/^(?:Compare )?Plans? /, "");
      if (seen.has(name)) continue;
      seen.add(name);
      const s = m[5];
      const sites = s.match(/(\d+|Unlimited) Website/)?.[1];
      const bw = s.match(/(\d+) TB Bandwidth/)?.[1];
      plans.push({
        name: category === "vps" ? `Cloud Server ${name}` : category === "reseller" ? `Reseller ${name}` : name,
        category, currency: "USD", url,
        price: { ...termPrice({ total: Number(m[3]) * 12, months: 12, list: Number(m[4]) }), renewalMonthly: null, note: `Discounted yearly rate (${m[2]}% off $${m[4]}/mo); renewal not stated.` },
        specs: {
          websites: sites === "Unlimited" ? "unlimited" : num(sites),
          ...(category === "reseller" ? { accounts: firstNum(s.match(/(\d+) cPanel Accounts/)?.[1]) } : {}),
          storageGB: firstNum(s.match(/(\d+) GB NVMe Storage/)?.[1]), storageType: "NVMe",
          ramGB: firstNum(s.match(/(\d+) GB RAM/)?.[1]), vcpu: firstNum(s.match(/(\d+) Cores? CPU/)?.[1]),
          bandwidthGB: bw ? num(bw) * 1000 : "unmetered", emailAccounts: category === "shared" ? "unlimited" : null,
        },
        features: category === "vps" ? ["ssh", "root-access", "cpanel", "managed"] : ["free-ssl", "cpanel", "daily-backups", ...(category === "shared" ? ["free-domain", "email"] : [])],
        locations: [],
      });
    }
  }
  return plans;
}
