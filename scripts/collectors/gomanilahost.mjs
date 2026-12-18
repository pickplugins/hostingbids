import { fetchPage, firstNum, num, termPrice, toText } from "../lib/html.mjs";

// PHP. Philippine host. Shared plans are sold yearly: "Starter ₱45.00 /mo per year ₱450.00 only! Buy Now ... Standard ₱100.00 /mo
// per year ₱1,000.00 ..." followed by spec rows ("Raid-10 NVMe 3D SSD Storage 1 GB SSD 5 GB SSD ...", "Premium Bandwidth 100 GB 200
// GB Unlimited Unlimited", "Number of Websites 1 5 10 Unlimited", "Email Accounts 5 10 20 Unlimited"). Unmanaged KVM VPS in Manila,
// monthly: "KVM SSD PH-2GB ₱1000 | $22.50 /monthly 1 CPU Core 2 GB RAM 50 GB SSD Disk Storage 2000 GB Monthly Bandwidth".
const SHARED_URL = "https://gomanilahost.net/web-hosting-philippines/";
const VPS_URL = "https://gomanilahost.net/vps-hosting-philippines/";
const row = (text, label, cell) => {
  const i = text.indexOf(label);
  return i < 0 ? [] : [...text.slice(i + label.length, i + label.length + 200).matchAll(cell)].map((m) => m[1]);
};
const many = (v) => (v == null ? null : /Unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  const cards = [...shared.matchAll(/(Starter|Standard|Business|Enterprise) ₱[\d,.]+ \/mo per year ₱([\d,]+)\.\d\d only!/g)];
  const disk = row(shared, "SSD Storage", /(\d+) GB SSD/g);
  const bw = row(shared, "Premium Bandwidth", /(\d+ GB|Unlimited)/g);
  const sites = row(shared, "Number of Websites", /(\d+|Unlimited)/g);
  const email = row(shared, "Email Accounts", /(\d+|Unlimited)/g);
  cards.forEach((m, i) => plans.push({
    name: m[1], category: "shared", currency: "PHP", url: SHARED_URL,
    price: { ...termPrice({ total: num(m[2]), months: 12 }), note: "Yearly price; free .com/.net domain on yearly plans from Standard up." },
    specs: { websites: many(sites[i]), storageGB: num(disk[i]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: /Unlimited/.test(bw[i] ?? "") ? "unmetered" : firstNum(bw[i]), emailAccounts: many(email[i]) },
    features: ["free-ssl", "email", "cpanel", "litespeed", "daily-backups", ...(i > 0 ? ["free-domain"] : [])], locations: ["PH"],
  }));
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/KVM SSD (PH-\d+GB) ₱([\d,]+) \| \$[\d.]+ \/monthly (\d+) CPU Cores? (\d+) GB RAM (\d+) GB SSD Disk Storage (\d+) GB Monthly Bandwidth/g)) {
    plans.push({
      name: `KVM SSD ${m[1]}`, category: "vps", currency: "PHP", url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), note: "Monthly price, unmanaged; port 25 blocked." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "SSD", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]), emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["PH"],
    });
  }
  return plans;
}
