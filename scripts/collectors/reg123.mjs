import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// GBP, ex VAT. 123 Reg (UK). Every card states the term, the amount due today and the renewal: shared "Economy Smart hosting for small
// business and simple sites. Save 71% £6.99 £1.99 /mo With a 3-yr term. You pay £71.64 today. Renews at £251.64. Prices exclude VAT.
// ... 1 Professional Email Address with 1GB storage cPanel Host 1 Website 25GB NVMe Storage ... 1 CPU to power site performance 512MB
// RAM (shared)"; WordPress "Save 40% £9.99 £5.99 /mo With a 1-yr term. You pay £71.88 today. Renews at £119.88. ... 2 Free Email
// Addresses included 20 GB NVMe Storage"; VPS (standard and high-RAM tables) "Linux 1 vCPU From just £3.49 /mo With a 1-yr term. You
// pay £47.88 today. Renews at £47.88. ... 2GB RAM ... 40GB NVMe SSD Storage". The amount due today is used: on the VPS cards it is more
// than 12 times the per-month figure shown.
const BASE = "https://www.123-reg.co.uk/";
const money = (s) => num(s.replace(/,/g, ""));
const TERM = String.raw`With a (\d+)-yr term\. You pay £([\d,.]+) today\. Renews at £([\d,.]+)\.`;
const priced = (years, today, renews) => ({
  ...termPrice({ total: money(today), months: years * 12, renewalTotal: money(renews) }),
  note: `Paid ${years === 1 ? "yearly" : `for ${years} years up front`}, renews at £${renews} per ${years === 1 ? "year" : `${years} years`}; ex VAT.`,
});

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const web = await page("web-hosting/");
  for (const m of web.matchAll(new RegExp(String.raw`(Economy|Deluxe|Ultimate|Maximum) [^£]{0,90}Save \d+% £[\d.]+ £[\d.]+ \/mo ${TERM} .{0,250}?(\d+) Professional Email Address.{0,60}?cPanel Host (?:up to )?(\d+) Websites? (\d+)GB NVMe Storage .{0,150}?(\d+) CPU .{0,60}?([\d.]+)(GB|MB) RAM`, "g"))) {
    plans.push({
      name: m[1], category: "shared", currency: "GBP", url: BASE + "web-hosting/",
      price: priced(Number(m[2]), m[3], m[4]),
      specs: { websites: num(m[6]), storageGB: num(m[7]), storageType: "NVMe", ramGB: m[10] === "MB" ? num(m[9]) / 1024 : num(m[9]), vcpu: num(m[8]), bandwidthGB: null, emailAccounts: num(m[5]) },
      features: ["free-ssl", "email", "cpanel", "free-domain"], locations: ["GB"],
    });
  }

  const wp = await page("web-hosting/wordpress/");
  for (const m of wp.matchAll(new RegExp(String.raw`(?:Hosting for WordPress|WordPress) (\w+) [^£]{0,200}?Save \d+% £[\d.]+ £[\d.]+ \/mo ${TERM} .{0,200}?(\d+) Free Email Address(?:es)? included (\d+) GB NVMe Storage`, "g"))) {
    plans.push({
      name: `WordPress ${m[1]}`, category: "wordpress", currency: "GBP", url: BASE + "web-hosting/wordpress/",
      price: priced(Number(m[2]), m[3], m[4]),
      specs: { websites: 1, storageGB: num(m[6]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: num(m[5]) },
      features: ["free-ssl", "email", "free-domain"], locations: ["GB"],
    });
  }

  const vps = await page("vps-hosting/");
  const seen = new Set();
  for (const m of vps.matchAll(new RegExp(String.raw`Linux (\d+) vCPU From just £[\d.]+ \/mo ${TERM} .{0,120}?(\d+)GB RAM .{0,120}?(\d+)GB NVMe SSD Storage`, "g"))) {
    const name = `Linux VPS ${m[1]} vCPU ${m[5]} GB`;
    if (seen.has(name)) continue;
    seen.add(name);
    plans.push({
      name, category: "vps", currency: "GBP", url: BASE + "vps-hosting/",
      price: priced(Number(m[2]), m[3], m[4]),
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[1]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  }
  return plans;
}
