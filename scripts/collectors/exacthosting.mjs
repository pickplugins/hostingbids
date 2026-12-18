import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD (the order cart shows "$10.00 USD" by default), monthly. Exact Hosting, Toronto. Shared cards read "Medium $ 20 monthly 15GB
// Storage 50GB Bandwidth 15 Email Accounts Increased Performance 10 MySQL Databases 3 Websites"; managed WordPress "WP Managed Medium
// $ 50 monthly 60GB Storage 60GB Premium Bandwidth ... 15 Email Accounts".
const BASE = "https://exacthosting.com/";
const NOTE = "Monthly price.";

export default async function collect() {
  const plans = [];
  const web = toText(await fetchPage(BASE + "web-hosting/"));
  for (const m of web.matchAll(/\b((?:XX?-)?(?:Small|Medium|Large)|Starter|Basic) \$ ([\d.]+) monthly (\d+)GB Storage (\d+)GB Bandwidth (\d+) Email Accounts .*? \d+ MySQL Databases (\d+) Websites?/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "USD", url: BASE + "web-hosting/",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: NOTE },
      specs: { websites: num(m[6]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: num(m[5]) },
      features: ["free-ssl", "email", "cpanel", "free-migration"], locations: ["CA"],
    });
  }
  const wp = toText(await fetchPage(BASE + "managed-wordpress-hosting/"));
  for (const m of wp.matchAll(/WP Managed ((?:X-)?(?:Small|Medium|Large)) \$ ([\d.]+) monthly (\d+)GB Storage (\d+)GB Premium Bandwidth .*? (\d+) Email Accounts/g)) {
    plans.push({
      name: `WP Managed ${m[1]}`, category: "wordpress", currency: "USD", url: BASE + "managed-wordpress-hosting/",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: NOTE },
      specs: { websites: 1, storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: num(m[5]) },
      features: ["free-ssl", "email", "managed", "staging", "daily-backups"], locations: ["CA"],
    });
  }
  return plans;
}
