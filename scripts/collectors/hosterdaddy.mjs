import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Linux KVM VPS table in USD: "LIN-1 1vCPU (3GHz x 1 Cores) 1GB 10 GB (NVMe SSD) 1 TB (1GBPS UpLink) ... 4.99 /mo
// (Annually-Save 20%) Add to Cart". The rate shown is the yearly one. The shared and reseller pages load their prices
// by script, so they aren't read.
const URL = "https://www.hosterdaddy.com/linux-vps/";
const ROW = /(LIN-\d+) (\d+)vCPU \([^)]*\) (\d+)GB (\d+) GB \(NVMe SSD\) (\d+ TB|Unmetered) \(1GBPS UpLink\).*?([\d.]+) \/mo \(Annually-Save (\d+)%\) Add to Cart/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(ROW)].map((m) => ({
    name: `Linux VPS ${m[1]}`,
    category: "vps",
    currency: "USD",
    url: URL,
    price: { ...termPrice({ total: Math.round(num(m[6]) * 12 * 100) / 100, months: 12 }), renewalMonthly: null, note: `Monthly rate billed yearly (${m[7]}% off monthly billing); the page doesn't say what it renews at.` },
    specs: { websites: null, storageGB: num(m[4]), storageType: "NVMe", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: m[5] === "Unmetered" ? "unmetered" : num(m[5].split(" ")[0]) * 1000, emailAccounts: null },
    features: ["ssh"],
    locations: [],
  }));
}
