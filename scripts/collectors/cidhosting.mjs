import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// PHP, monthly, VAT inclusive; Philippine company since 2003. Shared: "WebLite ... ₱280 /month VAT inclusive 500 MB Disk Space 7.5
// GB Bandwidth Unlimited Email Accounts". Reseller: "Reseller 002 ... ₱3,864 /month VAT inclusive 10 GB Disk Space 200 GB
// Bandwidth WHM + cPanel". Managed VPS: "VPS Plan II ... ₱15,120 /month VAT inclusive 150 GB Disk Space 3 GB RAM 1.5 TB Bandwidth".
// Dedicated servers are example prices pending a quote, so they're not collected. Server location isn't stated.
const BASE = "https://cidhosting.net/";
const toGB = (v, u) => (u === "MB" ? Number(v) / 1000 : u === "TB" ? Number(v) * 1000 : Number(v));

export default async function collect() {
  const plans = [];
  for (const [path, category] of [["", "shared"], ["reseller", "reseller"], ["vpsserver", "vps"]]) {
    const text = toText(await fetchPage(BASE + path));
    for (const m of text.matchAll(/((?:Web ?[A-Z][a-z]+(?: Plus)?)|Reseller \d+|VPS Plan [IVX]+) [A-Z][^₱]{0,100}? ₱([\d,]+) \/month VAT inclusive ([\d.]+) (MB|GB|TB) Disk Space (?:([\d.]+) GB RAM )?([\d.]+) (GB|TB) Bandwidth/g)) {
      plans.push({
        name: m[1], category, currency: "PHP", url: BASE + path,
        price: { ...termPrice({ total: num(m[2]), months: 1 }), note: "Monthly price, VAT inclusive, no setup fee." },
        specs: { websites: category === "shared" ? null : null, ...(category === "reseller" ? { accounts: null } : {}), storageGB: toGB(m[3], m[4]), storageType: null, ramGB: m[5] ? Number(m[5]) : null, vcpu: null, bandwidthGB: toGB(m[6], m[7]), emailAccounts: category === "shared" ? "unlimited" : null },
        features: ["free-ssl", "cpanel", "free-migration", ...(category === "vps" ? ["managed"] : [])], locations: [],
      });
    }
  }
  return plans;
}
