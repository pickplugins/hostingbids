import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// "Starter Perfect for beginners ৳1,650 /yr ৳3,500 You are launching ... NVMe SSD: 5,000 MB
// Bandwidth: ~100 GB Addon domains: 0 CPU: 100% · RAM: 1 GB ... Get Starter Plan". The second
// price is the crossed-out regular price; the page doesn't state the renewal price.
const URL = "https://hostingbangladesh.com/bdix-hosting-with-nvme-ssd-server";
const CARD = /\b(Starter|Grower|Rewarder) (?:Perfect|For) [^৳]*?৳([\d,]+) \/yr ৳([\d,]+) (.*?)Get \1 Plan/g;

async function collectHosting() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  for (const m of text.matchAll(CARD)) {
    const [, name, yearly, list, body] = m;
    const disk = body.match(/NVMe SSD: ([\d,]+) MB|NVMe SSD: (Unlimited)/);
    const bw = body.match(/Bandwidth: ~?(\d+) GB|Bandwidth: (Unlimited)/);
    const addons = body.match(/Addon domains: (\d+|Unlimited)/);
    const features = ["free-ssl", "cpanel", "daily-backups", "litespeed"];
    if (/Free domain: Yes/.test(body)) features.push("free-domain");
    plans.push({
      name: `BDIX ${name}`,
      category: "bdix",
      currency: "BDT",
      url: URL,
      price: { ...termPrice({ total: num(yearly), months: 12, list: Math.round((num(list) / 12) * 100) / 100 }), renewalMonthly: null, note: `First-year price (regular ৳${list}/yr); the page doesn't state the renewal price.` },
      specs: {
        websites: addons ? (addons[1] === "Unlimited" ? "unlimited" : Number(addons[1]) + 1) : null,
        storageGB: disk && !disk[2] ? num(disk[1]) / 1000 : null, // "Unlimited" is left blank
        storageType: "NVMe",
        ramGB: Number(body.match(/RAM: (\d+) GB/)?.[1]) || null,
        vcpu: body.match(/CPU: (\d+)%/) ? Number(body.match(/CPU: (\d+)%/)[1]) / 100 : null,
        bandwidthGB: bw ? (bw[2] ? "unlimited" : Number(bw[1])) : null,
        emailAccounts: null,
      },
      features,
      locations: ["BD"],
    });
  }
  return plans;
}

// Reseller: "Starter Best for new reseller businesses ... ৳1500 /month WHMCS add-on: ৳1,500 SSD space:
// 20 GB Bandwidth: Unlimited Free domain: No cPanel accounts: Unlimited CPU: 100% RAM: 1 GB ... Order Starter"
const RESELLER_URL = "https://hostingbangladesh.com/reseller-hosting-bangladesh";
const RESELLER = /\b(Starter|Grower|Rewarder) Best for [^৳]*?৳([\d,]+) \/month (.*?)Order \1/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const body = m[3];
    const accounts = body.match(/cPanel accounts: (\d+|Unlimited)/)?.[1];
    const features = ["cpanel"];
    if (/Free domain: (?!No)/.test(body)) features.push("free-domain");
    return {
      name: `Reseller ${m[1]}`,
      category: "reseller",
      currency: "BDT",
      url: RESELLER_URL,
      price: termPrice({ total: num(m[2]), months: 1, note: "Monthly price; WHMCS is a ৳1,500 add-on." }),
      specs: {
        websites: null,
        accounts: accounts ? (accounts === "Unlimited" ? "unlimited" : Number(accounts)) : null,
        storageGB: Number(body.match(/SSD space: (\d+) GB/)?.[1]) || null,
        storageType: "SSD",
        ramGB: Number(body.match(/RAM: (\d+) GB/)?.[1]) || null,
        vcpu: body.match(/CPU: (\d+)%/) ? Number(body.match(/CPU: (\d+)%/)[1]) / 100 : null,
        bandwidthGB: /Bandwidth: Unlimited/.test(body) ? "unlimited" : null,
        emailAccounts: null,
      },
      features,
      locations: [],
    };
  });
}

export default async function collect() {
  return (await Promise.all([collectHosting(), collectReseller()])).flat();
}
