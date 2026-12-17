import { fetchPage, toText, num, readSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Cards give USD and BDT; the BDT price is used: "Shared-1 Shared Hosting 2 GB Disk Space 200 GB Bandwidth Single Domain
// $1.50 /month BDT. 150 ORDER NOW", "VPS-1 SSD KVM VPS 1 Core CPU 1 GB RAM 20 GB SSD Disk 1 TB Bandwidth $5.00 /month
// BDT. 450 ORDER NOW". The "reseller" page sells small single-site packages, not reseller accounts, so it isn't read.
const PAGES = [
  { url: "https://bdwebhost.com/shared-hosting", category: "shared", re: /(Shared-\d+) Shared Hosting (.*?) \$[\d.]+ \/month BDT\. ?([\d,]+) ORDER NOW/g },
  { url: "https://bdwebhost.com/vps-hosting", category: "vps", re: /(VPS-\d+) SSD KVM VPS (.*?) \$[\d.]+ \/month BDT\. ?([\d,]+) ORDER NOW/g },
];

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(page.re)) {
      const body = m[2]
        .replace(/(\d+) Cores? CPU/, "$1 CPU Core")
        .replace(/(\d+) GB SSD Disk/, "$1 GB SSD Storage")
        .replace(/(\d+) TB Bandwidth/, (_, n) => `${n * 1000} GB Bandwidth`)
        .replace(/(\d+|unlimited) Domains/i, "$1 Websites");
      const spec = page.category === "vps" ? vpsSpecs({ body: `${body} root access` }) : readSpecs(body);
      plans.push({
        name: m[1].replace("-", " "),
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[3]), months: 1, note: "Monthly price." }),
        specs: { ...spec.specs, storageType: "SSD" },
        features: page.category === "vps" ? spec.features : [...new Set([...spec.features, "cpanel"])],
        locations: [],
      });
    }
  }
  return plans;
}
