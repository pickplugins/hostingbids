import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// INR. Shared (yearly): "Starter Plan ₹ 800 /year 1 GB Disk Space 2 GB Bandwidth/Month Host 1 Website 3 FTP Accounts
// 3 Email Accounts ...". Reseller (yearly): "Starter Plan ₹ 2,028 /year 5 GB Disk Space 15 GB Bandwidth Host Unlimited
// Website ..." (one card says "/month" where the series is plainly yearly; it is read as yearly). Linux VPS (monthly):
// "G2-HNI-4G 2 Cores · 4 GB RAM ₹ 849 /mo 2 Cores CPU 4 GB RAM 60 GB Disk 1 TB Bandwidth 1 IP" (WU- plans are Windows
// and skipped). No renewal prices are given.
const SHARED_URL = "https://hostnetindia.com/shared-hosting-india";
const VPS_URL = "https://hostnetindia.com/india-vps-server";
const RESELLER_URL = "https://hostnetindia.com/reseller-hosting-india";
const NOTE = "The page doesn't say what it renews at.";
const count = (v) => (/unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(\w+) Plan ₹ ([\d,]+) \/year (\d+) GB Disk Space (\d+) GB Bandwidth\/Month Host (\d+|Unlimited) Websites? .*? (\d+|Unlimited) Email Accounts/g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "INR",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: `Yearly price. ${NOTE}` },
      specs: { websites: count(m[5]), storageGB: num(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: count(m[6]) },
      features: ["free-ssl", "email"],
      locations: ["IN"],
    });
  }
  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(\w+) Plan ₹ ([\d,]+) \/(?:year|month) (\d+) GB Disk Space (\d+) GB Bandwidth Host (\d+|Unlimited) Website/g)) {
    plans.push({
      name: `Reseller ${m[1]}`,
      category: "reseller",
      currency: "INR",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: `Yearly price. ${NOTE}` },
      specs: { websites: count(m[5]), accounts: null, storageGB: num(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: "unlimited" },
      features: ["email"],
      locations: ["IN"],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(G2-HNI-\d+G) [^₹]{0,30}₹ ([\d,]+) \/mo (\d+) Cores? CPU (\d+) GB RAM (\d+) GB Disk (\d+) TB Bandwidth/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "INR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: `Monthly price. ${NOTE}` },
      specs: { websites: null, storageGB: num(m[5]), storageType: null, ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh"],
      locations: ["IN"],
    });
  }
  return plans;
}
