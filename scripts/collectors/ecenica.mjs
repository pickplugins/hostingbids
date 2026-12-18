import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// GBP. Ecenica (UK). Cards give ex-VAT and inc-VAT prices; the ex-VAT ones are used, like the other UK hosts. Shared, yearly: "StartUp
// For your first website £ 6 .00 /mo ex VAT £ 5 .00 /mo £60 billed yearly, ex VAT ... 1 website 5GB NVMe storage Unmetered bandwidth
// Free app installer 1 x 1GB mailbox". Managed VPS, monthly: "VPS 2GB For lighter workloads £ 96 .00 /mo ex VAT ... Managed VPS Support
// included 2GB RAM 1 CPU core 25GB NVMe storage UK hosted". The page text carries CSS class names ("[&>li]:m-0"), removed first. The
// WordPress page repeats the shared plans.
const BASE = "https://www.ecenica.com/";
const clean = (html) => toText(html).replace(/\S*\[[^\s]*\]\S*/g, "").replace(/\s+/g, " ");

export default async function collect() {
  const plans = [];
  const web = clean(await fetchPage(BASE + "web-hosting/"));
  for (const m of web.matchAll(/(StartUp|Business|Ecommerce) For [a-z ]+ £ [\d]+ \.\d+ \/mo ex VAT £ [\d]+ \.\d+ \/mo £([\d,.]+) billed yearly, ex VAT .{0,160}?(\d+) websites? (\d+)GB NVMe storage (Unmetered|\d+GB) bandwidth .{0,40}?(\d+|Unlimited) x \d+GB mailbox/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "GBP", url: BASE + "web-hosting/",
      price: { ...termPrice({ total: num(m[2]), months: 12 }), note: "Billed yearly, ex VAT." },
      specs: { websites: num(m[3]), storageGB: num(m[4]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: m[5] === "Unmetered" ? "unmetered" : num(m[5]), emailAccounts: m[6] === "Unlimited" ? "unlimited" : num(m[6]) },
      features: ["free-ssl", "email", "cpanel", "daily-backups", "litespeed"], locations: ["GB"],
    });
  }
  const vps = clean(await fetchPage(BASE + "vps-hosting/"));
  for (const m of vps.matchAll(/(VPS \d+GB) For [a-z -]+ £ (\d+) \.(\d+) \/mo ex VAT .{0,120}?Managed VPS Support included (\d+)GB RAM (\d+) CPU cores? (\d+)GB NVMe storage/g)) {
    plans.push({
      name: `Managed ${m[1]}`, category: "vps", currency: "GBP", url: BASE + "vps-hosting/",
      price: { ...termPrice({ total: Number(`${m[2]}.${m[3]}`), months: 1 }), note: "Monthly price, ex VAT; fully managed." },
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[5]), bandwidthGB: null, emailAccounts: null },
      features: ["managed", "ssh"], locations: ["GB"],
    });
  }
  return plans;
}
