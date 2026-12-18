import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// GBP, ex VAT. Heart Internet (UK; part of the group that also runs UK2, whose VPS it supplies). Each card carries a monthly and a
// yearly price; the yearly one is used, with what's due and the renewal: shared "Advanced 50% off 8.99 /mo 4.50 /mo £53.94 to pay -
// £53.94 saved ... 2 websites 50GB NVMe U.3 storage ... 5 mailboxes (5GB each) 10 subdomains 100GB/month bandwidth ... Renews at £107.88
// yearly" (the first card shows "1 /first mo" for the monthly tab); VPS "Plus base 10% off 14.99 /mo 13.50 /mo £161.89 to pay ... 2
// vCPUs 4GB RAM 100GB SSD storage Buy now Renews at £161.89 yearly"; dedicated (ordered through sales) "DS-64 119.99 /mo 129.99 /mo Intel
// Xeon-D 6 Cores / 12 Threads 64GB RAM 2 4TB HDD (RAID-1) 2 500GB NVMe (RAID-1)", yearly then monthly rate.
const BASE = "https://www.heartinternet.uk/";
const money = (s) => num(s.replace(/,/g, ""));
const gb = (n, unit) => num(n) * (unit === "TB" ? 1000 : 1);

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const web = await page("web-hosting");
  for (const m of web.matchAll(/([A-Z][a-z]+) 50% off (?:1 \/first mo|[\d.]+ \/mo) [\d.]+ \/mo £([\d,.]+) to pay .{0,80}?(\d+) websites? (\d+)GB NVMe U\.3 storage .{0,60}?(\d+) mailboxes .{0,40}?(\d+)GB\/month bandwidth .{0,200}?Renews at £([\d,.]+) yearly/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "GBP", url: BASE + "web-hosting",
      price: { ...termPrice({ total: money(m[2]), months: 12, renewalTotal: money(m[7]) }), note: `Half price for the first year, billed yearly; renews at £${m[7]} a year, ex VAT.` },
      specs: { websites: num(m[3]), storageGB: num(m[4]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: num(m[6]), emailAccounts: num(m[5]) },
      features: ["free-ssl", "email", "free-domain", "daily-backups"], locations: ["GB"],
    });
  }

  const vps = await page("vps");
  for (const m of vps.matchAll(/([A-Z][a-z]+) base 10% off [\d.]+ \/mo [\d.]+ \/mo £([\d,.]+) to pay .{0,80}?(\d+) vCPUs? (\d+)GB RAM (\d+)GB SSD storage Buy now Renews at £([\d,.]+) yearly/g)) {
    plans.push({
      name: `VPS ${m[1]}`, category: "vps", currency: "GBP", url: BASE + "vps",
      price: { ...termPrice({ total: money(m[2]), months: 12, renewalTotal: money(m[6]) }), note: "Billed yearly (10% off the monthly rate), ex VAT; self-managed." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "SSD", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access", "free-ssl"], locations: ["GB"],
    });
  }

  const dedi = await page("dedicated-servers");
  for (const m of dedi.matchAll(/(DS-\d+) ([\d.]+) \/mo ([\d.]+) \/mo ((?:Intel|AMD) [\w-]+) (\d+) Cores \/ (\d+) Threads (\d+)GB RAM \d+ (\d+)(GB|TB) HDD \(RAID-1\) \d+ (\d+)(GB|TB) NVMe \(RAID-1\)/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[4], cores: m[5], threads: m[6], ram: m[7], disks: `${m[10]}${m[11]} NVMe`, bandwidthGB: "unmetered" });
    plans.push({
      name: m[1], category: "dedicated", currency: "GBP", url: BASE + "dedicated-servers",
      price: { ...termPrice({ total: Number(m[2]) * 12, months: 12 }), note: `Billed yearly (£${m[3]}/month on monthly billing), ex VAT; ordered through sales. Storage is the NVMe pair plus ${m[8]}${m[9]} of HDD, both RAID-1.` },
      specs: { ...specs, storageGB: specs.storageGB + gb(m[8], m[9]) }, features: [...features, "ssh"], locations: ["GB"],
    });
  }
  return plans;
}
