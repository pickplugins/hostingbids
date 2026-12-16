import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs, dedicatedSpecs, uniqueNames, resellerSpecs } from "../lib/html.mjs";

// "PLAN 1 TK.1350 /1st Year Renewal Price TK.1800 Order Now 2 GB NVMe SSD Storage ..."
const PAGES = [
  { url: "https://www.webhostbd.com/shared-hosting/", category: "shared" },
  { url: "https://www.webhostbd.com/bdix-web-hosting/", category: "bdix" },
];
const PLAN = /((?:BDIX )?PLAN \d+) TK\.\s?([\d,]+) \/1st Year Renewal Price TK\.\s?([\d,]+)/g;

async function collectHosting() {
  const plans = [];

  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const cards = [...text.matchAll(PLAN)];

    cards.forEach((m, i) => {
      const end = i + 1 < cards.length ? cards[i + 1].index : m.index + 1500;
      const { specs, features } = readSpecs(text.slice(m.index + m[0].length, end));
      plans.push({
        name: m[1].replace(/PLAN/, "Plan"),
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[2]), months: 12, renewalTotal: num(m[3]) }),
        specs,
        features,
        locations: page.category === "bdix" ? ["BD"] : null,
      });
    });
  }

  return plans;
}

// VPS tables: "KVM VPS 1 CPU 2 Core RAM 2 GB 30 GB SSD Disk 1 Dedicated IP 1TB Monthly Bandwidth TK. 1000/ Monthly"
const VPS_PAGES = [
  { url: "https://www.webhostbd.com/bdix-vps-server/", locations: ["BD"], prefix: "BDIX " },
  { url: "https://www.webhostbd.com/vps-hosting/", locations: ["US", "JP", "SG", "GB", "DE", "FR", "AU", "NL"], prefix: "" },
];
const VPS_ROW = /((?:KVM VPS \d+)|(?:VPS – [A-Z])) CPU (\d+) Core RAM (\d+) GB (\d+) GB SSD Disk .*?(\d+) ?TB Monthly Bandwidth TK\. ?([\d,]+)/g;

async function collectVps() {
  const plans = [];
  for (const page of VPS_PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const v of text.matchAll(VPS_ROW)) {
      const { specs, features } = vpsSpecs({ body: v[0] + " Full root access", cpu: v[2], ram: v[3], storage: v[4], storageType: "SSD", bandwidth: Number(v[5]) * 1000 });
      plans.push({
        name: page.prefix + v[1].replace(" – ", " "),
        category: "vps",
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(v[6]), months: 1 }),
        specs,
        features,
        locations: page.locations,
      });
    }
  }
  return plans;
}

// Dedicated tables. USA/SG rows: "INTEL XEON 1270v3 4 Cores @ 3.5 GHz 32 GB RAM 1X480 GB SSD
// 2 Dedicated IP 10TB Monthly Bandwidth TK. 10000/M Order Now"; BDIX rows: "XEON E5 1650 v4 6 Cores
// 12 Threads Speed 12 x 3.5 GHz Memory 32 GB DDR4 RAM Storage 1 TB NVMe/SSD Bandwidth 20 TB Monthly
// Bandwidth TK. 12000/M Order Now". A leading "2 " means two CPUs.
const DEDICATED_PAGES = [
  { url: "https://www.webhostbd.com/bdix-dedicated-server/", locations: ["BD"], prefix: "BDIX " },
  { url: "https://www.webhostbd.com/dedicated-server/", locations: ["US"], prefix: "USA " },
  { url: "https://www.webhostbd.com/sg-dedicated-server/", locations: ["SG"], prefix: "SG " },
];
const DEDICATED_ROW =
  /(?<=(?:Order Now|Price) )([A-Za-z0-9][\w .-]*?) (\d+) Cores(?: @ [\d.]+ GHz| (\d+) Threads Speed \d+ x [\d.]+ GHz) (?:Memory )?(\d+) GB (?:DDR\d )?RAM (?:Storage )?(\d+ ?[xX] ?\d+ ?[GT]B \w+|\d+ ?[GT]B [\w/]+) .*?(\d+) ?TB Monthly Bandwidth TK\. ?([\d,]+)\/M/g;
const tidy = (s) => s.replace(/^2 /, "Dual ").replace(/^Dual (Silver|Gold|Platinum) /, "Dual Xeon $1 ").replace(/\bINTEL\b/g, "Intel").replace(/\bXEON\b/g, "Xeon");

async function collectDedicated() {
  const plans = [];
  for (const page of DEDICATED_PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(DEDICATED_ROW)) {
      const model = tidy(m[1]);
      const { specs, features } = dedicatedSpecs({ model, cores: m[2], threads: m[3], ram: m[4], disks: m[5], bandwidthGB: Number(m[6]) * 1000 });
      plans.push({
        name: page.prefix + model,
        category: "dedicated",
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[7]), months: 1 }),
        specs,
        features,
        locations: page.locations,
      });
    }
  }
  return uniqueNames(plans);
}

// Reseller: "R-BASIC TK.1700 /Per month 25 GB SSD Storage 1 TB GB Bandwidth/m 25 Cpanel Accounts ... Order Now"
const RESELLER_URL = "https://www.webhostbd.com/reseller-hosting";
const RESELLER = /\b(R-[A-Z]+) TK\.\s?([\d,]+) \/Per month (.*?)Order Now/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const { specs, features } = resellerSpecs(m[3]);
    const tb = m[3].match(/(\d+) TB (?:GB )?Bandwidth/);
    if (tb) specs.bandwidthGB = Number(tb[1]) * 1000;
    return { name: m[1].charAt(0) + "-" + m[1].slice(2).charAt(0) + m[1].slice(3).toLowerCase(), category: "reseller", currency: "BDT", url: RESELLER_URL, price: termPrice({ total: num(m[2]), months: 1 }), specs, features, locations: [] };
  });
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps()), ...(await collectDedicated()), ...(await collectReseller())];
}
