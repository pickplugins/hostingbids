import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// PKR, Islamabad. Prices come from the WHMCS store, yearly: "Starter Hosting Plan ... Features - 1.5 GB Disk Space (500MB +
// 1024MB) - 15 GB Bandwidth - 2 FTP Accounts - 2 Subdomains - 2 Databases Rs.10,788.00PKR 1 Year Order Now" and "LV1 Features - 1
// Cores - 2GB Memory - 40GB SSD Storage - 2TB Transfer - 10Gbps Port Speed Rs.10,080.00PKR 1 Year Order Now". (The marketing page
// shows lower monthly prices for 3-year terms.) The VPS store runs from LV1 to LV32 in equal steps (a core every two plans,
// 2 GB RAM and 40 GB SSD each); only LV1-LV8 (up to 16 GB RAM) are kept so they don't crowd the VPS list.
const SHARED_URL = "https://my.hostlink.pk/store/web-hosting";
const VPS_URL = "https://my.hostlink.pk/store/linux-vps";
const NOTE = "Yearly price from the order page; it doesn't say what it renews at.";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(\w+) Hosting Plan (?:[\w ]*? )?Features - ([\d.]+) (GB|MB) Disk Space.*? - (\d+) GB Bandwidth .*?Rs\.([\d,]+)\.\d\dPKR 1 Year/g)) {
    plans.push({
      name: `${m[1]} Hosting`,
      category: "shared",
      currency: "PKR",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[5]), months: 12 }), renewalMonthly: null, note: NOTE },
      specs: { websites: null, storageGB: m[3] === "MB" ? num(m[2]) / 1024 : num(m[2]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: null },
      features: ["cpanel"],
      locations: ["PK"],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(LV ?\d+) Features - (\d+) Cores - (\d+)GB Memory - (\d+)GB SSD Storage - (\d+)TB Transfer .*?Rs\.([\d,]+)\.\d\dPKR 1 Year/g)) {
    if (num(m[1].replace(/\D/g, "")) > 8) continue;
    plans.push({
      name: `Linux VPS ${m[1].replace(" ", "")}`,
      category: "vps",
      currency: "PKR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[6]), months: 12 }), renewalMonthly: null, note: NOTE },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: num(m[5]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: [],
    });
  }
  return plans;
}
