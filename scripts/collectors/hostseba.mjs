import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs, dedicatedSpecs, uniqueNames, resellerSpecs } from "../lib/html.mjs";

// "Basic Save 83% ৳5795 ৳ 831 / 1st year Ideal for ... Order Now Renews at ৳ 1845/ per year 5 GB NVMe Storage ..."
const PAGES = [
  { url: "https://hostseba.com/usa-hosting.php", category: "shared", locations: ["US"] },
  { url: "https://hostseba.com/bdix-hosting.php", category: "bdix", locations: ["BD"] },
];
const PLAN = /(\S+) Save \d+% ৳ ?([\d,]+) ৳ ?([\d,]+) \/ 1st year .{0,160}?Renews at ৳ ?([\d,]+)\/ per year/g;

async function collectHosting() {
  const plans = [];

  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const cards = [...text.matchAll(PLAN)];
    const seen = new Set();

    cards.forEach((m, i) => {
      if (seen.has(m[1])) return;
      seen.add(m[1]);
      const end = i + 1 < cards.length ? cards[i + 1].index : m.index + 4000;
      const { specs, features } = readSpecs(text.slice(m.index + m[0].length, end));

      plans.push({
        name: m[1],
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[3]), months: 12, renewalTotal: num(m[4]), list: Math.round((num(m[2]) / 12) * 100) / 100 }),
        specs,
        features,
        locations: page.locations,
      });
    });
  }
  return plans;
}

// VPS: "BDIX Entry Save 33.31% ৳ 1722 ৳ 1148 / monthly ... Renews at ৳ 1148/ monthly 1 CPU Core 2 GB RAM Limit 20 GB NVMe Storage ..."
const VPS_PAGES = [
  { url: "https://hostseba.com/bdix-vps.php", locations: ["BD"] },
  { url: "https://hostseba.com/usa-vps.php", locations: ["US"] },
];
const VPS_PLAN = /((?:BDIX|USA) \w+) Save [\d.]+% ৳ ?([\d,]+) ৳ ?([\d,]+) \/ monthly .{0,160}?Renews at ৳ ?([\d,]+)\/ monthly/g;

async function collectVps() {
  const plans = [];
  for (const page of VPS_PAGES) {
    const text = toText(await fetchPage(page.url));
    const cards = [...text.matchAll(VPS_PLAN)];
    const seen = new Set();
    cards.forEach((v, i) => {
      if (seen.has(v[1])) return;
      seen.add(v[1]);
      const end = i + 1 < cards.length ? cards[i + 1].index : v.index + 1500;
      const body = text.slice(v.index + v[0].length, end);
      const { specs, features } = vpsSpecs({ body });
      plans.push({
        name: v[1] + " VPS",
        category: "vps",
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(v[3]), months: 1, renewalTotal: num(v[4]), list: num(v[2]) }),
        specs,
        features,
        locations: page.locations,
      });
    });
  }
  return plans;
}

// Dedicated: monthly BDT rows read "Xeon E5-1650v3 6 Cores - 3.5 GHz Speed 6 Cores - 3.5 GHz
// RAM 16 GB DDR4 ECC Storage 2x 500GB SSD Price ৳ 16605 /mo Order Now". The heading's core
// count is sometimes copied from another row, so the one after "Speed" is used. The
// "Mysterious CPU" plan (unnamed CPU, RAM as a range) is left out.
const DEDICATED_PAGES = [
  { url: "https://hostseba.com/bdix-dedicated-server.php", locations: ["BD"], prefix: "BDIX " },
  { url: "https://hostseba.com/usa-dedicated-server.php", locations: ["US"], prefix: "USA " },
];
const DEDICATED_ROW =
  /((?:Dual )?Xeon [\w-]+) [^৳$]*?Speed (\d+) Cores - [\d.]+ GHz RAM (\d+) GB [\w ]*?Storage (\d+ ?x ?\d+ ?[GT]B \w+|\d+ ?[GT]B \w+) Price ৳ ?([\d,]+) \/mo/g;

async function collectDedicated() {
  const plans = [];
  for (const page of DEDICATED_PAGES) {
    for (const m of toText(await fetchPage(page.url)).matchAll(DEDICATED_ROW)) {
      const { specs, features } = dedicatedSpecs({ model: "Intel " + m[1], cores: m[2], ram: m[3], disks: m[4] });
      plans.push({
        name: page.prefix + m[1],
        category: "dedicated",
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[5]), months: 1 }),
        specs,
        features,
        locations: page.locations,
      });
    }
  }
  return uniqueNames(plans);
}

// Reseller: "Reseller Entry Save 55% ৳ 9225 ৳ 4151 / 1st year ... Renews at ৳ 9225 per year 20 GB NVMe
// Storage 600 GB Bandwidth 20 cPanel Accounts 1 GB RAM Per cPanel 1 Core CPU Per cPanel ..."
const RESELLER_PAGES = [
  { url: "https://hostseba.com/bdix-reseller-hosting.php", prefix: "BDIX", locations: ["BD"] },
  { url: "https://hostseba.com/usa-reseller-hosting.php", prefix: "USA", locations: ["US"] },
];
const RESELLER = /Reseller (\w+) Save \d+% ৳ ?([\d,]+) ৳ ?([\d,]+) \/ 1st year .{0,160}?Renews at ৳ ?([\d,]+) ?\/? per year (.*?)(?:Free Migration|Technical Details)/g;

async function collectReseller() {
  const plans = [];
  for (const page of RESELLER_PAGES) {
    const text = toText(await fetchPage(page.url));
    const seen = new Set();
    for (const m of text.matchAll(RESELLER)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      const { specs, features } = resellerSpecs(m[5].replace(/ Per cPanel/g, ""));
      plans.push({
        name: `${page.prefix} Reseller ${m[1]}`,
        category: "reseller",
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[3]), months: 12, renewalTotal: num(m[4]) }),
        specs,
        features,
        locations: page.locations,
      });
    }
  }
  return plans;
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps()), ...(await collectDedicated()), ...(await collectReseller())];
}
