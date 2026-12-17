import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Reseller price table in INR, per month: "Reseller E30 ₹1,248.00 30 100 2 1 Unlimited Unlimited Daily" (accounts, disk
// GB, RAM GB, vCPU, bandwidth, inodes, backups). The shared and VPS pages load their prices by script.
const URL = "https://www.hostingraja.in/hosting/reseller-web-hosting/";
const ROW = /Reseller (E?\d+) ₹([\d,.]+) (\d+) (\d+) (\d+) (\d+) (Unlimited|\d+) \S+ Daily/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(ROW)].map((m) => ({
    name: `Reseller ${m[1]}`,
    category: "reseller",
    currency: "INR",
    url: URL,
    price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly price; the page doesn't say what it renews at." },
    specs: { websites: null, accounts: num(m[3]), storageGB: num(m[4]), storageType: null, ramGB: num(m[5]), vcpu: num(m[6]), bandwidthGB: m[7] === "Unlimited" ? "unmetered" : num(m[7]), emailAccounts: null },
    features: ["cpanel", "daily-backups"],
    locations: ["IN"],
  }));
}
