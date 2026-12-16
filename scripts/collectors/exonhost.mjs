import { fetchPage, toText, readSpecs, resellerSpecs, termPrice, num, vpsSpecs, toGB, dedicatedSpecs, uniqueNames } from "../lib/html.mjs";

// ExonHost's pricing pages load their prices from the site's own products
// endpoint: each page names its plans' WHMCS ids (`const planPids = {...}`, in
// card order) and the coupon discount it shows (`discountpercentage = 25`).
// The cards (`<div class="ssl-plans-box">`, an <h4> name, then specs) hold the
// specs. The intro price is the longest term the plan is sold on.
const PAGES = [
  { url: "https://www.exonhost.com/web-hosting.html", category: "shared" },
  { url: "https://www.exonhost.com/turbo-hosting.html", category: "shared" },
  { url: "https://www.exonhost.com/bdix-hosting.html", category: "bdix" },
  { url: "https://www.exonhost.com/reseller-hosting.html", category: "reseller" },
];
const API = "https://my.exonhost.com/api/v1/products/";
const TERMS = [
  ["bdt_3year", 36],
  ["bdt_2year", 24],
  ["bdt_yearly", 12],
  ["bdt_monthly", 1],
];

async function collectHosting() {
  const plans = [];

  for (const page of PAGES) {
    const html = await fetchPage(page.url);
    const pids = html.match(/const planPids = \{([^}]*)\}/);
    if (!pids) throw new Error(`no plan ids on ${page.url}`);
    const ids = [...pids[1].matchAll(/:\s*(\d+)/g)].map((m) => m[1]);
    const discount = Number(html.match(/discountpercentage = (\d+)/)?.[1] ?? 0);
    const coupon = html.match(/Coupon: ([A-Za-z0-9]+)/)?.[1];
    const products = JSON.parse(await fetchPage(API + ids.join(",")));

    const boxes = html.split(/<div class="ssl-plans-box">/).slice(1);
    ids.forEach((id, i) => {
      const product = products.find((p) => String(p.pid) === id);
      const box = boxes[i];
      if (!product || !box) return;

      const term = TERMS.find(([key]) => Number(product[key]) > 0);
      if (!term) return;
      const regular = Number(product[term[0]]);
      const intro = regular * (1 - discount / 100);
      const { specs, features } = page.category === "reseller" ? resellerSpecs(toText(box)) : readSpecs(toText(box));

      plans.push({
        name: toText(box.match(/<h4>([^<]+)<\/h4>/)?.[1] ?? product.name).trim(),
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({
          total: intro,
          months: term[1],
          renewalTotal: regular,
          list: Math.round((regular / term[1]) * 100) / 100,
          note: discount && coupon ? `Intro price uses the ${discount}% coupon ${coupon} shown on the page.` : null,
        }),
        specs,
        features,
        locations: page.category === "bdix" ? ["BD"] : null,
      });
    });
  }

  return plans;
}

// VPS: https://www.exonhost.com/ssd-vps.html loads monthly prices from the same
// endpoint; cards read "2G KVM 1 CPUs 2GB RAM 25 GB NVMe 1 TB Bandwidth ... Server Location: Los Angeles"
// (BDIX: "BDIX SSD 2G 2 x 2.5 GHz 2GB RAM 25 GB SSD 1 TB Bandwidth ... Server Location: Dhaka").
const VPS_URL = "https://www.exonhost.com/ssd-vps.html";
const VPS_CARD = /(BDIX SSD (\d+)G|(\d+)G KVM) (\d+)(?: CPUs| x [\d.]+ GHz) (\d+)GB RAM (\d+) GB (NVMe|SSD) (\d+) TB Bandwidth (.*?)Server Location: (Los Angeles|Dhaka)/g;

async function collectVps() {
  const html = await fetchPage(VPS_URL);
  const ids = [...html.matchAll(/api\/v1\/products\/([\d,]+)"/g)].flatMap((x) => x[1].split(","));
  const products = JSON.parse(await fetchPage(API + ids.join(",")));
  const plans = [];
  for (const c of toText(html).matchAll(VPS_CARD)) {
    const bdix = Boolean(c[2]);
    const size = c[2] ?? c[3];
    const product = products.find((p) => (bdix ? p.name === size + "G KVM-BDIX" : p.name === "KVM SSD " + size + "G"));
    const monthly = product ? num(product.bdt_monthly) : 0;
    if (!(monthly > 0)) continue;
    const { specs, features } = vpsSpecs({ body: c[9], cpu: c[4], ram: c[5], storage: c[6], storageType: c[7], bandwidth: Number(c[8]) * 1000 });
    plans.push({
      name: bdix ? "BDIX VPS " + size + "G" : "KVM VPS " + size + "G",
      category: "vps",
      currency: "BDT",
      url: VPS_URL,
      price: termPrice({ total: monthly, months: 1 }),
      specs,
      features,
      locations: bdix ? ["BD"] : ["US"],
    });
  }
  return plans;
}

// Dedicated: https://www.exonhost.com/dedicated-server.html sets its prices from a
// script (`let prices = { usd: {...}, bdt: { 'dvfive': 'Tk13,860', ... } }`) into
// `<span id="dvfive">` in each card. Cards: "Intel Xeon E3 1230 V5<br>4 Cores @ 3.3 Ghz",
// then Memory / Speed / Storage / Transfer. The page doesn't say where the servers are.
const DEDICATED_URL = "https://www.exonhost.com/dedicated-server.html";

async function collectDedicated() {
  const html = await fetchPage(DEDICATED_URL);
  const bdtBlock = html.match(/'bdt':\s*\{([^}]*)\}/)?.[1] ?? "";
  const bdt = Object.fromEntries([...bdtBlock.matchAll(/'(\w+)':\s*'Tk([\d,]+)'/g)].map((m) => [m[1], num(m[2])]));
  const plans = [];
  for (const card of html.split(/<div class="dedicated-plans-box">/).slice(1)) {
    const cpu = card.match(/<\/span>\s*([^<]+?)\s*<br>\s*(\d+) Cores(?:\s*\/\s*(\d+) Threads)?/);
    const id = card.match(/<span id="(\w+)" class="commen-dedi-plan-amount"/)?.[1];
    const field = (label) => toText(card.match(new RegExp(`<span>${label}</span>([^<]*)`))?.[1] ?? "").trim();
    if (!cpu || !id || !bdt[id]) continue;
    const transfer = field("Transfer").match(/([\d.]+)\s*(TB|GB)/i);
    const { specs, features } = dedicatedSpecs({
      model: cpu[1],
      cores: cpu[2],
      threads: cpu[3],
      ram: field("Memory").match(/(\d+)\s*GB/)?.[1],
      disks: field("Storage"),
      bandwidthGB: transfer ? toGB(transfer[1], transfer[2]) : null,
    });
    plans.push({
      name: specs.cpu.model,
      category: "dedicated",
      currency: "BDT",
      url: DEDICATED_URL,
      price: termPrice({ total: bdt[id], months: 1, note: "Monthly price. The page doesn't say where the servers are." }),
      specs,
      features,
      locations: [],
    });
  }
  return uniqueNames(plans);
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps()), ...(await collectDedicated())];
}
