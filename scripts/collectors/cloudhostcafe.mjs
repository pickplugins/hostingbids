import { fetchPage, toText, num, readSpecs, termPrice } from "../lib/html.mjs";

// "Starting at"/"From" monthly prices in BDT (USD shown beside them). Shared: "STARTER PLAN From $ 0.31 / month ৳ 25 .00 /
// month --> 1GB SSD Storage 2 Website Hosting 1TB Bandwidth ... View Pricing". VPS: "VPS 1 featured ৳ 1,076 .88 / Mo
// $ 13 .46 / Month 0.88GHZ CPU 512 MB RAM 20 GB Disk Space 500 GB Bandwidth Order Now!" (CPU given as GHz, not cores).
// Reseller: "R1 featured ৳ 1,148 .17 / Mo $ 14 .35 / Month 40 GB Disk Space 800 GB Data Transfer Unlimited Websites".
// The "From" price is likely for the longest term; the pages don't say which, or what plans renew at.
const SHARED_URL = "https://cloudhostcafe.com/web-hosing/shared-hosting-pricing-plans/all-shared-hosting/";
const VPS_URL = "https://cloudhostcafe.com/server/vps-server/";
const RESELLER_URL = "https://cloudhostcafe.com/web-hosing/reseller-hosting/";
const price = (whole, cents) => num(`${whole}.${cents}`);
const from = (p) => ({ ...termPrice({ total: p, months: 1 }), renewalMonthly: null, note: '"From" monthly price; the page doesn\'t say which term it needs or what it renews at.' });

async function collectShared() {
  const text = toText(await fetchPage(SHARED_URL));
  const re = /([A-Z][A-Z ]+?) PLAN (?:POPULAR )?From \$ [\d.]+ \/ month ৳ ([\d,]+) \.(\d+) \/ month (?:--> )?(.*?) View Pricing/g;
  return [...text.matchAll(re)].map((m) => {
    const body = m[4].replace(/(\d+)GB SSD/, "$1 GB SSD").replace(/(\d+|Unlimited) Website Hosting/, "$1 Websites").replace(/(\d+)TB Bandwidth/, (_, n) => `${n * 1000} GB Bandwidth`);
    const { specs, features } = readSpecs(body);
    return {
      name: m[1].toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
      category: "shared",
      currency: "BDT",
      url: SHARED_URL,
      price: from(price(m[2], m[3])),
      specs,
      features: [...new Set([...features, "free-ssl", "cpanel"])],
      locations: [],
    };
  });
}

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  const re = /(VPS ?\d+) (?:featured |popular )?৳ ([\d,]+) \.(\d+) \/ Mo \$ [\d. ]+ \/ Month ([\d.]+)GHZ CPU ([\d.]+) (MB|GB) RAM (\d+) GB Disk Space ([\d,]+) GB Bandwidth/g;
  return [...text.matchAll(re)].map((m) => ({
    name: m[1].replace(/VPS ?/, "VPS "),
    category: "vps",
    currency: "BDT",
    url: VPS_URL,
    price: { ...from(price(m[2], m[3])), note: `"Starting at" monthly price; ${m[4]} GHz of CPU. The page doesn't say what it renews at.` },
    specs: { websites: null, storageGB: num(m[7]), storageType: null, ramGB: m[6] === "MB" ? num(m[5]) / 1024 : num(m[5]), vcpu: null, bandwidthGB: num(m[8]), emailAccounts: null },
    features: ["ssh"],
    locations: [],
  }));
}

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  const re = /\b(R\d+) (?:featured |popular )?৳ ([\d,]+) \.(\d+) \/ Mo \$ [\d. ]+ \/ Month (\d+) GB Disk Space (\d+) GB Data Transfer/g;
  return [...text.matchAll(re)].map((m) => ({
    name: `Reseller ${m[1]}`,
    category: "reseller",
    currency: "BDT",
    url: RESELLER_URL,
    price: from(price(m[2], m[3])),
    specs: { websites: null, accounts: null, storageGB: num(m[4]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[5]), emailAccounts: null },
    features: ["cpanel"],
    locations: [],
  }));
}

export default async function collect() {
  return [...(await collectShared()), ...(await collectVps()), ...(await collectReseller())];
}
