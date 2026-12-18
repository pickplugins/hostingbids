import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Pakistani host. "Beginner ... $9.99 Save 90% $0.99 per month View Pricing Options Renews at $2.49/month Basic Features 1
// Website 50GB NVMe SSD Weekly Cloud Backups 5 Email Accounts"; later cards say "$7.49/month when you renew". The term the intro price
// needs is behind "View Pricing Options", so it isn't known. Location isn't stated.
const URL_ = "https://inspedium.com/web-hosting/";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/(Beginner|Starter|Elite|Professional|Business|Premium|Ultimate|Enterprise) [A-Z][^$]{0,60}\$([\d.]+) Save \d+% \$([\d.]+) per month View Pricing Options (?:Renews at \$([\d.]+)\/month|\$([\d.]+)\/month when you renew) Basic Features (?:Enhanced Performance )?(\d+) Websites? (\d+)GB NVMe SSD (\w+) Cloud Backups (\d+|Unlimited) Email Accounts/g)].map((m) => ({
    name: m[1], category: "shared", currency: "USD", url: URL_,
    price: { ...termPrice({ total: Number(m[3]), months: 1, renewalTotal: Number(m[4] ?? m[5]), renewalMonths: 1, list: Number(m[2]) }), note: "Intro monthly rate; the billing term it needs isn't stated in the page." },
    specs: { websites: num(m[6]), storageGB: num(m[7]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: m[9] === "Unlimited" ? "unlimited" : num(m[9]) },
    features: ["free-ssl", "free-domain", "email", "cpanel", "litespeed", "free-migration", m[8] === "Daily" ? "daily-backups" : "weekly-backups"], locations: [],
  }));
}
