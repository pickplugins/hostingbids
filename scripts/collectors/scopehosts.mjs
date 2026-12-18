import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Indian host. Shared shows monthly, yearly and 3-year prices; the yearly one is used: "SH-Mini A simple start for smaller sites
// $3.20 /mo Monthly equivalent · billed annually Websites 2 websites SSD storage 5 GB Bandwidth 100 GB". KVM VPS in the Netherlands:
// "Mini More room for your website $5.45 $6.41 /month Monthly equivalent · billed annually Billed monthly CPU 1 vCore Memory 2 GB DDR4
// NVMe SSD 40 GB Port speed 300 Mbps Traffic Unmetered*" (the first price is the yearly rate). Renewal isn't stated.
const BASE = "https://scopehosts.com/";
const unl = (v) => /Unlimited/.test(v);

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}web-hosting/shared-hosting/`));
  for (const m of shared.matchAll(/(SH-\w+) [A-Z][^$]{0,50}\$([\d.]+) \/mo Monthly equivalent · billed annually Websites (\d+|Unlimited\*)(?: websites?)? SSD storage (\d+ GB|Unlimited\*) Bandwidth ([\d,]+ GB|Unlimited\*)/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "USD", url: `${BASE}web-hosting/shared-hosting/`,
      price: { ...termPrice({ total: Number(m[2]) * 12, months: 12 }), renewalMonthly: null, note: `Yearly rate; renewal not stated.${unl(m[4]) ? " Disk space advertised as unlimited (fair use)." : ""}` },
      specs: { websites: unl(m[3]) ? "unlimited" : num(m[3]), storageGB: unl(m[4]) ? null : num(m[4].replace(" GB", "")), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: unl(m[5]) ? "unmetered" : num(m[5].replace(" GB", "")), emailAccounts: null },
      features: ["cpanel"], locations: [],
    });
  }
  const vps = toText(await fetchPage(`${BASE}vps-hosting/buy-vps-server/`));
  for (const m of vps.matchAll(/(?<=Netherlands |Featured plan )(Micro|Mini|Value|Essential|Professional|Enterprise|Elite) [A-Z][^$]{0,50}\$([\d.]+)(?: \$[\d.]+)? \/month Monthly equivalent · billed annually (?:Billed monthly )?CPU (\d+) vCores? Memory (\d+) (MB|GB) DDR4 NVMe SSD (\d+) GB Port speed ([\d.]+ [MG]bps) Traffic (\d+ TB|Unmetered\*)/g)) {
    plans.push({
      name: `KVM VPS NL-${m[1]}`, category: "vps", currency: "USD", url: `${BASE}vps-hosting/buy-vps-server/`,
      price: { ...termPrice({ total: Number(m[2]) * 12, months: 12 }), renewalMonthly: null, note: `Yearly rate; Netherlands; ${m[7]} port; renewal not stated.` },
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[4]) / (m[5] === "MB" ? 1024 : 1), vcpu: num(m[3]), bandwidthGB: /TB/.test(m[8]) ? num(m[8].replace(" TB", "")) * 1000 : "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["NL"],
    });
  }
  return plans;
}
