import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Each card repeats its name for the monthly/yearly and BDT/USD switches: "BDIX Essential BDIX Essential BDIX Essential
// BDIX Essential Reliable hosting for beginners 30% OFF ৳ 290 / mo $ 2.41 / mo ... ৳ 2388 / yr $ 19.9 / yr ... Renew at
// TK 3500 /yr ... Website: 2 ... Storage: 10 GB NVMe ... Bandwidth: Unlimited ... CPU: 1 Core ... RAM: 2 GB ...".
// Reseller cards say "Renew ৳ 27600 / Yearly" and "cPanel Accounts: 25 ... Storage: 25 GB NVMe total ...".
const PAGES = [
  { url: "https://itnuthosting.com/web-hosting/", category: "shared", locations: [] },
  { url: "https://itnuthosting.com/bdix-hosting/", category: "bdix", locations: ["BD"] },
  { url: "https://itnuthosting.com/reseller-hosting/", category: "reseller", locations: [] },
];
const START = /\b((?:BDIX )?[A-Z]\w+) \1 \1 \1 [A-Z][^৳]{0,80}?(?:\d+% OFF )?৳/g;
const CARD = /৳ ([\d,]+) \/ yr .*? Renew(?: at)? (?:TK|৳) ([\d,]+) \/ ?(?:yr|Yearly) (.*)/;

const amount = (body, label) => body.match(new RegExp(`${label}: (Unlimited|[\\d.,]+)`, "i"))?.[1];
const count = (v) => (v == null ? null : /unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const starts = [...text.matchAll(START)];
    for (const [i, start] of starts.entries()) {
      const m = text.slice(start.index, starts[i + 1]?.index ?? start.index + 6000).match(CARD);
      if (!m) continue;
      const name = start[1];
      const [, yearly, renewal, body] = m;
      const bw = body.match(/Bandwidth: (Unlimited|[\d.,]+ ?[GT]B)/i)?.[1];
      const features = ["free-ssl", "cpanel"];
      if (/LiteSpeed/i.test(body)) features.push("litespeed");
      if (/Daily Backup/i.test(body)) features.push("daily-backups");
      plans.push({
        name: page.category === "reseller" ? `Reseller ${name}` : name,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(yearly), months: 12, renewalTotal: num(renewal), renewalMonths: 12 }),
        specs: {
          websites: page.category === "reseller" ? null : count(amount(body, "Website")),
          ...(page.category === "reseller" ? { accounts: count(amount(body, "cPanel Accounts")) } : {}),
          storageGB: num(amount(body, "Storage")) || null,
          storageType: /NVMe/i.test(body) ? "NVMe" : "SSD",
          ramGB: page.category === "reseller" ? Number(body.match(/Each child also stays within (\d+) GB/)?.[1]) || null : num(amount(body, "RAM")) || null,
          vcpu: page.category === "reseller" ? Number(body.match(/Each child also stays within (\d+) core/)?.[1]) || null : num(amount(body, "CPU")) || null,
          bandwidthGB: bw == null ? null : /unlimited/i.test(bw) ? "unmetered" : parseFloat(bw.replace(/,/g, "")) * (/TB/i.test(bw) ? 1000 : 1),
          emailAccounts: null,
        },
        features,
        locations: page.locations,
      });
    }
  }
  return plans;
}
