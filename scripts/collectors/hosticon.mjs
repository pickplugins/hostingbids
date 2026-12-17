import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Fully managed VPS in USD: "$69 / month BASIC VPS 4 Core CPU Processor 6 GB Guaranteed RAM 100 GB NVMe Storage 3 TB
// Premium Bandwidth 2 IP Addresses DirectAdmin Included ...". The shared hosting page loads its prices by script.
const URL = "https://www.hosticon.com/managed-vps-hosting/";
const CARD = /\$([\d.]+) \/ month ([A-Z]+) VPS (\d+) Core CPU Processor (\d+) GB Guaranteed RAM (\d+) GB NVMe (?:SSD )?Storage (\d+) TB/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(CARD)].map((m) => ({
    name: `Managed ${m[2][0]}${m[2].slice(1).toLowerCase()} VPS`,
    category: "vps",
    currency: "USD",
    url: URL,
    price: { ...termPrice({ total: num(m[1]), months: 1 }), renewalMonthly: null, note: "Monthly price, fully managed with DirectAdmin; longer terms save up to 10%." },
    specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
    features: ["ssh", "managed", "directadmin"],
    locations: ["US"],
  }));
}
