import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// INR, excluding GST. Linux VPS, managed then unmanaged, each "Monthly rate on 3-year billing": "Topaz ₹ 249 /mo vCPU 1
// RAM 1 GB NVMe 20 GB Fully managed NVMe SSD Unlimited bandwidth ..." and "UM1 ₹ 350 /mo vCPU 1 RAM ...". No renewal
// price is given.
const URL = "https://hostsoch.in/linux-vps";
const CARD = /([A-Z][A-Za-z]*\d*) ₹ ([\d,]+) \/mo vCPU (\d+) RAM (\d+) GB (?:NVMe|Storage) (\d+) GB (Fully managed|[A-Z])/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const split = text.indexOf("Unmanaged Linux VPS.");
  return [...text.matchAll(CARD)].map((m) => {
    const managed = split < 0 || m.index < split;
    return {
      name: `${managed ? "Managed" : "Unmanaged"} VPS ${m[1]}`,
      category: "vps",
      currency: "INR",
      url: URL,
      price: { ...termPrice({ total: num(m[2]) * 36, months: 36 }), renewalMonthly: null, note: "Monthly rate on 3-year billing, excluding GST; the page doesn't say what it renews at." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: "unmetered", emailAccounts: null },
      features: managed ? ["ssh", "managed"] : ["ssh"],
      locations: ["IN"],
    };
  });
}
