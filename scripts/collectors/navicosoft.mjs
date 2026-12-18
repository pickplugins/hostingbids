import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Navicosoft (Lahore and London). Shared: "Diamond $3.33 / mo* Renews at: $3.33/mo* Order Now Free Domain Name 4 GB Web Space
// 80 GB Data Transfer 10 Email Addresses 3 MYSQL DATABASES 512 MB RAM"; the billing term isn't stated. VPS: "v1 $5.99 / mo* 3% Off
// $5.81 / mo* Renews at: $5.99/mo* Order Now Cpu 1 vCore Ram 512 MB Disk Space 10 GB Bandwidth 500 GB @ 1 Gbps", available in many
// locations; the list price is used (the 3% is a coupon).
const BASE = "https://navicosoft.com/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}linux-shared-hosting/`));
  for (const m of shared.matchAll(/(\w+) \$([\d.]+) \/ mo\* Renews at: \$([\d.]+)\/mo\* Order Now Free Domain Name (\d+) G[Bb] (?:Web Space|Disk) &? ?(\d+) ?(GB|Tb) (?:Data )?Transfer (?:FREE LSWS Manager )?(\d+|Unlimited) Email Addresses (?:\d+|Unlimited) MYSQL DATABASES (\d+) (MB|GB) RAM/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "USD", url: `${BASE}linux-shared-hosting/`,
      price: { ...termPrice({ total: Number(m[2]), months: 1, renewalTotal: Number(m[3]), renewalMonths: 1 }), note: "Monthly rate; billing term not stated." },
      specs: { websites: null, storageGB: num(m[4]), storageType: null, ramGB: Math.round((num(m[8]) / (m[9] === "MB" ? 1024 : 1)) * 100) / 100, vcpu: null, bandwidthGB: num(m[5]) * (m[6] === "Tb" ? 1000 : 1), emailAccounts: m[7] === "Unlimited" ? "unlimited" : num(m[7]) },
      features: ["free-domain", "email", "cpanel"], locations: [],
    });
  }
  const vps = toText(await fetchPage(`${BASE}vps-hosting/`));
  for (const m of vps.matchAll(/\b(v\d) \$([\d.]+) \/ mo\* \d+% Off \$[\d.]+ \/ mo\* Renews at: \$([\d.]+)\/mo\* Order Now Cpu (\d+) vCore Ram (\d+) (MB|GB) Disk Space (\d+) GB Bandwidth ([\d.]+) (GB|TB)/g)) {
    plans.push({
      name: `VPS ${m[1]}`, category: "vps", currency: "USD", url: `${BASE}vps-hosting/`,
      price: { ...termPrice({ total: Number(m[2]), months: 1, renewalTotal: Number(m[3]), renewalMonths: 1 }), note: "Monthly price; many data centre locations." },
      specs: { websites: null, storageGB: num(m[7]), storageType: null, ramGB: num(m[5]) / (m[6] === "MB" ? 1024 : 1), vcpu: num(m[4]), bandwidthGB: Number(m[8]) * (m[9] === "TB" ? 1000 : 1), emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  }
  return plans;
}
