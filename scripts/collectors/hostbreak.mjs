import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// PKR, Lahore. Shared cards show the yearly price against the monthly list price (the button orders the annual cycle): "Entry
// Plan Perfect for ... Rs.400 Save 25% Rs.300 /month Add to Cart ... Host 1 Website ... 1GB NVMe disk ... 30GB Transfer ... 5 POP
// Emails". WordPress cards repeat for 12, 24 and 36 months; the 12-month one is used: "WP Personal ... Rs.800 Save 43.75% Rs.450
// /month PKR 5,400.00 billed every 12 months ... Host 1 Website ... 10GB NVMe Disk ... 100GB Transfer ... 1 CPU Core and 1GB RAM".
// Reseller, monthly, before per-account cPanel fees: "Smarty Reseller ... Rs.1500 /month Add to Cart ... 20 cPanels ... 10GB NVMe
// Disk ... 150GB Transfer". VPS, monthly: "CX11 Shared CPU PKR 6,500 /month Build Your Server ✓ CPU 01 ✓ 2GB RAM ✓ 20GB SSD ✓
// 20TB Traffic"; the page doesn't say where the servers are. No renewal prices are given.
const SHARED_URL = "https://hostbreak.com/linux-shared-hosting/";
const WP_URL = "https://hostbreak.com/wordpress-hosting-in-pakistan/";
const RESELLER_URL = "https://hostbreak.com/reseller-hosting/linux-reseller-hosting";
const VPS_URL = "https://hostbreak.com/vps-hosting-in-pakistan/";
const many = (v) => (v == null ? null : /unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];
  const seen = new Set();
  const once = (key) => !seen.has(key) && seen.add(key);

  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(\w+ Plan) [A-Z][^.]*\. Rs\.([\d,]+) Save [\d.]+% Rs\.([\d,]+) \/month Add to Cart (.*?)(?= \w+ Plan [A-Z]|$)/g)) {
    if (!once(`s|${m[1]}`)) continue;
    const body = m[4];
    plans.push({
      name: m[1],
      category: "shared",
      currency: "PKR",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[3]) * 12, months: 12 }), renewalMonthly: null, listMonthly: num(m[2]), note: `Yearly price (Rs. ${m[3]}/month); the monthly list price is Rs. ${m[2]}. The page doesn't say what it renews at.` },
      specs: {
        websites: many(body.match(/Host (\d+|Unlimited) Websites?/)?.[1]),
        storageGB: num(body.match(/(\d+)GB NVMe disk/i)?.[1]),
        storageType: "NVMe",
        ramGB: null,
        vcpu: null,
        bandwidthGB: num(body.match(/(\d+)GB Transfer/)?.[1]),
        emailAccounts: many(body.match(/(\d+|Unlimited) POP Emails/)?.[1]),
      },
      features: ["free-ssl", "email", "cpanel"],
      locations: [],
    });
  }

  const wp = toText(await fetchPage(WP_URL));
  for (const m of wp.matchAll(/(WP \w+) [A-Z][^.]*\. Rs\.([\d,]+) Save [\d.]+% Rs\.([\d,]+) \/month PKR ([\d,.]+) billed every 12 months (.*?)(?= WP \w+ [A-Z]|$)/g)) {
    if (!once(`w|${m[1]}`)) continue;
    const body = m[5];
    const res = body.match(/(\d+) CPU Cores? and (\d+)GB RAM/);
    plans.push({
      name: m[1],
      category: "wordpress",
      currency: "PKR",
      url: WP_URL,
      price: { ...termPrice({ total: num(m[4]), months: 12 }), renewalMonthly: null, listMonthly: num(m[2]), note: `Yearly price; the monthly list price is Rs. ${m[2]}. The page doesn't say what it renews at.` },
      specs: {
        websites: many(body.match(/Host (\d+|Unlimited) Websites?/)?.[1]),
        storageGB: num(body.match(/(\d+)GB NVMe Disk/)?.[1]),
        storageType: "NVMe",
        ramGB: num(res?.[2]),
        vcpu: num(res?.[1]),
        bandwidthGB: num(body.match(/(\d+)GB Transfer/)?.[1]),
        emailAccounts: null,
      },
      features: ["free-ssl", "litespeed", "cdn"],
      locations: [],
    });
  }

  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(\w+ Reseller) [A-Z][^.]*\. Rs\.([\d,]+) \/month Add to Cart (.*?)(?= \w+ Reseller [A-Z]|$)/g)) {
    if (!once(`r|${m[1]}`)) continue;
    const body = m[3];
    plans.push({
      name: m[1],
      category: "reseller",
      currency: "PKR",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly price for the server resources; cPanel licence fees are charged per account on top. The page doesn't say what it renews at." },
      specs: {
        websites: null,
        accounts: num(body.match(/(\d+) cPanels/)?.[1]),
        storageGB: num(body.match(/(\d+)GB NVMe Disk/)?.[1]),
        storageType: "NVMe",
        ramGB: null,
        vcpu: null,
        bandwidthGB: num(body.match(/(\d+)GB Transfer/)?.[1]),
        emailAccounts: null,
      },
      features: ["free-ssl", "email", "cpanel"],
      locations: [],
    });
  }

  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(C[CP]?X\d+) ((?:Dedicated|Shared) CPU|Performance)(?: Shared CPU)? PKR ([\d,]+) \/month Build Your Server ✓ CPU (\d+) ✓ (\d+)GB RAM ✓ (\d+)GB SSD ✓ (\d+)TB Traffic/g)) {
    if (!once(`v|${m[1]}`)) continue;
    plans.push({
      name: `${m[1]} ${m[2]}`,
      category: "vps",
      currency: "PKR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[3]), months: 1 }), renewalMonthly: null, note: "Monthly price; the page doesn't say where the servers are or what they renew at." },
      specs: { websites: null, storageGB: num(m[6]), storageType: "SSD", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: num(m[7]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: [],
    });
  }
  return plans;
}
