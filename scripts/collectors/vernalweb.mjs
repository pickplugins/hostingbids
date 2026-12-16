import { fetchPage, toText, num, readSpecs, vpsSpecs, termPrice, dedicatedSpecs, uniqueNames } from "../lib/html.mjs";

// <li class="shscription">Solo</li> ... Starting at $2.95 ৳250 £2.65 /mo ... features
// Its Order Now link bills annually; the renewal price isn't shown.
const PAGES = [
  { url: "https://www.vernalweb.com/web-hosting", category: "shared" },
  { url: "https://www.vernalweb.com/bdix-hosting", category: "bdix" },
  { url: "https://www.vernalweb.com/vps-hosting", category: "vps" },
  { url: "https://www.vernalweb.com/bdix-vps", category: "vps", bdix: true },
];
const PLAN = /<li class="shscription">([^<]+)<\/li>([\s\S]*?)(?=<li class="shscription">|<\/main>|$)/g;

async function collectHosting() {
  const plans = [];

  for (const page of PAGES) {
    const html = await fetchPage(page.url);
    /* The BDIX VPS page has Intel and AMD tabs with the same plan names. */
    const amdAt = html.indexOf('id="bvps-amd"');
    const cpuTabs = html.includes('id="bvps-intel"') && amdAt > 0;

    for (const m of html.matchAll(PLAN)) {
      const bdt = m[2].match(/data-c="BDT">৳\s?([\d,.]+)/);
      if (!bdt) continue;
      const body = toText(m[2]);
      const { specs, features } = page.category === "vps" ? vpsSpecs({ body }) : readSpecs(body);
      const price = num(bdt[1]);
      const yearly = /billingcycle=annually/.test(m[2]);

      plans.push({
        name: toText(m[1]).trim() + (cpuTabs ? (m.index > amdAt ? " (AMD)" : " (Intel)") : ""),
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: {
          introMonthly: price,
          renewalMonthly: null,
          termMonths: yearly ? 12 : 1,
          upfront: yearly ? price * 12 : price,
          listMonthly: null,
          note: `"Starting at" price, billed ${yearly ? "annually" : "monthly"}; the page doesn't show what it renews at.`,
        },
        specs,
        features,
        locations: page.category === "bdix" || page.bdix ? ["BD"] : page.category === "vps" ? [] : null,
      });
    }
  }

  return plans;
}

// Dedicated: https://www.vernalweb.com/dedicated-servers cards read "E3-1270v3 Starting at
// $69.95 ৳8400 £62.95 /mo Order Now Xeon E3-1270 v3 4C / 8T @ 3.50 GHz 16 GB DDR3 RAM
// 250 GB SSD Storage 10 TB Bandwidth 1 Gbps Network Speed Dallas, TX". The card title
// names the plan (one card's spec line names a different Ryzen than its title).
const DEDICATED_URL = "https://www.vernalweb.com/dedicated-servers";
const DEDICATED_CARD =
  /((?:Ryzen|EPYC) \w+|[A-Z]\d?-\d{4}\w*) Starting at \$[\d.]+ ৳([\d,]+) £[\d.]+ \/mo (?:Order Now|Configure) .*? (\d+)C \/ (\d+)T @ [\d.]+ GHz (\d+) GB DDR\d RAM ([\d.]+ ?[xX] ?[\d.]+ ?[GT]B \w+|[\d.]+ ?[GT]B \w+) Storage (\d+) TB Bandwidth .*? Network Speed ([A-Za-z ]+), ([A-Z]{2})\b/g;

async function collectDedicated() {
  const text = toText(await fetchPage(DEDICATED_URL));
  const plans = [];
  for (const m of text.matchAll(DEDICATED_CARD)) {
    const model = /^(Ryzen|EPYC)/.test(m[1]) ? `AMD ${m[1]}` : `Intel Xeon ${m[1]}`;
    const { specs, features } = dedicatedSpecs({ model, cores: m[3], threads: m[4], ram: m[5], disks: m[6], bandwidthGB: Number(m[7]) * 1000 });
    plans.push({
      name: model.replace("Intel ", ""),
      category: "dedicated",
      currency: "BDT",
      url: DEDICATED_URL,
      price: termPrice({ total: num(m[2]), months: 1, note: `"Starting at" monthly price; servers in ${m[8].trim()}, ${m[9]}.` }),
      specs,
      features,
      locations: ["US"],
    });
  }
  return uniqueNames(plans);
}

// Reseller: the cards give names and prices, a comparison table the specs: "Compare Our Reseller
// Hosting Packages Flash Startup Agency Stable ... 30 GB 60 GB 100 GB 200 GB cPanel Accounts cPanel
// Accounts 10 20 30 50 Bandwidth Bandwidth 300 GB ... RAM per cPanel RAM per cPanel 1 GB ... CPU per
// cPanel CPU per cPanel 1 Core ... $14.95 ৳1500 £13.45 /mo ...".
const RESELLER_URL = "https://www.vernalweb.com/reseller-hosting";

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  const t = text.slice(text.indexOf("Compare Our Reseller Hosting Packages"));
  const names = (t.match(/Packages ((?:[A-Z]\w+ ){2,6})(?:SSD )?Storage/)?.[1] ?? "").trim().split(" ");
  const nums = (from, to, re) => [...(t.match(new RegExp(`${from} (.*?) ${to}`))?.[1] ?? "").matchAll(re)].map((x) => Number(x[1]));
  const disk = nums("Storage NVMe SSD Storage", "cPanel Accounts", /(\d+) GB/g);
  const accounts = nums("cPanel Accounts cPanel Accounts", "Bandwidth", /(\d+)/g);
  const bw = nums("Bandwidth Bandwidth", "RAM per cPanel", /(\d+) GB/g);
  const ram = nums("RAM per cPanel RAM per cPanel", "CPU per cPanel", /(\d+) GB/g);
  const cpu = nums("CPU per cPanel CPU per cPanel", "Free Domain", /(\d+) Cores?/g);
  const prices = [...t.matchAll(/\$[\d.]+ ৳(\d+) £[\d.]+ \/mo/g)].map((x) => Number(x[1]));
  return names.map((name, i) => prices[i] == null ? null : ({
    name: `Reseller ${name}`,
    category: "reseller",
    currency: "BDT",
    url: RESELLER_URL,
    price: { ...termPrice({ total: prices[i], months: 1 }), renewalMonthly: null, note: "Monthly price as the page shows it; it doesn't say what it renews at." },
    specs: { websites: null, accounts: accounts[i] ?? null, storageGB: disk[i] ?? null, storageType: "NVMe", ramGB: ram[i] ?? null, vcpu: cpu[i] ?? null, bandwidthGB: bw[i] ?? null, emailAccounts: "unlimited" },
    features: ["free-ssl", "cpanel", "email", "ssh"],
    locations: [],
  })).filter(Boolean);
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectDedicated()), ...(await collectReseller())];
}
