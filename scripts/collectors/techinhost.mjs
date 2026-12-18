import { fetchPage, firstNum, num, termPrice, toText } from "../lib/html.mjs";

// Pakistani host. Shared is yearly in PKR and renews at the same rate: "Starter Ideal solution for beginners. Rs 5,000 /yr Get Plan
// Renews at same rate - No Hidden Charges Top Features 5 GB NVMe Storage Unlimited Bandwidth 5 Email Accounts 3 SQL Databases No
// Addon Domains". Cloud servers are monthly in USD: "Package name Core Server 1 Ram 8 GB CPU 4 Core Disk 100 GB SSD Port Speed 200
// Mbit/s Bandwidth Unlimited Price $10.99/mo". Server locations aren't stated.
const BASE = "https://techinhost.com/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}shared-hosting`));
  for (const m of shared.matchAll(/(Starter|Silver|Pro|Unlimited) [A-Z].{0,60}? Rs ([\d,]+) \/yr Get Plan Renews at same rate.{0,40}?Top Features (\d+ GB|Unlimited) NVMe Storage Unlimited Bandwidth (\d+|Unlimited) Email Accounts (?:\d+|Unlimited) SQL Databases (No|\d+|Unlimited) Addon Domains/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "PKR", url: `${BASE}shared-hosting`,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), note: `Yearly price; renews at the same rate.${m[3] === "Unlimited" ? " Disk space advertised as unlimited." : ""}` },
      specs: { websites: m[5] === "No" ? 1 : m[5] === "Unlimited" ? "unlimited" : num(m[5]) + 1, storageGB: firstNum(m[3]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: m[4] === "Unlimited" ? "unlimited" : num(m[4]) },
      features: ["free-ssl", "email", "litespeed", "daily-backups"], locations: [],
    });
  }
  const vps = toText(await fetchPage(`${BASE}linux-vps`));
  for (const m of vps.matchAll(/Package name (Core Server \d+) Ram (\d+) GB CPU (\d+) Core Disk (\d+) GB SSD Port Speed ([\d.]+ [MG]bit\/s) Bandwidth Unlimited Price \$([\d.]+)\/mo/g)) {
    plans.push({
      name: m[1], category: "vps", currency: "USD", url: `${BASE}linux-vps`,
      price: { ...termPrice({ total: Number(m[6]), months: 1 }), note: `Monthly price (priced in USD); ${m[5]} port.` },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[2]), vcpu: num(m[3]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  }
  return plans;
}
