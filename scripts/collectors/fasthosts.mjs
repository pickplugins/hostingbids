import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// GBP. Fasthosts (Gloucester; UK data centres). The pages' VAT line reads "All prices exclude include VAT at 20%", so whether prices
// include VAT isn't clear; the shared cards' no-contract price is exactly 1.2 times the contract one.
// Shared: "Start ... SAVE 82% £5.75 /month £1 /month for 3 months Pay monthly, 12 month contract. ... 1 website ... 100GB SSD storage
// ... 1x email address"; the promo runs for the stated months, then the regular rate for the rest of the 12-month contract.
// Reseller: one plan, "£14.99 per month then £49.99 per month" (12 months). VPS, monthly: "VPS 1 1 vCPU 2GB RAM 60GB NVMe SAVE 60% £5
// /month £2 /month for 3 months". Dedicated, 1-year minimum term: "Xeon-E-32-HDD Intel Xeon E-2356G 6 cores x 3.2 GHz 32GB RAM DDR4 ECC
// 2TB HDD (2x 2TB) Software RAID 1 SAVE 13% £115 /month £100 /month".
const BASE = "https://www.fasthosts.co.uk/";
const VAT = "VAT basis unclear on the page.";
const pence = (s) => (s.endsWith("p") ? Number(s.slice(0, -1)) / 100 : num(s.replace("£", "")));

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const web = await page("web-hosting");
  for (const m of web.matchAll(/(Start|Grow|Scale|Pro) [^£]{0,120}?SAVE \d+% £([\d.]+) \/month (\d+p|£[\d.]+) \/month for (\d+) months Pay monthly, 12 month contract\. .{0,200}?(\d+) websites? .{0,250}?(\d+)GB SSD storage .{0,140}?(Unlimited|\d+GB) bandwidth .{0,300}?(\d+)x email address/g)) {
    const regular = Number(m[2]);
    const promoMonths = Number(m[4]);
    plans.push({
      name: m[1], category: "shared", currency: "GBP", url: BASE + "web-hosting",
      price: {
        ...termPrice({ total: pence(m[3]) * promoMonths + regular * (12 - promoMonths), months: 12, renewalTotal: regular * 12, renewalMonths: 12, list: regular }),
        note: `${m[3]}/month for the first ${promoMonths} months, then £${m[2]}/month; paid monthly on a 12-month contract. ${VAT}`,
      },
      specs: { websites: num(m[5]), storageGB: num(m[6]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: m[7] === "Unlimited" ? "unmetered" : num(m[7]), emailAccounts: num(m[8]) },
      features: ["email", "free-domain", "daily-backups"], locations: ["GB"],
    });
  }

  const resel = await page("reseller-hosting");
  const r = resel.match(/£([\d.]+) per month then £([\d.]+) per month/);
  const accounts = resel.match(/(\d+) web and email packages/);
  if (r) {
    plans.push({
      name: "Reseller Hosting", category: "reseller", currency: "GBP", url: BASE + "reseller-hosting",
      price: { ...termPrice({ total: Number(r[1]) * 12, months: 12, renewalTotal: Number(r[2]) * 12 }), note: `£${r[1]}/month for the first 12 months, then £${r[2]}/month. ${VAT}` },
      specs: { websites: null, accounts: accounts ? num(accounts[1]) : null, storageGB: null, storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh"], locations: ["GB"],
    });
  }

  const vps = await page("virtual-private-servers/linux");
  for (const m of vps.matchAll(/((?:RAM )?VPS \d+) (\d+) vCPU (\d+)GB RAM (\d+)GB NVMe SAVE \d+% £([\d.]+) \/month £([\d.]+) \/month for (\d+) months/g)) {
    const regular = Number(m[5]);
    const months = Number(m[7]);
    plans.push({
      name: m[1], category: "vps", currency: "GBP", url: BASE + "virtual-private-servers/linux",
      price: { ...termPrice({ total: Number(m[6]) * months, months, renewalTotal: regular, renewalMonths: 1, list: regular }), note: `£${m[6]}/month for the first ${months} months, then £${m[5]}/month; no contract. ${VAT}` },
      specs: { websites: null, storageGB: num(m[4]), storageType: "NVMe", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["GB"],
    });
  }

  const dedi = await page("dedicated-servers");
  for (const m of dedi.matchAll(/([A-Za-z0-9.-]+) ((?:Intel|AMD) [\w -]+?) (\d+) cores x [\d.]+ GHz(?: \([^)]*\))? (\d+)GB RAM DDR\d ECC ([\d.]+[GT]B (?:HDD|NVMe|SSD)) \([^)]*\) \w+ RAID 1 SAVE \d+% £([\d.]+) \/month £([\d.]+) \/month/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[2].replace(/Epyc/, "EPYC"), cores: m[3], ram: m[4], disks: m[5], bandwidthGB: "unmetered" });
    plans.push({
      name: m[1], category: "dedicated", currency: "GBP", url: BASE + "dedicated-servers",
      price: { ...termPrice({ total: Number(m[7]) * 12, months: 12, list: Number(m[6]) }), renewalMonthly: null, note: `Discounted monthly rate (£${m[6]}/month regular), 1-year minimum term; renewal not stated; disks in RAID 1. ${VAT}` },
      specs, features: [...features, "ssh"], locations: [],
    });
  }
  return plans;
}
