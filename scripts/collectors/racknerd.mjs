import { dedicatedSpecs, fetchPage, firstNum, num, termPrice, toText, uniqueNames } from "../lib/html.mjs";

// USD. RackNerd (Los Angeles). Prices are monthly, month to month (yearly prepay is offered at checkout), except the smallest KVM VPS,
// which is sold by the year. Shared/reseller cards: "Shared - 30 GB Perfect for entry-level websites. $5.59/month 30 GB SSD Disk Space
// 2 TB Monthly Transfer"; VPS tables: "1 GB RAM 2 vCore 50 GB RAID-10 SSD 1 TB @ 1Gbps 1 Free IP $17.99 /month"; dedicated table:
// "Intel Xeon E3-1270 v3 2x 1 TB SSD 32 GB RAM 35 TB @ 1Gbps 5 IPs See Order Form $169 /month".
const BASE = "https://www.racknerd.com/";
const tb = (n, unit) => (unit === "TB" ? num(n) * 1000 : num(n));

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  for (const [path, category] of [["shared-hosting", "shared"], ["reseller-hosting", "reseller"]]) {
    const text = await page(path);
    const re = category === "shared"
      ? /(Shared - \d+ GB) [^$]{0,60}\$([\d.]+)\/month (\d+) GB SSD Disk Space (\d+ TB|Unlimited) Monthly Transfer/g
      : /(Reseller - \d+ GB) Create up to (\d+) hosting accounts\. \$([\d.]+)\/month (\d+) GB SSD Disk Space (\d+ TB|Unlimited) Monthly Transfer/g;
    for (const m of text.matchAll(re)) {
      const [price, disk, transfer] = category === "shared" ? [m[2], m[3], m[4]] : [m[3], m[4], m[5]];
      plans.push({
        name: m[1].replace(" - ", " "), category, currency: "USD", url: BASE + path,
        price: { ...termPrice({ total: Number(price), months: 1 }), note: "Monthly price, no contract." },
        specs: {
          websites: category === "shared" ? "unlimited" : null, ...(category === "reseller" ? { accounts: num(m[2]) } : {}),
          storageGB: num(disk), storageType: "SSD", ramGB: null, vcpu: null,
          bandwidthGB: transfer === "Unlimited" ? "unmetered" : firstNum(transfer) * 1000, emailAccounts: null,
        },
        features: ["free-ssl", "cpanel", "daily-backups", "free-migration", "litespeed"], locations: ["US", "DE", "FR", "SG"],
      });
    }
  }

  for (const [path, label, type, locations] of [
    ["kvm-vps", "KVM VPS", "SSD", ["US", "CA", "NL", "FR", "IE"]],
    ["windows-vps", "Windows VPS", "NVMe", ["US"]],
  ]) {
    const text = await page(path);
    for (const m of text.matchAll(/(\d+ (?:GB|MB)) RAM (\d+) vCores? (\d+) GB (?:RAID-10 SSD|NVMe SSD) (\d+) (GB|TB) @ 1Gbps 1 Free IP \$([\d.]+) \/(month|year)/g)) {
      const yearly = m[7] === "year";
      plans.push({
        name: `${label} ${m[1]}`, category: "vps", currency: "USD", url: BASE + path,
        price: { ...termPrice({ total: Number(m[6]), months: yearly ? 12 : 1 }), note: yearly ? "Yearly price." : "Monthly price, no contract." },
        specs: {
          websites: null, storageGB: num(m[3]), storageType: type, ramGB: m[1].endsWith("MB") ? num(m[1].split(" ")[0]) / 1024 : num(m[1].split(" ")[0]),
          vcpu: num(m[2]), bandwidthGB: tb(m[4], m[5]), emailAccounts: null,
        },
        features: ["ssh", "root-access"], locations: path === "windows-vps" ? [] : locations,
      });
    }
  }

  const dedi = await page("dedicated-servers");
  for (const m of dedi.matchAll(/((?:Dual )?Intel Xeon [\w-]+(?: v\d)?) ((?:\d+x )?[\d.]+ [GT]B (?:SSD|HDD|NVMe)(?: \+ (?:\d+x )?[\d.]+ [GT]B (?:SSD|HDD))?) (\d+) GB RAM (\d+) TB @ 1Gbps \d+ IPs [^$]{0,40}\$([\d.]+) \/month/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[1], ram: m[3], disks: m[2], bandwidthGB: num(m[4]) * 1000 });
    const extra = m[2].match(/\+ (?:(\d+)x )?([\d.]+) ([GT]B)/);
    // "1 TB SSD + 3 TB HDD": readDisks reads only the first disk.
    if (extra) specs.storageGB += Math.round((extra[1] ? Number(extra[1]) : 1) * tb(extra[2], extra[3]));
    plans.push({
      name: m[1], category: "dedicated", currency: "USD", url: BASE + "dedicated-servers",
      price: { ...termPrice({ total: Number(m[5]), months: 1 }), note: "Monthly price; the order form sets the datacenter." },
      specs, features: [...features, "ssh"], locations: [],
    });
  }
  return uniqueNames(plans);
}
