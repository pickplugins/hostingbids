import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs, dedicatedSpecs, uniqueNames, resellerSpecs } from "../lib/html.mjs";

// <div class="single-pricing-plan"> <h3>BDIX Advance 2GB</h3> <p>BDT 2999/- Yearly</p>
//   <li>299 Tk Monthly</li> ...specs
// Flat yearly prices: the page shows no intro offer and no separate renewal price.
const PAGES = [
  { url: "https://www.hostever.com/budget-linux-shared-hosting", category: "shared", locations: ["US"] },
  { url: "https://www.hostever.com/usa-hosting", category: "shared", locations: ["US"] },
  { url: "https://www.hostever.com/sg-hosting", category: "shared", locations: ["SG"] },
  { url: "https://www.hostever.com/budget-bdix-linux-shared-hosting", category: "bdix", locations: ["BD"] },
  { url: "https://www.hostever.com/bdix-hosting", category: "bdix", locations: ["BD"] },
];
const CARD = /class="single-pricing-plan[\s\S]*?<h3>([^<]+)<\/h3>\s*<p>\s*BDT\s*([\d,]+)\/-\s*Yearly\s*<\/p>([\s\S]*?)(?=class="single-pricing-plan|$)/g;

async function collectHosting() {
  const plans = [];
  const seen = new Set();

  for (const page of PAGES) {
    const html = await fetchPage(page.url);
    for (const m of html.matchAll(CARD)) {
      const name = toText(m[1]).trim();
      const key = `${page.category}:${name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const body = toText(m[3].split("Purchase Now")[0]);
      const yearly = num(m[2]);
      const monthly = body.match(/([\d,]+) Tk Monthly/);
      const { specs, features } = readSpecs(body);

      plans.push({
        name,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: {
          introMonthly: Math.round((yearly / 12) * 100) / 100,
          renewalMonthly: null,
          termMonths: 12,
          upfront: yearly,
          listMonthly: monthly ? num(monthly[1]) : null,
          note: "Yearly price; the page doesn't show a separate renewal price.",
        },
        specs,
        features,
        locations: page.locations,
      });
    }
  }
  return plans;
}

// VPS tables: "BDIX dVPS 2G 2GB Memory 2 Core CPUs 30GB 2000 GB 50% Sale Use coupon - VPS50
//  799/ - or 7.99$ 1,599/ - or 15.99$ Order Now" (coupon price, then regular price) or
//  "... No Offer 850/ - or 8.50$ Order Now". We record the regular price.
const VPS_PAGES = ["https://www.hostever.com/vps", "https://www.hostever.com/bdix/vps"];
const VPS_ROW = /((?:BDIX [dm]VPS|US KVM) \S+) (\d+)GB Memory (\d+) Core CPUs? (\d+)GB(?: SSD)? (\d+) GB (?:No Offer|(\d+)% (?:Sale|Lifetime) Use coupon - (\w+)) ([\d,]+) ?\/ ?- or [\d.]+\$(?: ([\d,]+) ?\/ ?- or [\d.]+\$)? Order Now/g;

async function collectVps() {
  const plans = [];
  const seen = new Set();
  for (const url of VPS_PAGES) {
    const text = toText(await fetchPage(url));
    for (const v of text.matchAll(VPS_ROW)) {
      if (seen.has(v[1])) continue;
      seen.add(v[1]);
      const regular = num(v[9] ?? v[8]);
      const { specs, features } = vpsSpecs({ body: "Full Root Access", cpu: v[3], ram: v[2], storage: v[4], storageType: "SSD", bandwidth: Number(v[5]) });
      plans.push({
        name: v[1],
        category: "vps",
        currency: "BDT",
        url,
        price: termPrice({
          total: regular,
          months: 1,
          note: v[7] ? "Regular monthly price. The page offers " + v[6] + "% off with coupon " + v[7] + "." : null,
        }),
        specs,
        features,
        locations: v[1].startsWith("BDIX") ? ["BD"] : ["US"],
      });
    }
  }
  return plans;
}

// Dedicated: https://www.hostever.com/bdix/dedicated-server cards read "BDIX Dedicated Xeon
// E3-1270 V6 (4/8) BDT 12000/- Monthly Xeon E3-1270 V6 3.80-4.20 GHz Processor 4 Core, 8 Threads
// CPU 512GB and upto 2TB SSD Storage ... 32GB DDR4 Memory 20TB Monthly Bandwidth". Where a
// range is given ("512GB and upto 2TB"), the base size is recorded.
const DEDICATED_URL = "https://www.hostever.com/bdix/dedicated-server";
const DEDICATED_CARD =
  /BDIX Dedicated (Xeon [\w -]+?) \(\d+\/\d+\) BDT ([\d,]+) ?\/- Monthly (?:.*? )??Processor (\d+) Core, (\d+) Threads CPU (.+?) Storage (?:.*? )??(\d+) ?GB(?: and upto \d+ ?GB)? DDR-?\d Memory (?:.*? )??(\d+) ?TB Monthly Bandwidth/g;

async function collectDedicated() {
  const text = toText(await fetchPage(DEDICATED_URL));
  const plans = [];
  for (const m of text.matchAll(DEDICATED_CARD)) {
    const { specs, features } = dedicatedSpecs({ model: "Intel " + m[1], cores: m[3], threads: m[4], ram: m[6], disks: m[5], bandwidthGB: Number(m[7]) * 1000 });
    plans.push({
      name: "BDIX " + m[1],
      category: "dedicated",
      currency: "BDT",
      url: DEDICATED_URL,
      price: termPrice({ total: num(m[2]), months: 1 }),
      specs,
      features,
      locations: ["BD"],
    });
  }
  return uniqueNames(plans);
}

// Reseller: same card markup as the hosting pages ("USA Standard BDT 33660/- Yearly 3060 Tk Monthly
// 25GB Pure SSD Disk Space ... 25 cPanel Account(s) +WHM ...").
const RESELLER_PAGES = [
  { url: "https://www.hostever.com/reseller-hosting", locations: ["US"] },
  { url: "https://www.hostever.com/bdix-reseller-hosting", locations: ["BD"] },
];

async function collectReseller() {
  const plans = [];
  for (const page of RESELLER_PAGES) {
    const html = await fetchPage(page.url);
    for (const m of html.matchAll(CARD)) {
      const body = toText(m[3].split("Purchase Now")[0]);
      const yearly = num(m[2]);
      const monthly = body.match(/([\d,]+) Tk Monthly/);
      const { specs, features } = resellerSpecs(body.replace(/Pure SSD Disk Space/, "SSD Disk Space"));
      plans.push({
        name: `${toText(m[1]).trim()} Reseller`,
        category: "reseller",
        currency: "BDT",
        url: page.url,
        price: { ...termPrice({ total: yearly, months: 12, list: monthly ? num(monthly[1]) : null }), renewalMonthly: null, note: "Yearly price; the page doesn't show a separate renewal price." },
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
