import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Hosting cards end in "Purchase Plan": "Basic(BDIX) 100x Faster BDIX NVMe SSD Free .COM Domain From only 1999 TK /year
// 199 TK /month 1st/y FREE DOMAIN on Yearly Order 05 GB NVMe SSD Disk Space ... RAM 2 GB CPU 1 core 1 Addon domain ...".
// The yearly price is used; the page doesn't say what it renews at.
const PAGES = [
  { url: "https://www.bestwebhostbd.com/hosting/web-hosting/", category: "shared", locations: [] },
  { url: "https://www.bestwebhostbd.com/hosting/bdix-web-host/", category: "bdix", locations: ["BD"] },
];
const CARD = /^(?:Get Started )?(?:Popular )?(\w+)(?:\(BDIX\))? .*?From only ([\d,]+) TK \/year ([\d,]+) (?:TK )?\/month (.*)$/;

async function collectHosting() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const t = text.slice(text.indexOf("Yearly Plan Monthly Plan") + "Yearly Plan Monthly Plan ".length);
    for (const piece of t.split(/ Purchase Plan /)) {
      const m = piece.match(CARD);
      if (!m) continue;
      const [, name, yearly, monthly, body] = m;
      const { specs, features } = readSpecs(
        body.replace(/RAM (\d+(?:\.\d+)?) GB/, "$1 GB RAM").replace(/CPU (\d+(?:\.\d+)?) ?core/i, "$1 CPU Core").replace(/\b0(\d) GB/, "$1 GB"),
      );
      plans.push({
        name: page.category === "bdix" ? `BDIX ${name}` : name,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: {
          ...termPrice({ total: num(yearly), months: 12 }),
          renewalMonthly: null,
          note: `Yearly price (৳${monthly}/mo billed monthly); the page doesn't say what it renews at.`,
        },
        specs,
        features: [...new Set([...features, "cpanel"])],
        locations: page.locations,
      });
    }
  }
  return plans;
}

// Reseller: "Reseller go ৳800 /month 20 cPanel Accounts 50GB NVME SSD Disk Space ... Par cPanel RAM 1 GB Par cPanel
// CPU2 Core ... Server Germany/ Finland/BDIX Get Started".
const RESELLER_URL = "https://www.bestwebhostbd.com/hosting/reseller-hosting/";
const RESELLER = /(Reseller \w+) ৳([\d,]+) \/month (.*?) Get Started/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const body = m[3].replace(/Par cPanel RAM (\d+) GB/, "$1 GB RAM").replace(/Par cPanel CPU ?(\d+) Core/, "$1 CPU Core").replace(/(\d+)GB NVME/i, "$1 GB NVMe");
    const { specs, features } = resellerSpecs(body);
    return {
      name: m[1],
      category: "reseller",
      currency: "BDT",
      url: RESELLER_URL,
      price: termPrice({ total: num(m[2]), months: 1, note: "Monthly price; servers in Germany, Finland or Bangladesh (BDIX)." }),
      specs,
      features,
      locations: ["DE", "FI", "BD"],
    };
  });
}

// VPS: a comparison table, "Plan Features VPS1 ৳2500/mo VPS-02 ৳4000/mo ... vCPU 1 Core 2 Core 4Core ... Memory (RAM)
// 2GB 4GB ... NVMe/SSD Storage 60 GB 120 GB ... Bandwidth 3 TB 5 TB 7 TB 8TB 10 TB Dedicated IP".
const VPS_URL = "https://www.bestwebhostbd.com/hosting/vps-hosting/";

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  const t = text.slice(text.indexOf("Plan Features VPS"));
  const row = (from, to, re) => [...(t.match(new RegExp(`${from} (.*?) ${to}`))?.[1] ?? "").matchAll(re)].map((x) => Number(x[1]));
  const heads = [...(t.match(/Plan Features (.*?) vCPU/)?.[1] ?? "").matchAll(/(VPS-?\d+) ৳([\d,]+)/g)];
  const cpu = row("vCPU", "Memory", /(\d+) ?Core/g);
  const ram = row("Memory \\(RAM\\)", "NVMe", /(\d+) ?GB/g);
  const disk = row("NVMe\\/SSD Storage", "Bandwidth", /(\d+) ?GB/g);
  const bw = row("Bandwidth", "Dedicated IP", /(\d+) ?TB/g);
  return heads.map((h, i) => ({
    name: h[1].replace(/^VPS-?0?(\d+)$/, "VPS $1"),
    category: "vps",
    currency: "BDT",
    url: VPS_URL,
    price: termPrice({ total: num(h[2]), months: 1, note: "Monthly price; the page says no contract." }),
    ...vpsSpecs({ body: "Full Root Access", cpu: cpu[i], ram: ram[i], storage: disk[i], storageType: "NVMe", bandwidth: bw[i] ? bw[i] * 1000 : null }),
    locations: [],
  }));
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectReseller()), ...(await collectVps())];
}
