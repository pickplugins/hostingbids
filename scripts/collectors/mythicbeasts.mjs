import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// GBP, ex VAT. Mythic Beasts (Cambridge). Web hosting table, price per month: "Web 25 £2.50 5GB 100GB 1 Order Now" (disk, monthly
// bandwidth, databases); every account takes unlimited domains and email addresses. The virtual and dedicated server pages give only
// "From" prices, so they aren't collected.
const URL_ = "https://www.mythic-beasts.com/hosting";
const gb = (s) => (s.endsWith("TB") ? num(s.slice(0, -2)) * 1000 : num(s.slice(0, -2)));

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/(Web \d+) £([\d.]+) ([\d.]+[GT]B) ([\d.]+[GT]B) (\d+) Order Now/g)].map((m) => ({
    name: m[1], category: "shared", currency: "GBP", url: URL_,
    price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: "Price per month, ex VAT." },
    specs: { websites: "unlimited", storageGB: gb(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: gb(m[4]), emailAccounts: "unlimited" },
    features: ["free-ssl", "email"], locations: ["GB"],
  }));
}
