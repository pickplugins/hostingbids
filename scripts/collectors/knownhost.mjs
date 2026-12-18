import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Managed hosting. Shared: "Basic Web Hosting ... Starting at $ 6.71 /mo Renews at 8.95 /mo Order Now 1 Website 1 Core 1 GB
// Memory Limit 10 GB NVMe Storage 5 Email Accounts". Reseller: "Basic+ Reseller Hosting ... Starting at $ 16.96 /mo Renews at 19.95
// /mo Order Now Per Account Resources 40 GB NVMe Storage Space 25 cPanel Accounts 2000 GB Premium Bandwidth". The page has a 3-year /
// 2-year / 1-year / monthly switch and doesn't say which term "Starting at" needs (it's the cheapest one). Managed VPS: "Basic VPS
// Server Starting At $ 43.25 /mo Order Now 4 Core CPU Processor 6 GB Guaranteed RAM 100 GB NVMe Storage 3 TB Premium Bandwidth".
// Data centres in the US and Europe.
const BASE = "https://knownhost.com/";
const NOTE = (renew) => `Lowest rate on the page (billing term not stated), renews at $${renew}/mo.`;
const many = (v) => (v === "Unlimited" ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];
  const web = toText(await fetchPage(`${BASE}web-hosting`));
  for (const m of web.matchAll(/(\w+) Web Hosting [A-Z][^$]{0,120}?Starting at \$ ([\d.]+) \/mo Renews at ([\d.]+) \/mo Order Now (\d+|Unlimited) Websites? (\d+) Cores? (\d+) GB Memory Limit (\d+) GB NVMe Storage (\d+|Unlimited) Email/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "USD", url: `${BASE}web-hosting`,
      price: { ...termPrice({ total: Number(m[2]), months: 1, renewalTotal: Number(m[3]) }), note: NOTE(m[3]) },
      specs: { websites: many(m[4]), storageGB: num(m[7]), storageType: "NVMe", ramGB: num(m[6]), vcpu: num(m[5]), bandwidthGB: "unmetered", emailAccounts: many(m[8]) },
      features: ["free-ssl", "email", "cpanel", "litespeed", "daily-backups"], locations: [],
    });
  }
  const reseller = toText(await fetchPage(`${BASE}reseller-hosting`));
  for (const m of reseller.matchAll(/([\w+]+) Reseller Hosting [A-Z][^$]{0,120}?Starting at \$ ([\d.]+) \/mo Renews at ([\d.]+) \/mo Order Now Per Account Resources (\d+) GB NVMe Storage Space (\d+|Unlimited) cPanel Accounts (\d+) GB Premium Bandwidth/g)) {
    plans.push({
      name: `Reseller ${m[1]}`, category: "reseller", currency: "USD", url: `${BASE}reseller-hosting`,
      price: { ...termPrice({ total: Number(m[2]), months: 1, renewalTotal: Number(m[3]) }), note: NOTE(m[3]) },
      specs: { websites: null, accounts: many(m[5]), storageGB: num(m[4]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: num(m[6]), emailAccounts: null },
      features: ["free-ssl", "cpanel", "litespeed"], locations: [],
    });
  }
  const vps = toText(await fetchPage(`${BASE}managed-vps`));
  for (const m of vps.matchAll(/(\w+) VPS Server Starting At \$ ([\d.]+) \/mo Order Now (\d+) Core CPU Processor (\d+) GB Guaranteed RAM (\d+) GB NVMe Storage (\d+) TB Premium Bandwidth/g)) {
    plans.push({
      name: `Managed VPS ${m[1]}`, category: "vps", currency: "USD", url: `${BASE}managed-vps`,
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), renewalMonthly: null, note: "Starting monthly rate (billing term not stated); fully managed, 2 IPv4." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access", "managed"], locations: [],
    });
  }
  return plans;
}
