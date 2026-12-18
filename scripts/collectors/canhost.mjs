import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// CAD, monthly. CanHost runs its own data facility in Canada. Cards read "$ 12/CAD Monthly LEVEL 1 - CPANEL cPanel Control Panel 25 GB
// Disk Space 10 E-mail Accounts 10 MySQL Database 10 domains"; reseller "$ 54/CAD Monthly RESELLER 30 30 GB Storage 300 GB Transfer 30
// cPanel accounts"; VPS "$ 15/CAD Monthly VPS EXPRESS 1 Linux VPS w/ 2 vCPU 40GB of Disk Space 4 GB of RAM ... 500 Mbps unmetered";
// dedicated "$ 380/CAD Monthly CANHOST 100 DEDICATED Xeon(R) Gold 6136 12 Core, 24 Thread 6x 8GB DDR4 RAM (48 GB) ... 2 x 250GB SSD",
// listed under a Linux tab and again, dearer, under a Windows tab. The WordPress/DotClear/Open Blog cards are Level 1 with an app
// preinstalled and are left out.
const BASE = "https://www.canhost.ca/";
const NOTE = "Monthly price.";
const monthly = (v) => ({ ...termPrice({ total: Number(v), months: 1 }), note: NOTE });

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const web = await page("web-hosting/");
  for (const m of web.matchAll(/\$ ([\d.]+)\/CAD Monthly LEVEL (\d) - CPANEL cPanel Control Panel (\d+) GB Disk Space (\d+) E-mail Accounts \d+ MySQL Databases? (\d+) domains/g)) {
    plans.push({
      name: `Level ${m[2]}`, category: "shared", currency: "CAD", url: BASE + "web-hosting/", price: monthly(m[1]),
      specs: { websites: num(m[5]), storageGB: num(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: num(m[4]) },
      features: ["free-ssl", "email", "cpanel"], locations: ["CA"],
    });
  }

  const reseller = await page("reseller-hosting/");
  for (const m of reseller.matchAll(/\$ ([\d.]+)\/CAD Monthly RESELLER (\d+) (\d+) GB Storage (\d+) GB Transfer (\d+) cPanel accounts/g)) {
    plans.push({
      name: `Reseller ${m[2]}`, category: "reseller", currency: "CAD", url: BASE + "reseller-hosting/", price: monthly(m[1]),
      specs: { websites: null, accounts: num(m[5]), storageGB: num(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: null },
      features: ["free-ssl", "email", "cpanel"], locations: ["CA"],
    });
  }

  const vps = await page("vps-hosting/");
  for (const m of vps.matchAll(/\$ ([\d.]+)\/CAD Monthly VPS EXPRESS (\d) Linux VPS w\/ (\d+) vCPU (\d+) ?GB of Disk Space (\d+) GB of RAM/g)) {
    plans.push({
      name: `VPS Express ${m[2]}`, category: "vps", currency: "CAD", url: BASE + "vps-hosting/", price: monthly(m[1]),
      specs: { websites: null, storageGB: num(m[4]), storageType: null, ramGB: num(m[5]), vcpu: num(m[3]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["CA"],
    });
  }

  // The Linux tab comes first, then the Windows tab with the same servers.
  const dedi = await page("dedicated-hosting/");
  const seen = new Set();
  for (const m of dedi.matchAll(/\$ ([\d.]+)\/CAD Monthly CANHOST (\d+) DEDICATED (2x )?(Xeon\(R\) [\w ]+?) (\d+) Core, (\d+) Thread .*?\((\d+) GB\).*?(\d+ x \d+ ?(?:GB|TB) (?:SSD|HDD|NVMe))/g)) {
    const os = seen.has(m[2]) ? "Windows" : "Linux";
    seen.add(m[2]);
    const cpus = m[3] ? 2 : 1;
    const { specs, features } = dedicatedSpecs({
      model: `${m[3] ? "Dual " : ""}Intel ${m[4].replace("(R)", "")}`, cores: Number(m[5]) * cpus, threads: Number(m[6]) * cpus, ram: m[7], disks: m[8].replace(/(\d+ ?)(GB|TB)/, "$1 $2"),
    });
    plans.push({
      name: `CanHost ${m[2]} ${os}`, category: "dedicated", currency: "CAD", url: BASE + "dedicated-hosting/", price: monthly(m[1]),
      specs, features: [...features, ...(os === "Windows" ? ["windows"] : [])], locations: ["CA"],
    });
  }
  return plans;
}
