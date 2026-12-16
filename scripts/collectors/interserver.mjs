import { fetchPage, toText, termPrice, readSpecs, toGB } from "../lib/html.mjs";

// https://www.interserver.net/webhosting/ sells one plan: "Standard Web Hosting $ 2.50 first
// month Monthly plan renews at $7 per month. ... Longer terms are also available: 6 months $15,
// 12 months $30, and 24 months $60." The 12-month price is recorded; the page gives no renewal
// price for longer terms, so it renews at the monthly plan's $7.
const URL = "https://www.interserver.net/webhosting/";

// Reseller: a DirectAdmin page ("RS One RS One $ 19.95 /mo Disk space 80GB Monthly bandwidth 500GB
// Accounts Unlimited client accounts and domains ... Order Now") and a cPanel page with the same tiers
// limited by accounts ("RS One RS One $ 19.95 /mo cPanel accounts 20 accounts Disk space 80GB ...").
const RESELLER_PAGES = [
  { url: "https://www.interserver.net/webhosting/reseller-hosting.html", panel: "DirectAdmin" },
  { url: "https://www.interserver.net/webhosting/cpanel-reseller-hosting.html", panel: "cPanel" },
];
const RESELLER = /\b(RS \w+) \1 \$ ([\d.]+) \/mo (.*?)Order Now/g;

async function collectReseller() {
  const plans = [];
  for (const page of RESELLER_PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(RESELLER)) {
      const body = m[3];
      const disk = body.match(/Disk space (\d+)\s?(GB|TB)/);
      const bw = body.match(/Monthly bandwidth (\d+)\s?(GB|TB)/);
      const accounts = /Unlimited client accounts/.test(body) ? "unlimited" : Number(body.match(/(\d+) accounts/)?.[1]) || null;
      plans.push({
        name: `${page.panel} Reseller ${m[1]}`,
        category: "reseller",
        currency: "USD",
        url: page.url,
        price: termPrice({ total: Number(m[2]), months: 1 }),
        specs: { websites: null, accounts, storageGB: disk ? toGB(disk[1], disk[2]) : null, storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: bw ? toGB(bw[1], bw[2]) : null, emailAccounts: "unlimited" },
        features: page.panel === "cPanel" ? ["cpanel", "email", "weekly-backups"] : ["directadmin", "email", "weekly-backups"],
        locations: ["US"],
      });
    }
  }
  return plans;
}

async function collectHosting() {
  const text = toText(await fetchPage(URL));
  const m = text.match(/Standard Web Hosting \$ ?([\d.]+) first month Monthly plan renews at \$([\d.]+) per month\.(.*?)Longer terms are also available:(.*?)\./);
  if (!m) throw new Error("plan card not found");
  const year = m[4].match(/12 months \$([\d.]+)/)?.[1];
  const { specs, features } = readSpecs(m[3]);
  specs.websites = "unlimited";
  return [{
    name: "Standard Web Hosting",
    category: "shared",
    currency: "USD",
    url: URL,
    price: year
      ? termPrice({ total: Number(year), months: 12, renewalTotal: Number(m[2]), renewalMonths: 1, note: `12-month price; the monthly plan is $${m[1]} for the first month, then $${m[2]}/mo, which is used as the renewal.` })
      : termPrice({ total: Number(m[1]), months: 1, renewalTotal: Number(m[2]) }),
    specs,
    features,
    locations: ["US"],
  }];
}

export default async function collect() {
  return (await Promise.all([collectHosting(), collectReseller()])).flat();
}
