import { fetchPage, toText, termPrice, toGB, resellerSpecs } from "../lib/html.mjs";

// https://www.krystal.io/web-hosting (UK, prices in GBP) shows monthly billing first:
// "Amethyst £7 / month ... Buy Amethyst 1 CPU More info 2GB RAM More info 1 site hosted More info
// 10GB NVMe storage More info Unlimited mailboxes ...". Monthly plans renew at the same price.
const URL = "https://www.krystal.io/web-hosting";
const CARD = /\b([A-Z][a-z]+) £(\d+(?:\.\d+)?) \/ month [^£]*?Buy \1 (.*?)(?=\b[A-Z][a-z]+ £\d+(?:\.\d+)? \/ month|$)/g;

// Reseller: "Unity £20 / month Up to 25 cPanel accounts Buy Unity 1 CPU More info 2GB RAM More info
// 25 cPanel accounts More info 25GB NVMe storage More info Unlimited bandwidth ..." (monthly, GBP)
const RESELLER_URL = "https://www.krystal.io/hosting/reseller";
const RESELLER = /\b([A-Z][a-z]+) £(\d+(?:\.\d+)?) \/ month Up to [^£]*?Buy \1 (.*?)(?=\b[A-Z][a-z]+ £\d+(?:\.\d+)? \/ month|All reseller plans|$)/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  const seen = new Set();
  return [...text.matchAll(RESELLER)].filter((m) => !seen.has(m[1]) && seen.add(m[1])).map((m) => {
    const body = m[3].replace(/ More info/g, "").replace(/(\d+)GB (NVMe storage|RAM)/g, "$1 GB $2").replace(/(\d+) CPU\b/, "$1 CPU Core");
    const { specs, features } = resellerSpecs(body);
    return { name: `Reseller ${m[1]}`, category: "reseller", currency: "GBP", url: RESELLER_URL, price: termPrice({ total: Number(m[2]), months: 1, note: "Monthly price; extra accounts cost £5/month per 10." }), specs, features, locations: ["GB"] };
  });
}

async function collectHosting() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  const seen = new Set();
  for (const m of text.matchAll(CARD)) {
    const [, name, price, raw] = m;
    if (seen.has(name)) continue;
    seen.add(name);
    const body = raw.replace(/ More info/g, "").slice(0, 900);
    const storage = body.match(/(Unlimited|\d+)\s?(GB|TB) NVMe storage|Unlimited NVMe storage/);
    const sites = body.match(/(\d+|Unlimited) sites? hosted/)?.[1];
    const features = ["free-ssl", "email"];
    if (/Daily backups|\d+-hourly backups/.test(body)) features.push("daily-backups");
    if (/Free domain/.test(body)) features.push("free-domain");
    plans.push({
      name,
      category: "shared",
      currency: "GBP",
      url: URL,
      price: termPrice({ total: Number(price), months: 1, note: "Monthly price as the page shows it; yearly billing saves 16%, two-yearly 25%." }),
      specs: {
        websites: sites ? (/Unlimited/.test(sites) ? "unlimited" : Number(sites)) : null,
        storageGB: storage && storage[2] ? toGB(storage[1], storage[2]) : null,
        storageType: "NVMe",
        ramGB: Number(body.match(/(\d+)GB RAM/)?.[1]) || null,
        vcpu: Number(body.match(/(\d+) CPU/)?.[1]) || null,
        bandwidthGB: /Unlimited bandwidth/.test(body) ? "unlimited" : null,
        emailAccounts: /Unlimited mailboxes/.test(body) ? "unlimited" : null,
      },
      features,
      locations: ["GB"],
    });
  }
  return plans;
}

export default async function collect() {
  return (await Promise.all([collectHosting(), collectReseller()])).flat();
}
