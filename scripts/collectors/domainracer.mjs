import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// USD. Shared: "BASIC Plan $ 0.99 /mo $ 1.98 50% OFF ... Host a single website 1024MB SSD Storage 10 Email Accounts 5GB
// Bandwidth 3 years at $ 0.99/month (30% off ) ... 1 year at $ 1.19/month BUILD NOW". Reseller: "Seed Plan $ 11.69 /mo
// $ 17.98 35% OFF ... Host 20 cPanel A/C ... 03 Year - $ 11.69/month ... 01 Month - $ 14.99/month Order Now" (two
// groups, WHMCS-included and plain). The 3-year rate is used; renewal isn't stated. VPS (only the USA tab is in the
// HTML): "USA-EX2 Up to 35% Lifetime $8.99 /mo $ 13.8 /mo ... Renew at same discount price Processor 2 x 4.5GHz ...
// Memory / RAM 2 GB RAM Storage Space 70 GB NVME".
const SHARED_URL = "https://www.domainracer.com/web-hosting/linux/";
const RESELLER_URL = "https://www.domainracer.com/reseller-hosting/";
const VPS_URL = "https://www.domainracer.com/vps-hosting/";
const SHARED = /([A-Z]+) Plan \$ ([\d.]+) \/mo \$ ([\d.]+) \d+% OFF (.*?) 3 years at \$ ([\d.]+)\/month .*? BUILD NOW/g;
const RESELLER = /(\w+) Plan \$ ([\d.]+) \/mo (?:\$ ([\d.]+) \d+% OFF|Included [^A-Z]*OFF) (.*?) 03 Year - \$ ([\d.]+)\/month .*? Order Now/g;
const VPS = /(USA-EX\d+) Up to \d+% Lifetime \$([\d.]+) \/mo \$ ([\d.]+) \/mo .*? Processor (\d+) x [\d.]+GHz .*? (\d+) GB RAM Storage Space (\d+) GB NVME/g;
const count = (v) => (v == null ? null : /unlimited/i.test(v) ? "unlimited" : num(v));
const NOTE = "Monthly rate on a 3-year term; the page doesn't say what it renews at.";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(SHARED)) {
    const body = m[4];
    const sites = /Host a single website/i.test(body) ? 1 : /Host a Three/i.test(body) ? 3 : /Host a Unlimited/i.test(body) ? "unlimited" : null;
    const disk = body.match(/(\d+)MB SSD Storage/);
    plans.push({
      name: m[1][0] + m[1].slice(1).toLowerCase(),
      category: "shared",
      currency: "USD",
      url: SHARED_URL,
      price: { ...termPrice({ total: Math.round(num(m[5]) * 36 * 100) / 100, months: 36, list: num(m[3]) }), renewalMonthly: null, note: NOTE },
      specs: {
        websites: sites,
        storageGB: disk ? num(disk[1]) / 1024 : null,
        storageType: "SSD",
        ramGB: null,
        vcpu: null,
        bandwidthGB: /Unlimited Bandwidth/.test(body) ? "unmetered" : count(body.match(/(\d+)GB Bandwidth/)?.[1]),
        emailAccounts: count(body.match(/(\d+|Unlimited) Email/)?.[1]),
      },
      features: ["email", "cpanel"],
      locations: [],
    });
  }
  const seen = new Set();
  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(RESELLER)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    const body = m[4];
    const disk = body.match(/(\d+) ?GB NVME/i);
    plans.push({
      name: `Reseller ${m[1] === "Up" ? "StartUp" : m[1]}`,
      category: "reseller",
      currency: "USD",
      url: RESELLER_URL,
      price: { ...termPrice({ total: Math.round(num(m[5]) * 36 * 100) / 100, months: 36, list: m[3] ? num(m[3]) : null }), renewalMonthly: null, note: NOTE + (/WHMCS/.test(body) ? " Includes a WHMCS licence." : "") },
      specs: { websites: "unlimited", accounts: num(body.match(/(\d+) cPanel/)?.[1]) || null, storageGB: disk ? num(disk[1]) : null, storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: /Unlimited Bandwidth/.test(body) ? "unmetered" : null, emailAccounts: null },
      features: ["free-ssl", "cpanel", "litespeed"],
      locations: [],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(VPS)) {
    plans.push({
      name: `VPS ${m[1]}`,
      category: "vps",
      currency: "USD",
      url: VPS_URL,
      price: termPrice({ total: num(m[2]), months: 1, list: num(m[3]), note: "Monthly price; the page says it renews at the same discounted price." }),
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh"],
      locations: ["US"],
    });
  }
  return plans;
}
