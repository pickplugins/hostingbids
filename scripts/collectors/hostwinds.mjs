import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Hostwinds (Seattle). VPS tables, monthly: unmanaged "CPU 1 CPU RAM 1 GB Storage 30 GB Bandwidth 1 TB Price $ 4.99/mo"; managed
// "CPU 1 CPU RAM 1 GB Storage 30 GB Bandwidth 1 TB Price $ 10.99/mo $ 7.14/mo" (a discounted rate after the regular one; renewal isn't
// stated). Shared: "Basic Starting at $ 6.99/mo Unlimited Bandwidth Unlimited Disk Space 1 Domain". Data centres in Seattle, Dallas and
// Amsterdam.
const BASE = "https://www.hostwinds.com/";
const ROW = /CPU (\d+) CPU RAM (\d+) GB Storage (\d+) GB Bandwidth (\d+) TB Price \$ ([\d.]+)\/mo(?: \$ ([\d.]+)\/mo)?/g;

export default async function collect() {
  const plans = [];
  for (const [path, managed] of [["vps/unmanaged-linux", false], ["vps/linux", true]]) {
    const text = toText(await fetchPage(BASE + path));
    for (const m of text.matchAll(ROW)) {
      const sale = m[6] ? Number(m[6]) : null;
      plans.push({
        name: `${managed ? "Managed" : "Unmanaged"} Linux VPS ${m[2]} GB`, category: "vps", currency: "USD", url: BASE + path,
        price: sale
          ? { ...termPrice({ total: sale, months: 1, list: Number(m[5]) }), renewalMonthly: null, note: `Discounted monthly rate ($${m[5]}/mo regular); renewal not stated.` }
          : { ...termPrice({ total: Number(m[5]), months: 1 }), note: "Monthly price." },
        specs: { websites: null, storageGB: num(m[3]), storageType: "SSD", ramGB: num(m[2]), vcpu: num(m[1]), bandwidthGB: num(m[4]) * 1000, emailAccounts: null },
        features: ["ssh", "root-access", "daily-backups", ...(managed ? ["managed"] : [])], locations: [],
      });
    }
  }
  const shared = toText(await fetchPage(`${BASE}hosting/shared`));
  const seen = new Set();
  for (const m of shared.matchAll(/(Basic|Advanced|Ultimate) Starting at \$ ([\d.]+)\/mo Unlimited Bandwidth Unlimited Disk Space (\d+|Unlimited) Domains?/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: m[1], category: "shared", currency: "USD", url: `${BASE}hosting/shared`,
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), renewalMonthly: null, note: "\"Starting at\" monthly rate (billing term not stated); disk space advertised as unlimited." },
      specs: { websites: m[3] === "Unlimited" ? "unlimited" : num(m[3]), storageGB: null, storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "email", "cpanel", "daily-backups", "free-migration"], locations: [],
    });
  }
  return plans;
}
