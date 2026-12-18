import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// PHP. Shared is yearly: "BASIC 10GB Disk Space Unmetered Bandwidth Transfer Free Domain Unlimited Email Accounts ... Php 1,950.00
// Annually"; addon domains are listed per plan ("2 AddOn Domains"). Reseller is monthly: "STARTUP 50GB Disk Space 1TB Monthly
// Bandwidth Transfer Unlimited Accounts/Domains ... Php 2,000.00 MONTHLY". Managed dedicated servers are monthly: "MEGA Intel Dual
// Xeon 5420 2.5GHz - 2 Processors 8 Cores/8 Threads 1TB SATA Storage 100TB Monthly Transfer 16GB RAM ... Php 10,000.00 MONTHLY".
// Server location isn't stated.
const BASE = "https://hosting.ph/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}hosting-packages-details.html`));
  for (const m of shared.matchAll(/(BASIC|STANDARD|CORPORATE) (\d+)GB Disk Space (Unmetered|\d+GB) Bandwidth Transfer Free Domain (Unlimited|\d+) Email Accounts .{0,160}?(?:(\d+) AddOn Domains|Mail Forwarders AddOn Domains) .{0,300}?Php ([\d,]+)\.\d\d Annually/g)) {
    plans.push({
      name: m[1][0] + m[1].slice(1).toLowerCase(), category: "shared", currency: "PHP", url: `${BASE}hosting-packages-details.html`,
      price: { ...termPrice({ total: num(m[6]), months: 12 }), note: "Yearly price, free domain." },
      specs: { websites: m[5] ? num(m[5]) + 1 : 1, storageGB: num(m[2]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: m[3] === "Unmetered" ? "unmetered" : num(m[3]), emailAccounts: m[4] === "Unlimited" ? "unlimited" : num(m[4]) },
      features: ["free-domain", "email", "cpanel"], locations: [],
    });
  }
  const reseller = toText(await fetchPage(`${BASE}reseller-packages.html`));
  for (const m of reseller.matchAll(/(STARTUP|VENTURE|ENTERPRISE) (\d+)GB Disk Space (\d+)TB Monthly Bandwidth Transfer Unlimited Accounts\/Domains .{0,60}?Php ([\d,]+)\.\d\d MONTHLY/g)) {
    plans.push({
      name: `Reseller ${m[1][0]}${m[1].slice(1).toLowerCase()}`, category: "reseller", currency: "PHP", url: `${BASE}reseller-packages.html`,
      price: { ...termPrice({ total: num(m[4]), months: 1 }), note: "Monthly price." },
      specs: { websites: "unlimited", accounts: "unlimited", storageGB: num(m[2]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[3]) * 1000, emailAccounts: null },
      features: ["cpanel"], locations: [],
    });
  }
  const dedicated = toText(await fetchPage(`${BASE}dedicated-servers.html`));
  for (const m of dedicated.matchAll(/(MEGA|GIGA|TERA) (Intel (?:Dual )?Xeon [\w -]+?) [\d.]+GHz.{0,40}? (\d+) Cores\/(\d+) Threads (\d+(?:GB|TB) (?:SATA|SSD)) Storage (\d+)TB Monthly Transfer (\d+)GB RAM .{0,240}?Php ([\d,]+)\.\d\d MO/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[2], cores: Number(m[3]), threads: Number(m[4]), ram: m[7], disks: m[5], bandwidthGB: num(m[6]) * 1000 });
    plans.push({
      name: `${m[1][0]}${m[1].slice(1).toLowerCase()} ${m[2].replace(/^Intel /, "")}`, category: "dedicated", currency: "PHP", url: `${BASE}dedicated-servers.html`,
      price: { ...termPrice({ total: num(m[8]), months: 1 }), note: "Monthly price, managed, with WHM/cPanel and 5 IPv4." },
      specs, features: [...features, "managed", "cpanel"], locations: [],
    });
  }
  return plans;
}
