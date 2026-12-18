import { fetchPage, toText, num, termPrice, dedicatedSpecs } from "../lib/html.mjs";

// PKR. The pricing page has the shared and reseller cards (and email plans, skipped), yearly, and each says it renews at the
// same price: "UltraPlus Free Domain Rs. 1350 /mo Rs.16200/1 year Choose Plan UltraPlus Ideal for freelancer 33% OFF Rs. 2000 /mo
// Rs. 1350 /mo Rs.16200/1 year Choose Plan For 1 year , you pay Rs. 16200 today – no price increase. Same Price at Renewal ...
// Host 2 Website 10 GB Storage (NVMe) Unlimited Monthly Transfer 100 Email Accounts"; reseller cards say "20 cPanel WHM Access 50 GB
// Storage (NVMe)". VPS and dedicated cards are monthly: "Vital Free Domain Rs. 3600 /mo Choose Plan Vital 22% OFF Rs. 4600 /mo Rs.
// 3600 /mo Choose Plan For 1 month , you pay Rs. 3600 today – no price increase. Same Price at Renewal 2 vCPU Cores 2 GB RAM 25 GB
// Storage (NVMe) ... 32 TB Traffic" and "WHD101 ... Intel Xeon D-2141 I 16 GB DDR4 500 GB (RAID1) (NVMe) 5 TB Data Transfer".
const PRICING_URL = "https://webhoster.pk/pricing/";
const VPS_URL = "https://webhoster.pk/best-vps-hosting-in-pakistan/";
const DEDICATED_URL = "https://webhoster.pk/managed-dedicated-servers/";
const many = (v) => (v == null ? null : /unlimite/i.test(v) ? "unlimited" : num(v));
const NOTE = "the page says it renews at the same price.";

export default async function collect() {
  const plans = [];
  const seen = new Set();

  const pricing = toText(await fetchPage(PRICING_URL));
  for (const m of pricing.matchAll(/([A-Z][\w+]{1,20}) (?:Free Domain )?Rs\. (\d+) \/mo Rs\.(\d+)\/1 year Choose Plan \1 .*?Same Price at Renewal(.{0,600})/g)) {
    const body = m[4];
    if (seen.has(m[1]) || /\b1 Email\b/.test(body)) continue;
    seen.add(m[1]);
    const reseller = /cPanel WHM Access/.test(body);
    const storage = num(body.match(/(\d+) GB Storage/)?.[1]);
    const transfer = body.match(/(\d+ GB|Unlimite\w*) Monthly Transfer/)?.[1];
    plans.push({
      name: m[1],
      category: reseller ? "reseller" : "shared",
      currency: "PKR",
      url: PRICING_URL,
      price: { ...termPrice({ total: num(m[3]), months: 12 }), note: `Yearly price; ${NOTE}` },
      specs: {
        websites: reseller ? null : many(body.match(/Host (\d+|Unlimite\w*) Websites?/)?.[1]),
        ...(reseller ? { accounts: num(body.match(/(\d+) cPanel WHM Access/)?.[1]) } : {}),
        storageGB: storage,
        storageType: "NVMe",
        ramGB: null,
        vcpu: null,
        bandwidthGB: transfer == null ? null : /unlimite/i.test(transfer) ? "unmetered" : num(transfer.replace(" GB", "")),
        emailAccounts: many(body.match(/(\d+|Unlimite\w*) Email Accounts/)?.[1]),
      },
      features: ["free-ssl", "email", "cpanel", ...(/FREE Domain|FREE \.com/i.test(body) ? ["free-domain"] : []), ...(/Weekly Backup/i.test(body) ? ["weekly-backups"] : [])],
      locations: [],
    });
  }

  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/Choose Plan (\w+) \d+% OFF Rs\. \d+ \/mo Rs\. (\d+) \/mo Choose Plan For 1 month , you pay Rs\. \d+ today[^S]*Same Price at Renewal (\d+) vCPU Cores (\d+) GB RAM (\d+) GB Storage \((\w+)\).*? (\d+) TB Traffic/g)) {
    plans.push({
      name: `VPS ${m[1]}`,
      category: "vps",
      currency: "PKR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), note: `Monthly price; ${NOTE}` },
      specs: { websites: null, storageGB: num(m[5]), storageType: m[6], ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[7]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access", "weekly-backups"],
      locations: [],
    });
  }

  const dedicated = toText(await fetchPage(DEDICATED_URL));
  for (const m of dedicated.matchAll(/Choose Plan (WHD\d+) \d+% OFF Rs\. \d+ \/mo Rs\. (\d+) \/mo Choose Plan For 1 month , you pay Rs\. \d+ today[^S]*Same Price at Renewal ((?:Intel|AMD) [\w -]+?) I (\d+) GB DDR\d (\d+) GB \(RAID1\) \((\w+)\) (\d+) TB Data Transfer/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[3], ram: m[4], disks: `${m[5]} GB ${m[6]}`, bandwidthGB: num(m[7]) * 1000 });
    plans.push({
      name: `${m[1]} ${m[3]}`,
      category: "dedicated",
      currency: "PKR",
      url: DEDICATED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), note: `Monthly price, managed; ${NOTE} Storage is ${m[5]} GB in RAID 1.` },
      specs,
      features: [...features, "managed"],
      locations: [],
    });
  }
  return plans;
}
