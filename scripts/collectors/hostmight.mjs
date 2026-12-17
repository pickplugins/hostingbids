import { fetchPage, toText, num, readSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Cards end in "Get Started Now": "Starter Host 1 Websites 5 GB Disk Space 250 GB Data Transfer Unlimited Emails 1GB RAM
// Limit CPU Cores 1 Core ... Regularly tk. 2000 On Sale - Save 50% tk. 1000 /Year". VPS cards: "Starter Full Root Access
// 1 CPU Cores 1 GB RAM / Memory 25 GB Pure SSD Disk 1000 GB Data Transfer Regularly tk. 800 tk 600 /Mo".
// The sale price is used; the "Regularly" price is kept as the list price. The page doesn't say what plans renew at.
// The reseller page is left out: its cards show only the regular price ("Regularly tk. 12,000 On Sale - Save tk. 12,000").
const PAGES = [
  { url: "https://hostmight.com/web-hosting.html", category: "shared", locations: [] },
  { url: "https://hostmight.com/bdix-hosting.html", category: "bdix", locations: ["BD"] },
  { url: "https://hostmight.com/vps.html", category: "vps", locations: [] },
];
const CARD = /(?:^|\. |Best )([\w-]+) ((?:Host \d|Full Root).*?) Regularly tk\. ?([\d,]+) (?:On Sale - Save \d+% )?tk\.? ([\d,]+) \/(Year|Mo)/;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const piece of text.split(/ Get Started Now ?/)) {
      const m = piece.match(CARD);
      if (!m) continue;
      const [, name, raw, regular, sale, per] = m;
      const months = per === "Year" ? 12 : 1;
      const body = raw
        .replace(/(\d+) ?GB RAM Limit/, "$1 GB RAM")
        .replace(/(\d+) GB RAM \/ Memory/, "$1 GB RAM")
        .replace(/CPU Cores (\d+) Core/, "$1 CPU Core")
        .replace(/(\d+) CPU Cores/, "$1 CPU Core")
        .replace(/Pure SSD Disk/, "SSD Storage")
        .replace(/Data Transfer/, "Bandwidth");
      const spec = page.category === "vps" ? vpsSpecs({ body }) : readSpecs(body);
      plans.push({
        name: page.category === "bdix" ? name.replace(/^BDIX-/, "BDIX ") : page.category === "vps" ? `VPS ${name}` : name,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: {
          ...termPrice({ total: num(sale), months, list: Math.round((num(regular) / months) * 100) / 100 }),
          renewalMonthly: null,
          note: `Sale price, billed ${months === 12 ? "yearly" : "monthly"} (regularly ৳${regular}); the page doesn't say what it renews at.`,
        },
        specs: spec.specs,
        features: page.category === "vps" ? spec.features : [...new Set([...spec.features, "cpanel"])],
        locations: page.locations,
      });
    }
  }
  return plans;
}
