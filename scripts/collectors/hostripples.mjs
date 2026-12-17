import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// USD. Shared and reseller cards default to 3 years: "Starter First site, blogs, portfolios $ 1.33 /mo +6 months free
// $47.88 billed today for 3 years 42 months for the price of 36, about $1.14/mo Renews at $47.88 every 3 years 3 years
// $1.33/mo · 1 year $2.83/mo · Monthly $3.33/mo Choose Plan 5 Websites 10 GB NVMe Storage ... 25 Email Accounts 250 GB
// Bandwidth / month 1 GB RAM · 1 core ...". Reseller: "... Choose Plan 10 cPanel Accounts 20 GB NVMe Storage 200 GB
// Bandwidth / month 1 GB RAM · 1 core". The 36-month price is used (the 6 free months are left out); it renews at the
// same amount. VPS (India by default; same price in every region): "NVMe VPS S ... $ 19 /mo $19.00 billed today for
// 1 month Renews at $19.00 every month ... Order Now 2 vCPU cores (KVM) 4 GB RAM 40 GB NVMe storage 500 Mbps · unlimited
// traffic".
const PAGES = [
  { url: "https://hostripples.com/cpanel-nvme-shared-hosting", category: "shared" },
  { url: "https://hostripples.com/cpanel-reseller-hosting", category: "reseller" },
];
const CARD = /(NVMe Reseller \d+|[A-Z]\w+) [A-Z][^$]{0,70}\$ ([\d.]+) \/mo \+6 months free \$([\d.,]+) billed today for 3 years .*? Monthly \$([\d.]+)\/mo Choose Plan (.*?) 1 Gbps Network Port/g;
const VPS_URL = "https://hostripples.com/services/vps/nvme-vps/india";
const VPS = /(NVMe VPS \w+) [A-Z][^$]{0,60}\$ ([\d.]+) \/mo \$[\d.]+ billed today for 1 month Renews at \$([\d.]+) every month .*? Order Now (\d+) vCPU cores \(KVM\) (\d+) GB RAM (\d+) GB NVMe storage/g;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const body = m[5];
      const g = (re) => body.match(re)?.[1];
      const total = num(m[3]);
      plans.push({
        name: m[1].trim(),
        category: page.category,
        currency: "USD",
        url: page.url,
        price: termPrice({ total, months: 36, renewalTotal: total, renewalMonths: 36, list: num(m[4]), note: "3-year price (6 extra months free); the page says it renews at the same amount." }),
        specs: {
          websites: page.category === "reseller" ? "unlimited" : num(g(/(\d+) Websites/)) || null,
          ...(page.category === "reseller" ? { accounts: num(g(/(\d+) cPanel Accounts/)) || null } : {}),
          storageGB: num(g(/(\d+) GB NVMe Storage/)) || null,
          storageType: "NVMe",
          ramGB: num(g(/([\d.]+) GB RAM/)) || null,
          vcpu: num(g(/RAM · ([\d.]+) cores?/)) || null,
          bandwidthGB: num(g(/([\d,]+) GB Bandwidth/)) || null,
          emailAccounts: num(g(/(\d+) Email Accounts/)) || null,
        },
        features: ["free-ssl", "email", "cpanel", "litespeed", "daily-backups"],
        locations: [],
      });
    }
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(VPS)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "USD",
      url: VPS_URL,
      price: termPrice({ total: num(m[2]), months: 1, renewalTotal: num(m[3]), renewalMonths: 1, note: "Monthly price; longer terms are cheaper." }),
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh"],
      locations: ["IN"],
    });
  }
  return plans;
}
