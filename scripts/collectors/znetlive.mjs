import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Self-managed Linux VPS table in INR: "Cloud VPS L1 2 GB 2 Core 60 GB SSD 3 TB ₹1353 /month Buy Now". The shared and
// reseller pages load their prices by script. No renewal price is given.
const URL = "https://www.znetlive.com/vps-hosting/";
const ROW = /(Cloud VPS L\d+) (\d+) GB (\d+) Core (\d+) GB SSD (\d+) TB ₹([\d,]+) \/month/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(ROW)].map((m) => ({
    name: m[1],
    category: "vps",
    currency: "INR",
    url: URL,
    price: { ...termPrice({ total: num(m[6]), months: 1 }), renewalMonthly: null, note: "Monthly price, self-managed; the page doesn't say what it renews at." },
    specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[2]), vcpu: num(m[3]), bandwidthGB: num(m[5]) * 1000, emailAccounts: null },
    features: ["ssh"],
    locations: ["IN"],
  }));
}
