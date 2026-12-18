import { dedicatedSpecs, fetchPage, firstNum, num, termPrice, toText } from "../lib/html.mjs";

// USD. Liquid Web (Lansing, Michigan). VPS cards, monthly: "4 GB RAM $18/mo Buy now Self or fully managed 2 vCPU 4 GB RAM 80 GB SSD 3
// TB bandwidth". The page says these are promotions for new accounts; the regular price isn't stated. Data centres in the US and Europe.
// Managed dedicated: a filterable table whose rows carry hidden subscription_length / operating_system inputs; we take the monthly Linux
// rows ("Intel 6226R | 16 @ 2.9 GHz | 2x 960 GB SSD | RAID-1 | 64 GB | 10 TB | $167.50/mo | 50% off 2 mos"). A "50% off 2 mos" price
// is half the regular monthly rate for the first two months. The featured cards above the table add models that the table lacks, at a
// 2-year rate: "Intel Xeon E-2134 $163.25/mo Save 15% off 2 years . Buy now Fully managed 4 @ 3.5 GHz 16 GB memory 480 GB SSD ... 10 TB
// Bandwidth".
const URL_ = "https://www.liquidweb.com/vps-hosting/";
const DEDI = "https://www.liquidweb.com/dedicated-server-hosting/";
const DEDI_FEATURES = ["ssh", "managed", "cpanel"];

async function dedicated() {
  const html = await fetchPage(DEDI);
  const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const plans = [];
  for (const row of html.matchAll(/<tr class="row-\d+">([\s\S]*?)<\/tr>/g)) {
    const c = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1]);
    const field = (n) => c[0]?.match(new RegExp(`name="${n}" value="([^"]*)"`))?.[1];
    if (c.length < 7 || field("subscription_length") !== "monthly" || field("operating_system") !== "linux") continue;
    const model = text(c[0].split("<br")[0]);
    const cores = text(c[1]).match(/^(\d+) @/)?.[1];
    const price = text(c[5]).match(/\$([\d,.]+)\/mo/)?.[1];
    if (!cores || !price) continue;
    const promo = /50% off 2 mos/.test(text(c[6]));
    const { specs, features } = dedicatedSpecs({ model: model.replace(/^Intel (.+?)( Dual)?$/, (_, m, d) => `${d ? "Dual " : ""}Intel Xeon ${m}`), cores, ram: firstNum(text(c[3])), disks: text(c[2]), bandwidthGB: firstNum(text(c[4])) * 1000 });
    plans.push({
      name: `Dedicated ${model.replace(/^Intel /, "")}`, category: "dedicated", currency: "USD", url: DEDI,
      price: promo
        ? { ...termPrice({ total: num(price), months: 1, renewalTotal: num(price) * 2 }), note: "Half price for the first two months, then the regular monthly rate; fully managed, Linux." }
        : { ...termPrice({ total: num(price), months: 1 }), note: "Monthly price; fully managed, Linux." },
      specs, features: [...features, ...DEDI_FEATURES], locations: [],
    });
  }
  const page = toText(html);
  for (const m of page.matchAll(/Intel Xeon ([\w-]+)(?: Single)? \$([\d,.]+)\/mo Save 15% off 2 years \. Buy now Fully managed (\d+) @ [\d.]+ GHz (\d+) GB memory (\d+ GB (?:SSD|NVMe)(?: RAID-1)?) .{0,40}?(\d+) TB Bandwidth/g)) {
    if (plans.some((p) => p.name.includes(m[1]))) continue;
    const { specs, features } = dedicatedSpecs({ model: `Intel Xeon ${m[1]}`, cores: m[3], ram: m[4], disks: m[5], bandwidthGB: num(m[6]) * 1000 });
    plans.push({
      name: `Dedicated ${m[1]}`, category: "dedicated", currency: "USD", url: DEDI,
      price: { ...termPrice({ total: num(m[2]) * 24, months: 24 }), note: "Monthly rate with the 15% two-year discount, billed over 2 years; fully managed with cPanel." },
      specs, features: [...features, ...DEDI_FEATURES], locations: [],
    });
  }
  return plans;
}

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const seen = new Set();
  const plans = [];
  for (const m of text.matchAll(/(\d+) GB RAM \$([\d.]+)\/mo Buy now Self or fully managed (\d+) vCPU \d+ GB RAM (\d+) GB SSD (\d+) TB bandwidth/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: `VPS ${m[1]} GB`, category: "vps", currency: "USD", url: URL_,
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly promotional price for new accounts; regular price not stated. Self or fully managed." },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[1]), vcpu: num(m[3]), bandwidthGB: num(m[5]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  }
  return [...plans, ...(await dedicated())];
}
