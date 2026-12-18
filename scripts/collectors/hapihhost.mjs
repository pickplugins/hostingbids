import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// INR. Indian host. Self-managed KVM VPS in India, monthly, renews at the same price: "Linux VPS SM-LX-01 For small websites and
// testing. 1 vCPU Core 512 MB RAM 10 GB NVMe SSD 1 TB Bandwidth LINUX OS 1 IP Address India Location ... ₹144.00 /mo". Dedicated
// servers in India list every term: "Star 101 E3-1230v3 3.40 GHz 4 cores / 8 threads 32GB DDR3 2x480GB 10TB / 1Gbps ₹6,750 /Mo 12
// Months ₹6,750/m 6 Months ₹7,750/m 1 Months ₹8,750/m"; the 12-month rate is used. Disk type isn't stated.
const BASE = "https://www.hapihhost.in/";

export default async function collect() {
  const plans = [];
  const vps = toText(await fetchPage(`${BASE}vps-hosting/self-managed-vps-hosting/`));
  const seen = new Set();
  for (const m of vps.matchAll(/Linux VPS (SM-LX-\d+) .{0,60}? (\d+) vCPU(?: Cores?)? (\d+) (MB|GB) RAM (\d+) GB NVMe SSD (\d+) TB Bandwidth .{0,140}?₹([\d,]+)\.\d\d \/mo/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: `VPS ${m[1]}`, category: "vps", currency: "INR", url: `${BASE}vps-hosting/self-managed-vps-hosting/`,
      price: { ...termPrice({ total: num(m[7]), months: 1 }), note: "Monthly price, self-managed; renews at the same price." },
      specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[3]) / (m[4] === "MB" ? 1024 : 1), vcpu: num(m[2]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["IN"],
    });
  }
  const dedicated = toText(await fetchPage(`${BASE}dedicated-servers/dedicated-server-india/`));
  for (const m of dedicated.matchAll(/(Star \d+) ((?:Dual )?(?:EPYC \d+\w*|[\w-]+(?: v\d(?:\/v\d)?)?)) [\d.]+ GHz (\d+) cores \/ (\d+) threads (\d+)GB DDR\d (\d+)(?:x| )([\d.]+(?:GB|TB)) (\d+)TB \/ 1Gbps ₹[\d,]+ \/Mo 12 Months ₹([\d,]+)\/m .{0,40}?1 Months ₹([\d,]+)\/m/g)) {
    const dual = m[2].startsWith("Dual ") ? "Dual " : "";
    const chip = m[2].replace(/^Dual /, "");
    const model = `${dual}${/^EPYC/.test(chip) ? "AMD" : "Intel Xeon"} ${chip}`;
    const { specs, features } = dedicatedSpecs({ model, cores: m[3], threads: m[4], ram: m[5], disks: `${m[6]} x ${m[7].replace(/(GB|TB)/, " $1")}`, bandwidthGB: num(m[8]) * 1000 });
    plans.push({
      name: `${m[1]} ${m[2]}`, category: "dedicated", currency: "INR", url: `${BASE}dedicated-servers/dedicated-server-india/`,
      price: { ...termPrice({ total: num(m[9]) * 12, months: 12, list: num(m[10]) }), note: `12-month rate (₹${m[10]}/mo paying monthly); disk type not stated.` },
      specs, features, locations: ["IN"],
    });
  }
  return plans;
}
