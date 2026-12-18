import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// GBP, ex VAT, monthly with no minimum term. Hostworld (London data centre). Shared and VPS cards show the half-price first month and
// then the regular rate: "Entry Web Hosting ... £3.50 /mo 50% off first month, then £6.99/mo 10GB SSD Storage Unlimited Bandwidth
// Unlimited Websites"; "VPS 1 ... £2.50 /mo 50% off first month, then £4.99 /mo 2 vCPU 2 GB RAM 30 GB NVMe Unmetered Bandwidth".
// Reseller: "Entry Reseller ... £16.43 /mo 30 GB SSD Storage 25 cPanel Accounts". The dedicated cards give only "Up to" specs and most
// are "Coming Soon", so they aren't collected. The menu repeats "From" prices, which the patterns below don't match.
const BASE = "https://hostworld.uk/";
const HALF = (p) => `Half price for the first month, then £${p}/month; no minimum term, ex VAT.`;

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const web = await page("web-hosting/");
  for (const m of web.matchAll(/(\w+) Web Hosting [^£]{0,120}£[\d.]+ \/mo 50% off first month, then £([\d.]+) ?\/mo (\d+)GB SSD Storage (Unlimited|\d+GB) Bandwidth (Unlimited|\d+) Websites? (Unlimited|\d+) Email/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "GBP", url: BASE + "web-hosting/",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: HALF(m[2]) },
      specs: {
        websites: m[5] === "Unlimited" ? "unlimited" : num(m[5]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null,
        bandwidthGB: m[4] === "Unlimited" ? "unmetered" : num(m[4]), emailAccounts: m[6] === "Unlimited" ? "unlimited" : num(m[6]),
      },
      features: ["free-ssl", "email", "cpanel", "litespeed", "daily-backups", "free-migration"], locations: ["GB"],
    });
  }

  const resel = await page("reseller-hosting/");
  for (const m of resel.matchAll(/(\w+) Reseller [^£]{0,120}£([\d.]+) \/mo (\d+) GB SSD Storage (\d+) cPanel Accounts (Unlimited|\d+ ?GB) Bandwidth/g)) {
    plans.push({
      name: `Reseller ${m[1]}`, category: "reseller", currency: "GBP", url: BASE + "reseller-hosting/",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: "Monthly price, ex VAT." },
      specs: { websites: null, accounts: num(m[4]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: m[5] === "Unlimited" ? "unmetered" : num(m[5].replace(/ ?GB/, "")), emailAccounts: "unlimited" },
      features: ["free-ssl", "email", "cpanel", "litespeed", "daily-backups", "free-migration", "free-domain"], locations: ["GB"],
    });
  }

  const vps = await page("kvm-vps-hosting/");
  for (const m of vps.matchAll(/(VPS \d+) [^£]{0,120}£[\d.]+ \/mo 50% off first month, then £([\d.]+) \/mo (\d+) vCPU (\d+) GB RAM (\d+) GB NVMe (Unmetered|\d+ ?TB) Bandwidth/g)) {
    plans.push({
      name: `KVM ${m[1]}`, category: "vps", currency: "GBP", url: BASE + "kvm-vps-hosting/",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: HALF(m[2]) },
      specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access", "weekly-backups"], locations: ["GB"],
    });
  }
  return plans;
}
