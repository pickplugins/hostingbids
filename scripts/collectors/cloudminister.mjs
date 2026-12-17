import { fetchPage, num, termPrice } from "../lib/html.mjs";

// The plan cards are built from JSON in the page (Next.js data, with escaped quotes): "plan":[{"title":"Startup Shared
// Hosting","pricing":{"6 Months":{...},"1 year":{"currentPrice":"₹ 3,360.00 ","normalPrice":"₹ 4,368.00"},...,"3 Years":
// {"currentPrice":"₹ 7,200.00 ","normalPrice":"₹ 10,800.00"}},"features":[{"text":"1 Websites"},...]}]. Shared and
// reseller prices are totals for the term; the 3-year term (the page's default) is used. VPS prices are monthly rates
// per term ("1 Month", ..., "3 Years"); the 1-month rate is used. Renewal prices aren't given.
const PAGES = [
  { url: "https://cloudminister.com/linux-shared-hosting/", category: "shared" },
  { url: "https://cloudminister.com/linux-reseller-hosting/", category: "reseller" },
  { url: "https://cloudminister.com/linux-vps-server/", category: "vps" },
];
const REGIONS = { India: "IN", USA: "US", Singapore: "SG", SG: "SG", Germany: "DE", GER: "DE" };

function plansIn(html) {
  const s = html.replace(/\\"/g, '"');
  const out = [];
  let i = 0;
  while ((i = s.indexOf('"plan":[', i)) >= 0) {
    let depth = 0;
    let j = i + 7;
    for (; j < s.length; j++) {
      if (s[j] === "[") depth++;
      else if (s[j] === "]" && --depth === 0) break;
    }
    try {
      out.push(...JSON.parse(s.slice(i + 7, j + 1)));
    } catch {
      // not plan data
    }
    i = j;
  }
  return out;
}

const amount = (s) => num(String(s ?? "").replace(/[₹\s]/g, ""));
const feature = (list, re) => list.map((f) => f.text.trim().match(re)).find(Boolean);

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    for (const p of plansIn(await fetchPage(page.url))) {
      const f = p.features ?? [];
      const storage = feature(f, /^(\d+) GB (NVME SSD|SSD)/i);
      const ramRaw = feature(f, /^(\d+) (MB|GB) RAM/i);
      const ram = ramRaw ? num(ramRaw[1]) / (ramRaw[2].toUpperCase() === "MB" ? 1024 : 1) : null;
      const unlimitedBw = f.some((x) => /Unlimited Bandwidth/i.test(x.text));
      if (page.category === "vps") {
        const rate = amount(p.pricing?.["1 Month"]?.currentPrice);
        const long = amount(p.pricing?.["3 Years"]?.currentPrice);
        if (!rate) continue;
        const region = Object.entries(REGIONS).find(([k]) => p.region === k || p.title.includes(` ${k} `))?.[1];
        plans.push({
          name: p.title,
          category: "vps",
          currency: "INR",
          url: page.url,
          price: termPrice({ total: rate, months: 1, note: `Monthly price${long ? `; ₹${long.toLocaleString("en-IN")}/mo on a 3-year term` : ""}. Managed, with free account setup.` }),
          specs: { websites: null, storageGB: storage ? num(storage[1]) : null, storageType: storage?.[2].toUpperCase().includes("NVME") ? "NVMe" : "SSD", ramGB: ram, vcpu: num(feature(f, /^(\d+) vCPU/i)?.[1]) || null, bandwidthGB: unlimitedBw ? "unmetered" : null, emailAccounts: null },
          features: ["ssh", "managed"],
          locations: region ? [region] : [],
        });
        continue;
      }
      const term = p.pricing?.["3 Years"];
      if (!term) continue;
      const total = amount(term.currentPrice);
      const list = amount(term.normalPrice);
      const sites = feature(f, /^(?:Host )?(\d+|Unlimited) (?:Websites|Domains)/i)?.[1];
      const mail = feature(f, /^(\d+|Unlimited) Email/i)?.[1];
      const accounts = feature(f, /^(\d+) Cpanel Accounts/i)?.[1];
      const count = (v) => (v == null ? null : /unlimited/i.test(v) ? "unlimited" : num(v));
      plans.push({
        name: p.title.replace(/ (Shared|Reseller) Hosting$/, ""),
        category: page.category,
        currency: "INR",
        url: page.url,
        price: { ...termPrice({ total, months: 36, list: list ? Math.round((list / 36) * 100) / 100 : null }), renewalMonthly: null, note: "3-year price; the page doesn't say what it renews at." },
        specs: {
          websites: count(sites),
          ...(page.category === "reseller" ? { accounts: count(accounts) } : {}),
          storageGB: storage ? num(storage[1]) : null,
          storageType: "SSD",
          ramGB: ram,
          vcpu: null,
          bandwidthGB: unlimitedBw ? "unmetered" : null,
          emailAccounts: count(mail),
        },
        features: page.category === "reseller" ? ["free-ssl", "cpanel"] : ["email", "cpanel"],
        locations: ["IN"],
      });
    }
  }
  return plans;
}
