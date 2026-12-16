import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs, dedicatedSpecs, uniqueNames, resellerSpecs } from "../lib/html.mjs";

// Each plan is an <h2> name, a <select class="plan-cycle"> whose options read
// "1 Year - TK 999", and spec lists. Prices are per billing cycle.
const PAGES = [
  { url: "https://www.dianahost.com/web-hosting/", category: "shared" },
  { url: "https://www.dianahost.com/bdix-hosting/", category: "bdix" },
  { url: "https://www.dianahost.com/bdix-nvme-unmanaged-vps/", category: "vps", heading: "h3" },
];
const planPattern = (h = "h2") =>
  new RegExp(`<${h}[^>]*>([^<]{3,60})</${h}>(?:(?!<${h})[\\s\\S]){0,2500}?<select class="plan-cycle"[^>]*>([\\s\\S]*?)</select>(?=((?:(?!<select class="plan-cycle")[\\s\\S]){0,30000}))`, "g");

async function collectHosting() {
  const plans = [];

  for (const page of PAGES) {
    const html = await fetchPage(page.url);

    for (const m of html.matchAll(planPattern(page.heading))) {
      /* Two markups: <option data-label="1 Year" data-bdt="1299"> or <option ...>1 Year - TK 999</option>. */
      const cycles = {};
      for (const o of m[2].matchAll(/<option([^>]*)>([^<]*)<\/option>/g)) {
        const label = o[1].match(/data-label="([^"]+)"/)?.[1] ?? o[2];
        const len = label.match(/(\d+) (Month|Year)/);
        const price = o[1].match(/data-bdt="([\d.,]+)"/)?.[1] ?? o[2].match(/TK\s?([\d,]+)/)?.[1];
        if (len && price) cycles[Number(len[1]) * (len[2] === "Year" ? 12 : 1)] = num(price);
      }
      const yearly = cycles[12];
      if (!yearly) continue;

      /* Specs run until the next plan's billing selector. */
      const body = toText(m[3]);
      const { specs, features } = page.category === "vps" ? vpsSpecs({ body }) : readSpecs(body);
      plans.push({
        name: toText(m[1]).trim(),
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: yearly, months: 12, list: cycles[1] ?? null }),
        specs,
        features,
        locations: page.category === "shared" ? null : ["BD"],
      });
    }
  }

  return plans;
}

// Dedicated: https://www.dianahost.com/bdix-dedicated-server/ has Monthly and Yearly
// tables (each printed twice, for desktop and mobile): "AMD Ryzen 9 9950X 16 Cores
// 32 Threads 4.3 - 5.7 GHz 128 GB RAM 2 x 1 TB NVMe SSD TK 58000 Order". The yearly
// total is used, as for DianaHost's other plans, with the monthly price as the list price.
const DEDICATED_URL = "https://www.dianahost.com/bdix-dedicated-server/";
const DEDICATED_ROW =
  /((?:AMD|Intel) [\w ]+?) (\d+) Cores (\d+) Threads [\d.]+(?: - [\d.]+)? GHz (\d+) GB RAM (\d+ x [\d.]+ [GT]B [\w ]+?) TK ([\d,]+) Order/g;

async function collectDedicated() {
  const text = toText(await fetchPage(DEDICATED_URL));
  const rows = new Map();
  for (const m of text.matchAll(DEDICATED_ROW)) {
    const key = m.slice(1, 6).join("|");
    const row = rows.get(key) ?? { m, prices: new Set() };
    row.prices.add(num(m[6]));
    rows.set(key, row);
  }
  const plans = [];
  for (const { m, prices } of rows.values()) {
    const [monthly, yearly] = [...prices].sort((a, b) => a - b);
    if (!monthly) continue;
    const { specs, features } = dedicatedSpecs({ model: m[1], cores: m[2], threads: m[3], ram: m[4], disks: m[5] });
    plans.push({
      name: specs.cpu.model,
      category: "dedicated",
      currency: "BDT",
      url: DEDICATED_URL,
      price: yearly && yearly > monthly * 2
        ? termPrice({ total: yearly, months: 12, list: monthly })
        : termPrice({ total: monthly, months: 1 }),
      specs,
      features,
      locations: ["BD"],
    });
  }
  return uniqueNames(plans);
}

// Reseller: "Entry ৳31,993.98 Total for 1 year · prepaid once 20 GB NVMe storage 3 TB monthly
// bandwidth 20 cPanel accounts 1 GB RAM · 1 CPU ... Bangladesh (BDIX) & USA server locations Choose Entry"
const RESELLER_URL = "https://www.dianahost.com/reseller-hosting/";
const RESELLER = /\b([A-Z]\w+) ৳([\d,.]+) Total for 1 year · prepaid once (.*?)Choose \1/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  const seen = new Set();
  return [...text.matchAll(RESELLER)].filter((m) => !seen.has(m[1]) && seen.add(m[1])).map((m) => {
    const { specs, features } = resellerSpecs(m[3].replace(/ monthly bandwidth/, " bandwidth").replace(/ · (\d+) CPU/, " $1 CPU Core"));
    return {
      name: `Reseller ${m[1]}`,
      category: "reseller",
      currency: "BDT",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: "Yearly price, prepaid; the page doesn't show a separate renewal price." },
      specs,
      features,
      locations: /Bangladesh \(BDIX\) & USA/.test(m[3]) ? ["BD", "US"] : [],
    };
  });
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectDedicated()), ...(await collectReseller())];
}
