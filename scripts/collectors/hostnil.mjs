import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Card: "Star A Perfect for personal websites, portfolios, and small businesses. ৳1,195 ৳ 837 /yearly /yr 30% OFF ৳837 —
// Annually Monthly ৳164 ৳164 Annually 30% OFF ৳1,195 ৳837 Biennially ... Buy Now Get it for ৳70/month. Renews at
// ৳100/month. Hosting Toolkit 10 GB Space (NVMe) ... Single Domain Host ... 30 GB Bandwidth ...". The yearly price is used,
// renewing at the yearly list price; the features follow "Buy Now" up to the next card.
const PAGES = [
  { url: "https://hostnil.com/standard-web-hosting/", category: "shared", prefix: "" },
  { url: "https://hostnil.com/budget-web-hosting/", category: "shared", prefix: "", locations: ["SG"] }, // "Singapore Cloud Server"
  { url: "https://hostnil.com/unmanaged-cloud-vps/", category: "vps", prefix: "BDIX VPS " },
  { url: "https://hostnil.com/reseller-hosting/", category: "reseller", prefix: "Reseller " },
];
const HEAD = /(\w+(?: [A-Z])?)(?: Popular)? ([A-Z][a-z]+(?: [^\s.৳A-Z][^\s.৳]*)*\.) ৳[\d,]+ ৳ [\d,]+ \/(?:yearly|monthly)/;
const YEAR = /Annually (?:\d+% OFF )?৳([\d,]+) ৳([\d,]+)/;
const MONTH = /Monthly (?:\d+% OFF )?৳([\d,]+) ৳([\d,]+)/;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const pieces = text.split(/ Buy Now /);
    for (let i = 0; i < pieces.length - 1; i++) {
      const head = pieces[i].match(HEAD);
      const year = pieces[i].slice(head?.index ?? 0).match(YEAR);
      if (!head || !year) continue;
      const month = pieces[i].slice(head.index).match(MONTH);
      const next = pieces[i + 1].match(HEAD);
      const raw = pieces[i + 1].slice(0, next?.index ?? 3000)
        .replace(/(\d+) GB Space \(NVMe\)/, "$1 GB NVMe Storage")
        .replace(/(\d+) GB SSD \(Gen4 NVMe\)/, "$1 GB NVMe Storage")
        .replace(/(\d+) vCPU (?:Power )?(?:\(up to [\d.]+GHz\) )?/, "$1 vCPU ")
        .replace(/(\d+) GB RAM (?:\(DDR\d\) |Per cPanel )?/, "$1 GB RAM ")
        .replace(/(Single|\d+) Websites?(?: Host)?|(Single|Unlimited|\d+) Domain Host/, (_, a, b) => `${/Single/.test(a ?? b) ? 1 : a ?? b} Websites`)
        .replace(/(\d+|Unlimited) Business E-mail/, "$1 Email Accounts")
        .replace(/(\d+) cPanel Account\b/, "$1 cPanel Accounts");
      const [list, price] = [num(year[1]), num(year[2])];
      const spec = page.category === "vps" ? vpsSpecs({ body: raw }) : page.category === "reseller" ? resellerSpecs(raw) : readSpecs(raw);
      plans.push({
        name: page.prefix + head[1],
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: price, months: 12, renewalTotal: list, renewalMonths: 12, list: month ? num(month[2]) : null }),
        specs: spec.specs,
        features: page.category === "vps" ? spec.features : [...new Set([...spec.features, "cpanel"])],
        locations: page.locations ?? (page.category === "vps" ? ["BD"] : []),
      });
    }
  }
  return plans;
}
