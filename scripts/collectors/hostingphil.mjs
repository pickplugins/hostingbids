import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// PHP, yearly. One comparison table: "Hosting Plans WP-1 WP-2 WP-4 WP-8 ... Yearly Fee Php1500 Php2,500 Php3,500 Php5,500 General
// Disk Space 0.5 GB 2 GB 4 GB 8 GB Monthly Data Transfer 10 GB unmetered unmetered unmetered ... Email Accounts 5 Unlimited ...".
// The page looks old (it lists PHP 4 & 5 and Fantastico) but the prices are current on the site. Its VPS page has no prices.
const URL_ = "https://hostingphil.com/web.php";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const names = text.match(/Hosting Plans ((?:WP-\d+ ?){4})/)?.[1].trim().split(" ") ?? [];
  const fees = [...(text.match(/Yearly Fee ((?:Php[\d,]+ ?){4})/)?.[1] ?? "").matchAll(/Php([\d,]+)/g)].map((f) => num(f[1]));
  const disks = [...(text.match(/Disk Space ((?:[\d.]+ GB ?){4})/)?.[1] ?? "").matchAll(/([\d.]+) GB/g)].map((d) => Number(d[1]));
  const transfer = (text.match(/Monthly Data Transfer ((?:(?:\d+ GB|unmetered) ?){4})/)?.[1] ?? "").match(/\d+ GB|unmetered/g) ?? [];
  const email = (text.match(/Email Features Email Accounts ((?:(?:\d+|Unlimited) ?){4})/)?.[1] ?? "").trim().split(" ");
  return names.map((name, i) => ({
    name, category: "shared", currency: "PHP", url: URL_,
    price: { ...termPrice({ total: fees[i], months: 12 }), note: "Yearly price, no setup fee." },
    specs: { websites: 1, storageGB: disks[i] ?? null, storageType: null, ramGB: null, vcpu: null, bandwidthGB: transfer[i] === "unmetered" ? "unmetered" : num(transfer[i]), emailAccounts: email[i] === "Unlimited" ? "unlimited" : num(email[i]) },
    features: ["email", "cpanel"], locations: [],
  })).filter((p) => p.price.introMonthly > 0);
}
