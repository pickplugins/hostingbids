import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs, toGB, dedicatedSpecs, uniqueNames, resellerSpecs } from "../lib/html.mjs";

// "2GB cPanel Hosting ৳ 1,895 / Year $ 18.95 / Year 2GB NVMe Disk Space ... ORDER NOW"
// (the BDIX page writes "৳ 1,895 $ 18.95 - Per Year -")
const PAGES = [
  { url: "https://www.alpha.net.bd/Hosting/Linux/", category: "shared" },
  { url: "https://www.alpha.net.bd/Hosting/BDIX_cPanel_Hosting/", category: "bdix" },
];
const PLAN = /(\d+(?:\.\d+)?\s?[GM]B cPanel Hosting) ৳ ([\d,]+) (?:\/ Year )?\$ ?[\d.]+ (?:\/ Year|- Per Year -)(.*?)Order Now/gi;

async function collectHosting() {
  const plans = [];

  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const seen = new Set();

    for (const m of text.matchAll(PLAN)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      const { specs, features } = readSpecs(m[3]);
      plans.push({
        name: page.category === "bdix" ? `BDIX ${m[1]}` : m[1],
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[2]), months: 12 }),
        specs,
        features,
        locations: page.category === "bdix" ? ["BD"] : null,
      });
    }
  }

  return plans;
}

// VPS: "KVM Basic VPS ৳ 1,695 / Month $ 16.95 / Month Processor: 2 Core RAM: 2 GB Dedicated
//  Disk Space: 50 GB SSD Bandwidth: 500 GB/Month ORDER NOW" ("Custom Server ... Starting from" is skipped).
const VPS_URL = "https://alpha.net.bd/VPS/BDIX_Linux_VPS/";
const VPS_PLAN = /(KVM \w+ VPS) ৳ ([\d,]+) \/ Month \$ [\d.]+ \/ Month Processor: (\d+) Core RAM: (\d+) GB[^:]*Disk Space: (\d+) GB (SSD|NVMe)[^:]*Bandwidth: (\d+(?:\.\d+)?) ?(GB|TB)/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  const plans = [];
  const seen = new Set();
  for (const v of text.matchAll(VPS_PLAN)) {
    if (seen.has(v[1])) continue;
    seen.add(v[1]);
    const { specs, features } = vpsSpecs({ body: v[0] + " root access", cpu: v[3], ram: v[4], storage: v[5], storageType: v[6], bandwidth: toGB(v[7], v[8]) });
    plans.push({
      name: "BDIX " + v[1],
      category: "vps",
      currency: "BDT",
      url: VPS_URL,
      price: termPrice({ total: num(v[2]), months: 1 }),
      specs,
      features,
      locations: ["BD"],
    });
  }
  return plans;
}

// Dedicated, Bangladesh: the page's plan filter reads `var serverPackages = [{ Title: "...",
// cpu_model, cpu_type: "Single"|"Dual", core_threads: "16C/32T", ram: "64", storage: "960",
// storage_type: "SSD", bandwidth: "2" (TB; empty shows as 1 TB), price: "11995", oldPrice }]`.
// USA: cards read "Xeon Gold - 6138 ৳ 30,900 /month $ 252.54/month Processor: Intel Gold 6138
// (20 Core, 40 Threads) Memory: 128GB RAM Storage: 1720GB SAS3 SSD Bandwidth: 1TB Per Month".
const DEDICATED_BD = "https://www.alpha.net.bd/DedicatedServer/Bangladesh.html";
const DEDICATED_US = "https://www.alpha.net.bd/DedicatedServer/USA.html";
const US_CARD =
  /(Xeon [\w -]+?) ৳ ([\d,]+) \/month \$ ?[\d.]+ ?\/month Processor: ([\w -]+?) \((\d+) Core, (\d+) Threads\) Memory: (\d+) ?GB RAM Storage: ([\d.]+ ?[GT]B[\w ]*?) Bandwidth: (\d+) ?TB/g;

