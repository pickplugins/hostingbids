import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// USD monthly, and the page says "Buy & Renew at same cost!". The specs come from the mobile list of each plan:
// "Basic Domain: Single Domain Sub Domains: Unlimited Emails: Unlimited Disk Space: 5 GB NVMe-SSD cPanel: Included ...
// $ 2.99 /mo Buy Now" and "Level - 1 Disk Space: 25 GB SSD Bandwidth: 2 TB RAM: 1 GB cPanel: Included ... $32.49 /mo".
const SHARED_URL = "https://www.basezap.com/ssd-shared-hosting/";
const VPS_URL = "https://www.basezap.com/managed-ssd-linux-vps/";
const SHARED = /(\w+) Domain: (Single|\d+|Unlimited) Domain(?:\(s\))? Sub Domains: \w+ E-?mails: (\w+) Disk Space: (\d+) GB NVMe-SSD (.*?)\$ ?([\d.]+) \/mo Buy Now/g;
const VPS = /(Level - \d+) Disk Space: (\d+) GB SSD Bandwidth: (\d+ TB|Unlimited) RAM: (\d+) GB .*?\$([\d.]+) \/mo Buy Now/g;

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(SHARED)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "USD",
      url: SHARED_URL,
      price: termPrice({ total: num(m[6]), months: 1, note: "Monthly price; the page says it renews at the same cost." }),
      specs: { websites: m[2] === "Single" ? 1 : m[2] === "Unlimited" ? "unlimited" : num(m[2]), storageGB: num(m[4]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: m[3] === "Unlimited" ? "unlimited" : num(m[3]) },
      features: ["email", "cpanel", "litespeed", "daily-backups"],
      locations: [],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(VPS)) {
    plans.push({
      name: `Managed VPS ${m[1].replace(/ - /, " ")}`,
      category: "vps",
      currency: "USD",
      url: VPS_URL,
      price: termPrice({ total: num(m[5]), months: 1, note: "Monthly price; fully managed, with a cPanel admin licence." }),
      specs: { websites: null, storageGB: num(m[2]), storageType: "SSD", ramGB: num(m[4]), vcpu: null, bandwidthGB: m[3] === "Unlimited" ? "unmetered" : num(m[3].split(" ")[0]) * 1000, emailAccounts: null },
      features: ["cpanel", "ssh"],
      locations: [],
    });
  }
  return plans;
}
