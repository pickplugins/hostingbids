import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// PKR. The pricing page has every hosting card, yearly, with a first-year discount and its renewal: "Personal Hosting For
// students ... Black Friday · 36 % off Rs 6,990 Rs 4,490 / yr First year Rs 4,490 · Renews at Rs 6,990 for the same term. ...
// Order Now Free migration 1 Website 5 GB SSD Storage Unmetered bandwidth ... 5 Email Accounts". VPS cards add "vCPU: 4 RAM: 8 GB
// Storage: 100 GB SSD"; Cloud VPS is in Germany (Nuremberg), Premium VPS in Virginia, US. Dedicated servers are quoted only.
const URL = "https://pkhosting.com/pricing/";
const CARD = /((?:Personal|Business|Professional) Hosting|WP (?:Starter|Business|Pro)|Reseller R\d|(?:Cloud|Premium) VPS \w+) .{0,160}?Rs ([\d,]+) (?:Rs ([\d,]+) )?\/ yr First year Rs [\d,]+ · Renews at Rs ([\d,]+) for the same term\. (?=(.{0,420}))/g;

function category(name) {
  if (/VPS/.test(name)) return "vps";
  if (/^WP/.test(name)) return "wordpress";
  if (/Reseller/.test(name)) return "reseller";
  return "shared";
}

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  const seen = new Set();
  for (const m of text.matchAll(CARD)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    const cat = category(m[1]);
    const first = num(m[3] ?? m[2]);
    const renew = num(m[4]);
    const body = m[5];
    const disk = body.match(/(\d+) GB (SSD|NVMe)/);
    const storage = num(disk?.[1]);
    const type = disk?.[2] ?? "SSD";
    const price = { ...termPrice({ total: first, months: 12, renewalTotal: renew }), note: m[3] ? "Yearly price with its first-year discount." : "Yearly price." };
    if (cat === "vps") {
      plans.push({
        name: m[1],
        category: "vps",
        currency: "PKR",
        url: URL,
        price,
        specs: { websites: null, storageGB: storage, storageType: type, ramGB: num(body.match(/RAM: (\d+) GB/)?.[1]), vcpu: num(body.match(/vCPU: (\d+)/)?.[1]), bandwidthGB: "unmetered", emailAccounts: null },
        features: ["ssh", "root-access"],
        locations: /^Cloud/.test(m[1]) ? ["DE"] : ["US"],
      });
      continue;
    }
    const sites = body.match(/(\d+) (?:WordPress )?Websites?/)?.[1];
    const mail = body.match(/(\d+|Unlimited) Email Accounts/)?.[1];
    const features = ["free-ssl", "email"];
    if (/Daily backups/.test(body)) features.push("daily-backups");
    if (/Free \.com/.test(body)) features.push("free-domain");
    plans.push({
      name: m[1],
      category: cat,
      currency: "PKR",
      url: URL,
      price,
      specs: {
        websites: cat === "reseller" ? null : num(sites),
        ...(cat === "reseller" ? { accounts: null } : {}),
        storageGB: storage,
        storageType: type,
        ramGB: null,
        vcpu: null,
        bandwidthGB: /Unmetered bandwidth/.test(body) ? "unmetered" : null,
        emailAccounts: mail == null ? null : /unlimited/i.test(mail) ? "unlimited" : num(mail),
      },
      features,
      locations: [],
    });
  }
  return plans;
}