async function collectDedicated() {
  const plans = [];

  const bd = await fetchPage(DEDICATED_BD);
  const list = bd.match(/var serverPackages = \[([\s\S]*?)\];/)?.[1] ?? "";
  for (const block of list.split(/\{\s*Title:/).slice(1)) {
    const get = (k) => block.match(new RegExp(`\\b${k}: "([^"]*)"`))?.[1] ?? "";
    const title = ('Title:' + block).match(/Title: "([^"]*)"/)?.[1];
    const ct = get("core_threads").match(/(\d+)C\/(\d+)T/);
    const price = num(get("price"));
    if (!title || !price) continue;
    const model = `${get("cpu_type") === "Dual" ? "Dual " : ""}Intel ${get("cpu_model").replace(/(Gold|Silver|Platinum)-/, "$1 ")}`;
    const { specs, features } = dedicatedSpecs({
      model,
      cores: ct?.[1],
      threads: ct?.[2],
      ram: get("ram"),
      disks: `${get("storage")} GB ${get("storage_type")}`,
      bandwidthGB: (num(get("bandwidth")) || 1) * 1000,
    });
    plans.push({
      name: toText(title).replace(/(E\d) - /, "$1-").replace(/(Gold|Silver|Platinum) ?- ?/, "$1 ").replace(/\s+/g, " ").trim(),
      category: "dedicated",
      currency: "BDT",
      url: DEDICATED_BD,
      price: termPrice({ total: price, months: 1, list: num(get("oldPrice")) || null }),
      specs,
      features,
      locations: ["BD"],
    });
  }

  for (const m of toText(await fetchPage(DEDICATED_US)).matchAll(US_CARD)) {
    const { specs, features } = dedicatedSpecs({
      model: m[3].replace(/^Intel (Gold|Silver|Platinum)/, "Intel Xeon $1"),
      cores: m[4],
      threads: m[5],
      ram: m[6],
      disks: m[7],
      bandwidthGB: Number(m[8]) * 1000,
    });
    plans.push({
      name: "USA " + m[1].replace(/(E\d) - /, "$1-").replace(/ - /, " "),
      category: "dedicated",
      currency: "BDT",
      url: DEDICATED_US,
      price: termPrice({ total: num(m[2]), months: 1 }),
      specs,
      features,
      locations: ["US"],
    });
  }

  return uniqueNames(plans);
}

// Reseller: https://www.alpha.net.bd/Reseller/ has Windows (SolidCP) and Linux (cPanel/WHM) packages:
// "Starter Master Reseller ৳ 12,500 $ 125.00 - Per Year - 10GB SSD Disk Space 25 Websites ... Order Now"
// "Basic Linux Reseller ৳ 17,000 $ 170.00 - Per Year - 15GB NVMe Disk Space WHM Yes 10 cPanel ... Order Now"
const RESELLER_URL = "https://www.alpha.net.bd/Reseller/";
const RESELLER = /\b((?:Starter |Popular |Professional )?Master Reseller|\w+ Linux Reseller) ৳ ([\d,]+) \$ [\d.]+ - Per Year - (.*?)Order Now/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const windows = /Master Reseller/.test(m[1]);
    const { specs, features } = resellerSpecs(m[3].replace(/(\d+)(GB|TB)\/month Bandwidth/i, "$1 $2 Bandwidth"));
    if (windows) {
      specs.accounts = null;
      specs.websites = Number(m[3].match(/(\d+) Websites/)?.[1]) || null;
      features.push("windows");
    }
    return {
      name: windows ? `Windows ${m[1].replace(/^Popular /, "")}` : m[1],
      category: "reseller",
      currency: "BDT",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: windows ? "Windows/ASP.NET reseller with SolidCP; limits are websites, not accounts. Yearly price." : "Yearly price; the page doesn't show a separate renewal price." },
      specs,
      features,
      locations: /Server Location, BD & USA/.test(m[3]) ? ["BD", "US"] : [],
    };
  });
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps()), ...(await collectDedicated()), ...(await collectReseller())];
}
