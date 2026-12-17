import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Priced in USD. Shared and reseller cards are per data centre, showing the yearly term: "FR1 France server PHP &
// WordPress sites Save $15.88 $0.67 /mo Today you pay $23.88 $8.00 for 12 months . Renews at $0.67/mo , the same price.
// ... Order Now FR1 Unlimited NVMe Space ... 1 Website ... 1 CPU Core & 1.5 GB RAM ... 5 Email, MySQL & FTP ...".
// Reseller details: "25 cPanel Accounts". VPS (unmanaged, monthly): "GH NVMe 2 1 vCPU 2 GB RAM 50 GB NVMe 1 TB Bandwidth
// 1 Dedicated IPv4 $8.46 /mo Billed monthly".
const PAGES = [
  { url: "https://www.genhost.in/hosting/shared-hosting", category: "shared" },
  { url: "https://www.genhost.in/hosting/reseller-hosting", category: "reseller" },
];
const VPS_URL = "https://www.genhost.in/servers/linux-vps";
const PLACES = { France: "FR", USA: "US", India: "IN" };
const CARD = /([A-Z]+\d+) (France|USA|India) server .{0,60}?Today you pay \$([\d.]+) \$([\d.]+) for 12 months \. Renews at \$([\d.]+)\/mo/g;
const count = (v) => (v == null ? null : /unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const at = text.indexOf(`Order Now ${m[1]} `, m.index);
      const body = at > 0 ? text.slice(at, at + 1500) : "";
      const ram = body.match(/(\d+) CPU Cores? & ([\d.]+) GB RAM/);
      plans.push({
        name: `${m[1]} (${m[2]})`,
        category: page.category,
        currency: "USD",
        url: page.url,
        price: termPrice({ total: num(m[4]), months: 12, renewalTotal: num(m[5]) * 12, renewalMonths: 12, list: Math.round((num(m[3]) / 12) * 100) / 100, note: "Yearly price; the page says it renews at the same price." }),
        specs: {
          websites: count(body.match(/(\d+|Unlimited) Websites?/)?.[1]),
          ...(page.category === "reseller" ? { accounts: count(body.match(/(\d+|Unlimited) cPanel Accounts/)?.[1]) } : {}),
          storageGB: null, // unlimited NVMe (fair use)
          storageType: "NVMe",
          ramGB: ram ? num(ram[2]) : null,
          vcpu: ram ? num(ram[1]) : null,
          bandwidthGB: /Unlimited Bandwidth/.test(body) ? "unmetered" : null,
          emailAccounts: count(body.match(/(\d+|Unlimited) Email/)?.[1]),
        },
        features: ["free-ssl", "email", "cpanel", "litespeed", "daily-backups"],
        locations: [PLACES[m[2]]],
      });
    }
  }
  const vps = toText(await fetchPage(VPS_URL));
  const seen = new Set();
  for (const m of vps.matchAll(/(GH NVMe \d+) (\d+) vCPU (\d+) GB RAM (\d+) GB NVMe (\d+) TB Bandwidth .{0,30}?\$([\d.]+) \/mo Billed monthly/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: m[1],
      category: "vps",
      currency: "USD",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[6]), months: 1 }), note: "Monthly price, unmanaged; longer terms are cheaper." },
      specs: { websites: null, storageGB: num(m[4]), storageType: "NVMe", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: num(m[5]) * 1000, emailAccounts: null },
      features: ["ssh"],
      locations: [],
    });
  }
  return plans;
}
