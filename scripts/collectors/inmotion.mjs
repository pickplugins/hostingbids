import { fetchPage, toText, num } from "../lib/html.mjs";

// Each shared plan card lists four billing terms (3 years first), then specs:
// "Launch For your first ... $3.49 /mo Renews at $13.99 /mo Select ... 2 Websites 100GB NVMe Storage"
const URL = "https://www.inmotionhosting.com/shared-hosting";
const PLAN = /\b(Core|Launch|Power|Pro) For [^$]{0,120}?\$([\d.]+) \/mo Renews at \$([\d.]+) \/mo/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  const seen = new Set();

  for (const m of text.matchAll(PLAN)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);

    /* The card runs until the next plan's name. */
    const rest = text.slice(m.index + m[0].length, m.index + 1500);
    const next = rest.search(/\b(Core|Launch|Power|Pro) For /);
    const body = next > 0 ? rest.slice(0, next) : rest;

    const websites = body.match(/(\d+|Unlimited) Websites/i);
    const storage = body.match(/(\d+|Unlimited) ?GB (NVMe|SSD)/i);
    const cpu = body.match(/(\d+) vCPU/i);
    const ram = body.match(/(\d+) ?GB RAM/i);

    const features = ["free-ssl", "email", "ssh"];
    if (/Free Domain/i.test(body)) features.push("free-domain");

    plans.push({
      name: m[1],
      category: "shared",
      url: URL,
      price: {
        introMonthly: num(m[2]),
        renewalMonthly: num(m[3]),
        termMonths: 36, // the first price in each card is the 3-year term
        upfront: Math.round(num(m[2]) * 36 * 100) / 100,
        listMonthly: null,
      },
      specs: {
        websites: websites ? (/unlimited/i.test(websites[1]) ? "unlimited" : Number(websites[1])) : null,
        storageGB: storage && !/unlimited/i.test(storage[1]) ? Number(storage[1]) : null,
        storageType: storage ? (/nvme/i.test(storage[2]) ? "NVMe" : "SSD") : null,
        ramGB: ram ? Number(ram[1]) : null,
        vcpu: cpu ? Number(cpu[1]) : null,
        bandwidthGB: /Unmetered Bandwidth/i.test(body) ? "unmetered" : null,
        emailAccounts: "unlimited",
      },
      features,
    });
  }

  return plans;
}
