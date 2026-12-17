import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// USD. India shared hosting on Plesk, billed yearly: "Plesk IN 5G Economical Hosting ... Starting At $15 /year Billed
// annually Deploy Now Storage 5 GB Domains Host Single ... 1 vCPU / 2 GB resources ...". Reseller, billed yearly:
// "Iconic Ideal for new freelancers ... Starting At $115.99 /year Billed annually Deploy Now Storage 50 GB Accounts
// Provision of 10 ...". Managed VPS (India, monthly): "Webuzo D1-x8 Starter managed setup Free backups Monthly $60 /month
// Compute 8 vCPU • 8 GB RAM Xeon Platinum CPU Storage 150 GB NVMe NVMe storage Transfer 4 TB ...". No renewal prices.
const SHARED_URL = "https://www.hostmycode.com/shared-hosting-india";
const VPS_URL = "https://www.hostmycode.com/managed-vps-hosting";
const RESELLER_URL = "https://www.hostmycode.com/reseller-hosting";
const WORDS = { Single: 1, Five: 5, Ten: 10, Fifteen: 15, Twenty: 20, Fifty: 50, Unlimited: "unlimited" };
const NOTE = "The page doesn't say what it renews at.";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(Plesk IN \d+G) .{0,120}?Starting At \$([\d.]+) \/year Billed annually Deploy Now Storage (\d+) GB Domains Host (\w+) .*? (\d+) vCPU \/ (\d+) GB resources/g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "USD",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: `Yearly price. ${NOTE}` },
      specs: { websites: WORDS[m[4]] ?? null, storageGB: num(m[3]), storageType: "NVMe", ramGB: num(m[6]), vcpu: num(m[5]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["free-ssl", "plesk", "litespeed"],
      locations: ["IN"],
    });
  }
  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(?<=(?:Germany|Terminal|Popular) )((?!Popular)[A-Z][a-z]+) [A-Z][a-z]+ [^$]{0,90}Starting At \$([\d.]+) \/year Billed annually Deploy Now Storage (\d+) GB Accounts Provision of (\d+)/g)) {
    plans.push({
      name: `Reseller ${m[1]}`,
      category: "reseller",
      currency: "USD",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: `Yearly price. ${NOTE}` },
      specs: { websites: "unlimited", accounts: num(m[4]), storageGB: num(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "cpanel", "litespeed", "daily-backups"],
      locations: [],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/Webuzo (D1-x\d+) .{0,60}?Monthly \$([\d.]+) \/month Compute (\d+) vCPU • (\d+) GB RAM .{0,30}?Storage (\d+) GB NVMe .{0,30}?Transfer (\d+) TB/g)) {
    plans.push({
      name: `Managed VPS ${m[1]}`,
      category: "vps",
      currency: "USD",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: `Monthly price, managed with Webuzo. ${NOTE}` },
      specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh", "managed", "daily-backups"],
      locations: ["IN"],
    });
  }
  return plans;
}
