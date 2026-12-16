import { fetchPage, toText, readSpecs, resellerSpecs, termPrice, vpsSpecs, toGB, dedicatedSpecs, uniqueNames } from "../lib/html.mjs";

// Each plan is a Livewire component: pricing: JSON.parse('{"BDT":{"annually":"2400.00",...}}'),
// promotionDiscounts (auto-applied, first term only: the card says "Renews at ৳200/mo"),
// then <h3>Go</h3> and the spec list. We take the longest term the plan is sold on.
const PAGES = [
  { url: "https://limda.net/web-hosting", category: "shared" },
  { url: "https://limda.net/turbo-hosting", category: "shared" },
  { url: "https://limda.net/bdix-hosting", category: "bdix" },
  // VPS plans are one set sold in Bangladesh (BDIX), the US and Singapore; bdix-vps repeats them.
  { url: "https://limda.net/vps-hosting", category: "vps" },
  // Reseller: both pages use the same plan names (RH - 10G ...), so the BDIX ones get a prefix.
  { url: "https://limda.net/reseller-hosting", category: "reseller" },
  { url: "https://limda.net/bdix-reseller-hosting", category: "reseller", prefix: "BDIX ", locations: ["BD"] },
];
const TERMS = [["triennially", 36], ["biennially", 24], ["annually", 12], ["monthly", 1]];
const json = (s) => JSON.parse(s.replace(/\\u0022/g, '"'));

async function collectHosting() {
  const plans = [];

  for (const page of PAGES) {
    const html = await fetchPage(page.url);
    for (const block of html.split(/(?=pricing: JSON\.parse\(')/).slice(1)) {
      const pricing = block.match(/pricing: JSON\.parse\('([^']+)'\)/);
      const name = block.match(/<h3[^>]*>([^<]+)<\/h3>/);
      if (!pricing || !name) continue;
      const bdt = json(pricing[1]).BDT;
      if (!bdt) continue;
      const promoRaw = block.match(/promotionDiscounts: JSON\.parse\('([^']+)'\)/);
      const promos = promoRaw ? json(promoRaw[1]) : {};
      const term = TERMS.find(([k]) => bdt[k] && Number(bdt[k]) > 0);
      if (!term) continue;
      const [cycle, months] = term;
      const regular = Number(bdt[cycle]);
      const pct = promos?.[cycle]?.auto_apply ? Number(promos[cycle].percentage) : 0;

      const article = block.slice(block.search(/<h3/));
      const body = toText(article.replace(/<script[\s\S]*?<\/script>/g, " ")).replace(/\{[^}]*\}/g, " ");
      const { specs, features } = page.category === "vps" ? vpsSpecs({ body }) : page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      if (page.category === "vps" && !specs.ramGB) continue; // add-on cards, not plans

      plans.push({
        name: (page.prefix ?? "") + toText(name[1]).trim(),
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({
          total: regular * (1 - pct / 100),
          months,
          renewalTotal: regular,
          list: Number(bdt.monthly) > 0 ? Number(bdt.monthly) : null,
          ...(pct ? { note: `Intro price includes the ${pct}% discount the page applies automatically to the first ${months}-month term.` } : {}),
        }),
        specs,
        features,
        locations: page.locations ?? (page.category === "bdix" ? ["BD"] : ["BD", "US", "SG"]),
      });
    }
  }
  return plans;
}

// Dedicated: https://limda.net/dedicated-server lists Dhaka (BD) and Phoenix (US) servers.
// Each card: prices: JSON.parse('{"BDT":{"monthly":19500,"annually":214500,...}}'),
// locations: JSON.parse('["BD"]'), <h4>2× Intel Xeon E5-2667 v4</h4>, "16 cores / 32 threads",
// "1 Gbps port · 30 TB transfer", then Memory and Storage ("Configured to order" = not fixed).
// The monthly price is recorded; longer terms are noted.
const DEDICATED_URL = "https://limda.net/dedicated-server";
const CITY = { BD: "Dhaka", US: "Phoenix" };

async function collectDedicated() {
  const html = await fetchPage(DEDICATED_URL);
  const plans = [];
  for (const block of html.split(/(?=prices: JSON\.parse\(')/).slice(1)) {
    const bdt = json(block.match(/prices: JSON\.parse\('([^']+)'\)/)[1]).BDT ?? {};
    const monthly = Number(bdt.monthly);
    const name = block.match(/<h4[^>]*>([^<]+)<\/h4>/)?.[1];
    if (!(monthly > 0) || !name) continue;
    const where = json(block.match(/locations: JSON\.parse\('([^']+)'\)/)?.[1] ?? "[]");
    const text = toText(block.slice(block.search(/<h4/)));
    const ct = text.match(/(\d+) cores \/ (\d+) threads/);
    const transfer = text.match(/([\d.]+) (TB|GB) transfer/);
    const field = (label) => text.match(new RegExp(`${label} (.+?)(?= Storage | ৳|$)`))?.[1] ?? "";
    const model = toText(name).trim().replace(/^2× /, "Dual ");
    const { specs, features } = dedicatedSpecs({
      model,
      cores: ct?.[1],
      threads: ct?.[2],
      ram: field("Memory").match(/(\d+) GB/)?.[1],
      disks: /Configured to order/.test(field("Storage")) ? "" : field("Storage"),
      bandwidthGB: transfer ? toGB(transfer[1], transfer[2]) : null,
    });
    const longer = [["annually", "a year"], ["biennially", "2 years"]]
      .filter(([k]) => Number(bdt[k]) > 0)
      .map(([k, label]) => `৳${Number(bdt[k]).toLocaleString("en-US")} for ${label}`);
    plans.push({
      name: `${model.replace("Intel ", "")} (${where.map((c) => CITY[c] ?? c).join(", ")})`,
      category: "dedicated",
      currency: "BDT",
      url: DEDICATED_URL,
      price: termPrice({
        total: monthly,
        months: 1,
        note: `Monthly price${longer.length ? `; paying ahead costs ${longer.join(" or ")}` : ""}.${specs.storageGB == null ? " Disks are chosen when ordering." : ""}`,
      }),
      specs,
      features,
      locations: where,
    });
  }
  return uniqueNames(plans);
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectDedicated())];
}
