import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// CAD (the site has separate *_usd.html pages for US dollars). Canaca. SSD hosting cards show the 12-month rate ("PLAN 1 $10.95 per
// month SSD RAID Storage 10GB Monthly Bandwidth 500GB"), and a table gives month-to-month and 6-month rates too; the 12-month rate
// is used. VPS: "RAM 2 GB HDD 35 GB SSD Virtual CPU's 2 PRICE / pm $49.95"; dedicated: "PLAN 1 $179.95 per month Threadripper
// 1900X 8-Core /16 Threads 3.8 GHz 16GB Memory 15TB Bandwidth 2 x 4TB HDD or 2 x 128GB SSD", both monthly.
const BASE = "https://canaca.com/";

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const ssd = await page("ssd_hosting.html");
  const monthToMonth = ssd.match(/Month to Month ((?:\$[\d.]+ \/ mo\. ?){3})/)?.[1].match(/[\d.]+/g) ?? [];
  [...ssd.matchAll(/PLAN (\d) \$([\d.]+) per month SSD RAID Storage (\d+)GB Monthly Bandwidth (\d+)GB/g)].forEach((m, i) => {
    plans.push({
      name: `SSD Plan ${m[1]}`, category: "shared", currency: "CAD", url: BASE + "ssd_hosting.html",
      price: {
        ...termPrice({ total: Number(m[2]) * 12, months: 12 }),
        note: `12-month term rate${monthToMonth[i] ? `; month to month it is C$${monthToMonth[i]}` : ""}.`,
      },
      specs: { websites: "unlimited", storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: "unlimited" },
      features: ["free-domain", "email", "ssh"], locations: ["CA"],
    });
  });

  const vps = await page("vps_hosting.html");
  [...vps.matchAll(/RAM (\d+) GB HDD (\d+) GB SSD Virtual CPU's (\d+) PRICE \/ pm \$([\d.]+)/g)].forEach((m, i) => {
    plans.push({
      name: `VPS Plan ${i + 1}`, category: "vps", currency: "CAD", url: BASE + "vps_hosting.html",
      price: { ...termPrice({ total: Number(m[4]), months: 1 }), note: "Monthly price; cPanel/WHM is an optional add-on." },
      specs: { websites: null, storageGB: num(m[2]), storageType: "SSD", ramGB: num(m[1]), vcpu: num(m[3]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["CA"],
    });
  });

  const dedi = await page("dedicated_servers.html");
  for (const m of dedi.matchAll(/PLAN (\d) \$([\d.]+) per month (Threadripper \w+) (\d+)-Core \/(\d+) Threads [\d.]+ GHz (\d+)GB Memory (\d+)TB Bandwidth (\d+ x \d+TB HDD)/g)) {
    const { specs, features } = dedicatedSpecs({ model: `AMD Ryzen ${m[3]}`, cores: m[4], threads: m[5], ram: m[6], disks: m[8].replace("TB", " TB"), bandwidthGB: num(m[7]) * 1000 });
    plans.push({
      name: `Dedicated Plan ${m[1]}`, category: "dedicated", currency: "CAD", url: BASE + "dedicated_servers.html",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: "Monthly price; HDD or SSD drives (HDD shown)." },
      specs, features, locations: ["CA"],
    });
  }
  return plans;
}
