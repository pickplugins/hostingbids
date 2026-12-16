import { fetchPage, toText, num, readSpecs, termPrice, dedicatedSpecs, uniqueNames, resellerSpecs } from "../lib/html.mjs";

// "CPSH-5 GB 50% OFF ৳ 200 /mo ৳ 100 /mo Choose plan Get 36 months for ৳ 3,600
//  (regular price ৳ 7,200 ) ✓ Renews at same price ..."
const PAGES = [
  { url: "https://serverbd.net/shared-hosting", category: "shared" },
  { url: "https://serverbd.net/bdix-web-hosting", category: "bdix" },
];
const PLAN =
  /([A-Z]{2,8}-\d+(?:\.\d+)? ?GB) (?:\d+% OFF )?৳ ([\d,]+) \/mo ৳ ([\d,]+) \/mo Choose plan Get (\d+) months for ৳ ([\d,]+) \(regular price ৳ ([\d,]+) \) ✓ Renews at (same price|৳ ?([\d,]+))/g;

async function collectHosting() {
  const plans = [];

  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const cards = [...text.matchAll(PLAN)];
    const seen = new Set();

    cards.forEach((m, i) => {
      if (seen.has(m[1])) return;
      seen.add(m[1]);
      const end = i + 1 < cards.length ? cards[i + 1].index : m.index + 3000;
      const { specs, features } = readSpecs(text.slice(m.index + m[0].length, end));
      const months = Number(m[4]);
      const renewMonthly = m[8] ? num(m[8]) : num(m[3]);

      plans.push({
        name: m[1],
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[5]), months, renewalTotal: renewMonthly * months, list: num(m[2]) }),
        specs,
        features,
        locations: page.category === "bdix" ? ["BD"] : null,
      });
    });
  }

  return plans;
}

// Dedicated: https://serverbd.net/dedicated-server is a table:
// "Intel Xeon E3 1240 V5 4 Cores 16 GB DDR4 ECC 2x500 GB SSD 10 TB 13,860 /mo Configure"
// ("AMD Ryzen 5800X 8 Cores / 16 Threads 64 GB DDR4 RAM 1000 GB NVMe 10 TB 25,500 /mo").
// The page sells them as dedicated servers in Bangladesh.
const DEDICATED_URL = "https://serverbd.net/dedicated-server";
const DEDICATED_ROW =
  /((?:Dual )?(?:Intel Xeon|AMD Ryzen|AMD EPYC) [\w .-]+?) (\d+) Cores(?: \/ (\d+) Threads)? (\d+) GB DDR\d(?: ECC| RAM)? (\d+ ?x ?\d+ ?[GT]B \w+|\d+ ?[GT]B \w+) (\d+) TB ([\d,]+) \/mo/g;

async function collectDedicated() {
  const text = toText(await fetchPage(DEDICATED_URL));
  const plans = [];
  for (const m of text.matchAll(DEDICATED_ROW)) {
    const { specs, features } = dedicatedSpecs({ model: m[1], cores: m[2], threads: m[3], ram: m[4], disks: m[5], bandwidthGB: Number(m[6]) * 1000 });
    plans.push({
      name: specs.cpu.model,
      category: "dedicated",
      currency: "BDT",
      url: DEDICATED_URL,
      price: termPrice({ total: num(m[7]), months: 1 }),
      specs,
      features,
      locations: ["BD"],
    });
  }
  return uniqueNames(plans);
}

// Reseller: "CPRH-50 GB 4,000 /mo Choose plan 15 cPanel Accounts 50 GB NVMe SSD disk space Unlimited
// Bandwidth 1 GB LVE RAM per cPanel ..." and DirectAdmin "DRSH-40 GB 3,500 /mo Choose plan 2 Cores CPU
// 4 GB Memory 40 GB NVMe Cloud Storage Unlimited Accounts ...".
const RESELLER_URL = "https://serverbd.net/reseller-hosting";
const RESELLER = /\b((?:CPRH|DRSH|DARH)-\d+ GB) ([\d,]+) \/mo Choose plan (.*?)(?=\b(?:CPRH|DRSH|DARH)-\d+ GB [\d,]+ \/mo|Start your hosting business|$)/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const body = m[3].replace(/(\d+) GB Memory/, "$1 GB RAM").replace(/(\d+) Cores CPU/, "$1 CPU Core").replace(/NVMe Cloud Storage/, "NVMe storage").replace(/LVE RAM/, "RAM");
    const { specs, features } = resellerSpecs(body);
    if (/^D/.test(m[1])) features.push("directadmin");
    return { name: `${/^C/.test(m[1]) ? "cPanel" : "DirectAdmin"} Reseller ${m[1].split("-")[1]}`, category: "reseller", currency: "BDT", url: RESELLER_URL, price: termPrice({ total: num(m[2]), months: 1 }), specs, features, locations: null };
  });
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectDedicated()), ...(await collectReseller())];
}
