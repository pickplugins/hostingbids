import { fetchPage, toText, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Cards end in "Buy Now": "Starter BDIX ৳199 Monthly USD $1.99 Billing Monthly (৳199) 3 Months (৳599) 6 Months (৳1199)
// Yearly (৳2399) 2 Years (৳4799) 3 Years (৳7199) 15GB NVMe SSD Storage 3 Addon Domain ...". Some cards only offer
// monthly billing ("৳200 Monthly USD $2.00 2400/year Billing Monthly (৳200) 10 GB NVMe Space 2 Core CPU ...").
// The yearly price is used where there is one, else the monthly price. The pages don't say what plans renew at.
const PAGES = [
  { url: "https://ummahhostbd.com/services/Web-Hosting-2026", category: "bdix", name: /(\w+) BDIX ৳/, label: (m) => `BDIX ${m[1]}` },
  { url: "https://ummahhostbd.com/services/BDIX-Hosting", category: "bdix", name: /INTEL ?(\d+) ?GB HOST ৳/, label: (m) => `BDIX Intel ${m[1]} GB` },
  { url: "https://ummahhostbd.com/services/BDIX-Reseller-Hosting", category: "reseller", name: /BDIX U[HM] (\d+) ৳/, label: (m) => `Reseller BDIX ${m[1]}` },
  { url: "https://ummahhostbd.com/services/BDIX-VPS", category: "vps", name: /BDIX-VPS (\d+) ৳/, label: (m) => `BDIX VPS ${m[1]}` },
];
const PRICE = /৳([\d,]+) Monthly USD \$[\d.]+ (?:[\d,]+\/year )?Billing Monthly \(৳[\d,]+\)(.*?)$/;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const piece of text.split(/ Buy Now /)) {
      const name = piece.match(page.name);
      const m = piece.slice(name?.index ?? 0).match(PRICE);
      if (!name || !m) continue;
      const monthly = Number(m[1].replace(/,/g, ""));
      const yearly = m[2].match(/Yearly \(৳([\d,]+)\)/);
      const body = m[2]
        .replace(/^.*?\)(?= \d)/, (s) => (/Years? \(/.test(s) ? "" : s))
        .replace(/(\d+) ?GB NVMe (?:SSD |PCI Gen 4 )?(?:Space|Storage)?/, "$1 GB NVMe Storage")
        .replace(/(\d+) (?:vCore )?CPU (?:Core|Power)/, "$1 CPU Core")
        .replace(/(\d+) ?GB RAM(?: Allocation| DDR4)?/, "$1 GB RAM")
        .replace(/([\d.]+) ?TB (?:Monthly )?Bandwidth/, (_, n) => `${Number(n) * 1000} GB Bandwidth`)
        .replace(/(\d+) ?GB Monthly Bandwidth/, "$1 GB Bandwidth")
        .replace(/(\d+) Domain Hosting/, "$1 Websites")
        .replace(/(\d+) Business Emails/, "$1 Email Accounts");
      const year = yearly ? Number(yearly[1].replace(/,/g, "")) : null;
      // A yearly price below twelve months' worth is a discount, whose renewal the page doesn't give.
      const price = !year
        ? termPrice({ total: monthly, months: 1, note: "Monthly price." })
        : year < monthly * 12 * 0.97
          ? { ...termPrice({ total: year, months: 12, list: monthly }), renewalMonthly: null, note: `Yearly price (৳${monthly}/mo billed monthly); the page doesn't say what it renews at.` }
          : termPrice({ total: year, months: 12, note: "Yearly price, the same as twelve months." });
      const spec = page.category === "vps" ? vpsSpecs({ body }) : page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      plans.push({
        name: page.label(name),
        category: page.category,
        currency: "BDT",
        url: page.url,
        price,
        specs: spec.specs,
        features: page.category === "vps" ? spec.features : [...new Set([...spec.features, "cpanel"])],
        locations: ["BD"],
      });
    }
  }
  return plans;
}
