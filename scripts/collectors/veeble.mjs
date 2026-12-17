import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// USD. Each card appears once per billing tab, in order monthly, yearly, then the longest term (3 years for shared,
// 2 years for VPS), each tab twice: "Creator For personal websites & small projects $ 14 .95 Per Month Get Started The
// Plan Includes: Host 3 Websites 25 GB NVMe storage 1 CPU · 1 GB RAM Weekly backups ... 10 Email accounts" and "Lite KVM
// 4GB $ 14 .95 Per Month ... The Plan Includes: 2 CPU Core 4 GB RAM 60 GB NVMe SSD Unmetered Bandwidth Use 5 TB each
// month at up to 1 Gbps speed". The longest term's monthly rate is used, with the monthly-billing price as the list
// price; renewal isn't stated. The reseller plan is configured to order, so it isn't read.
const SHARED_URL = "https://www.veeble.com/cpanel-hosting/";
const VPS_URL = "https://www.veeble.com/vps-hosting/";
const SHARED = /([A-Z][a-z]+) For [^$]{0,60}\$ (\d+) \.(\d+) Per Month Get Started The Plan Includes: Host (\d+|Unlimited) Websites? (\d+) GB NVMe storage (\d+) CPU · (\d+) GB RAM (.{0,160}?)(\d+|Unlimited) Email accounts/g;
const VPS = /(\w+ KVM \d+GB) \$ (\d+) \.(\d+) Per Month .{0,60}?The Plan Includes: (\d+) CPU Core (\d+) GB RAM (\d+) GB NVMe SSD Unmetered Bandwidth Use (\d+) TB/g;

// First (monthly) and last (longest term) match for each plan name.
function byName(matches) {
  const out = new Map();
  for (const m of matches) {
    const price = num(`${m[2]}.${m[3]}`);
    const seen = out.get(m[1]);
    out.set(m[1], { first: seen?.first ?? price, last: price, m: seen?.m ?? m });
  }
  return [...out.values()];
}

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const { first, last, m } of byName(shared.matchAll(SHARED))) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "USD",
      url: SHARED_URL,
      price: { ...termPrice({ total: Math.round(last * 36 * 100) / 100, months: 36, list: first }), renewalMonthly: null, note: "Monthly rate on a 3-year term; the page doesn't say what it renews at." },
      specs: { websites: m[4] === "Unlimited" ? "unlimited" : num(m[4]), storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[7]), vcpu: num(m[6]), bandwidthGB: null, emailAccounts: m[9] === "Unlimited" ? "unlimited" : num(m[9]) },
      features: ["free-ssl", "email", "cpanel", "litespeed", /Daily/i.test(m[8]) ? "daily-backups" : "weekly-backups"],
      locations: [],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const { first, last, m } of byName(vps.matchAll(VPS))) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "USD",
      url: VPS_URL,
      price: { ...termPrice({ total: Math.round(last * 24 * 100) / 100, months: 24, list: first }), renewalMonthly: null, note: `Monthly rate on a 2-year term ($${first}/mo billed monthly); ${m[7]} TB a month at full speed, then 10 Mbps.` },
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh"],
      locations: [],
    });
  }
  return plans;
}
