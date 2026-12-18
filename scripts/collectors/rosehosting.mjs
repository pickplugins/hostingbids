import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. RoseHosting (St. Louis, Missouri), fully managed. Each page shows monthly prices first and then the yearly ones (marked "*");
// we take the monthly ones, which the page says never change on renewal. VPS: "NVME 4 vps $ 64 .99 /mo 3 Dedicated Xeon Cores 4 GB
// DDR5 ECC RAM 80 GB PCIe4 NVMe Disk"; shared: "SHARED Solo $ 7 .99 /mo 1 Website + 1 Staging Unlimited Visits 3 Email Account 10 GB";
// dedicated: "1/4 server $ 299 .99 /mo NO PRICE CHANGE ON RENEWAL Latest Generation Xeon 14 Dedicated CPU Cores 24 GB RAM 500 GB PCIe4
// NVMe". Everything is hosted in St. Louis.
const BASE = "https://www.rosehosting.com/";
const NOTE = "Monthly price; the page says it doesn't change on renewal.";
const first = (plans) => plans.filter((p, i) => plans.findIndex((q) => q.name === p.name) === i);

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const wp = await page("wordpress-hosting/");
  for (const m of wp.matchAll(/SHARED (\w+) \$ (\d+) \.(\d+) \/mo (\d+) Websites? \+ \d+ Staging Unlimited Visits (\d+) Email Accounts? (\d+) GB PCIe4 NVMe Disk/g)) {
    plans.push({
      name: `Shared ${m[1]}`, category: "shared", currency: "USD", url: BASE + "wordpress-hosting/",
      price: { ...termPrice({ total: Number(`${m[2]}.${m[3]}`), months: 1 }), note: NOTE },
      specs: { websites: num(m[4]), storageGB: num(m[6]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: num(m[5]) },
      features: ["free-ssl", "email", "cpanel", "managed", "free-migration"], locations: ["US"],
    });
  }

  const vps = await page("linux-vps-hosting/");
  for (const m of vps.matchAll(/NVME (\d+) vps \$ (\d+) \.(\d+) \/mo (\d+) Dedicated Xeon Cores (\d+) GB DDR5 ECC RAM (\d+) GB PCIe4 NVMe Disk/g)) {
    plans.push({
      name: `NVMe ${m[1]} VPS`, category: "vps", currency: "USD", url: BASE + "linux-vps-hosting/",
      price: { ...termPrice({ total: Number(`${m[2]}.${m[3]}`), months: 1 }), note: NOTE },
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access", "managed", "weekly-backups"], locations: ["US"],
    });
  }

  const dedi = await page("dedicated-servers/");
  for (const m of dedi.matchAll(/((?:\d\/\d )?server|the beast(?: \d)?) \$ (\d+) \.(\d+) \/mo NO PRICE CHANGE ON RENEWAL Latest Generation Xeon (\d+) Dedicated CPU Cores (\d+) GB RAM (\d+) GB PCIe4 NVMe/g)) {
    const { specs, features } = dedicatedSpecs({ model: "Intel Xeon (latest generation)", cores: m[4], ram: m[5], disks: `${m[6]} GB NVMe` });
    const name = m[1].replace(/^the beast/, "The Beast").replace(/^(\d\/\d )?server$/, (_, f) => (f ? `${f}Server` : "Full Server"));
    plans.push({
      name, category: "dedicated", currency: "USD", url: BASE + "dedicated-servers/",
      price: { ...termPrice({ total: Number(`${m[2]}.${m[3]}`), months: 1 }), note: `${NOTE} Fractions are dedicated shares of one server.` },
      specs: { ...specs, bandwidthGB: "unmetered" }, features: [...features, "ssh", "managed", "daily-backups"], locations: ["US"],
    });
  }
  return first(plans);
}
