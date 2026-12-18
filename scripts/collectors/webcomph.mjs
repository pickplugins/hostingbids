import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// Makati host. Shared plans are yearly in pesos ("Personal ... US $38 per year PH 2,800 per year GET THIS PLAN 1 GB disk space 10 GB
// monthly bandwidth 1 domain 5 email user accounts"); reseller is monthly in pesos ("Starter US $10/MONTH PH 500/MONTH ... WHM/Cpanel
// 10 Domains 10G Disk Space 200GB Bandwidth/Mo"); VPS and dedicated servers are priced only in USD ("VPS1 $50/MONTH ORDER NOW 2
// Virtual CPUs 4 GB Memory 40 GB Disk Space 250 GB Bandwidth", "Supermicro 5015 $400/MONTH ORDER NOW CPU: Xeon X3220 8GB DDR2 RAM
// 250GB SSD Disk 10Mbps shared bandwidth"). Servers are in Philippine data centres (Globe MK2, PLDT Vitro Makati/Taguig).
const BASE = "https://www.web.com.ph/";
const PH = ["PH"];
const many = (v) => (/Unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}webhosting.html`));
  for (const m of shared.matchAll(/(Personal|Business) For [^U]{0,80}US \$\d+ per year PH ([\d,]+) per year GET THIS PLAN (\d+) GB disk space (\d+ GB|Unlimited) (?:monthly )?bandwidth (\d+|Unlimited) domains? (\d+|Unlimited) email/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "PHP", url: `${BASE}webhosting.html`,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), note: "Yearly price." },
      specs: { websites: many(m[5]), storageGB: num(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: /Unlimited/.test(m[4]) ? "unmetered" : num(m[4]), emailAccounts: many(m[6]) },
      features: ["email", "cpanel", "daily-backups"], locations: PH,
    });
  }
  const reseller = toText(await fetchPage(`${BASE}resellerhosting.html`));
  for (const m of reseller.matchAll(/(Starter|Basic|Advance|Professional) US \$\d+\/MONTH PH ([\d,]+)\/MONTH GET THIS PLAN WHM\/Cpanel (\d+|Unlimited) Domains (\d+)G Disk Space (\d+)GB Bandwidth/g)) {
    plans.push({
      name: `Reseller ${m[1]}`, category: "reseller", currency: "PHP", url: `${BASE}resellerhosting.html`,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), note: "Monthly price." },
      specs: { websites: many(m[3]), accounts: null, storageGB: num(m[4]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[5]), emailAccounts: null },
      features: ["cpanel"], locations: PH,
    });
  }
  const vps = toText(await fetchPage(`${BASE}virtualserver.html`));
  for (const m of vps.matchAll(/(VPS\d) \$(\d+)\/MONTH ORDER NOW (\d+) Virtual CPUs (\d+) GB Memory (\d+) GB Disk Space (\d+) GB Bandwidth (\d+) Mbps/g)) {
    plans.push({
      name: m[1], category: "vps", currency: "USD", url: `${BASE}virtualserver.html`,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), note: `Monthly price (priced in USD); ${m[7]} Mbps port, daily backup.` },
      specs: { websites: null, storageGB: num(m[5]), storageType: null, ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]), emailAccounts: null },
      features: ["ssh", "root-access", "daily-backups"], locations: PH,
    });
  }
  const dedicated = toText(await fetchPage(`${BASE}dedicatedserver.html`));
  for (const m of dedicated.matchAll(/(Supermicro \d+) \$(\d+)\/MONTH ORDER NOW CPU: (Xeon [\w-]+) (\d+)GB DDR\d RAM (\d+GB \w+) Disk (\d+)Mbps/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[3], ram: m[4], disks: m[5] });
    plans.push({
      name: `${m[1]} ${m[3]}`, category: "dedicated", currency: "USD", url: `${BASE}dedicatedserver.html`,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), note: `Monthly price (priced in USD); ${m[6]} Mbps shared bandwidth.` },
      specs, features, locations: PH,
    });
  }
  return plans;
}
