import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Cards, monthly in BDT: "Starter ৳ 80 /Month 1 GB Storage 20GB Bandwidth 100 Email Accounts Host 1 Domain Free SSL
// Certificate LiteSpeed with LSCache Order Now". VPS: "KVM SSD 1 ৳1500 / Month 40 GB SSD NVMe Storage 2 GB Ram 250 mbps
// unlimited Traffic 1 vCPU Full Root Access Order Now". Reseller: "Resell 1 ৳ 1000 /Month 20 GB Storage 200 GB Bandwidth
// 20 cPanel Accounts ...".
const PAGES = [
  { url: "https://bdwebtech.com/shared-hosting/", category: "shared", locations: [] },
  { url: "https://bdwebtech.com/bdix-ssd-nvme-hosting/", category: "bdix", locations: ["BD"] },
  { url: "https://bdwebtech.com/kvm-ssd-vps/", category: "vps", locations: [] },
  { url: "https://bdwebtech.com/reseller-hosting/", category: "reseller", locations: [] },
];
const CARD = /(?<=(?:Hosting!|Order Now|Servers - powered by KVM & SSD) )([\w-]+(?: [\w-]+){0,2}) ৳ ?([\d,]+) \/ ?Month (.*?) Order Now/gi;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const body = m[3]
        .replace(/(\d+) ?GB Bandwidth/, "$1 GB Bandwidth")
        .replace(/(\d+) TB Bandwidth/, (_, n) => `${n * 1000} GB Bandwidth`)
        .replace(/(\d+) GB SSD NVMe Storage/, "$1 GB NVMe Storage")
        .replace(/(\d+) GB Ram/i, "$1 GB RAM")
        .replace(/unlimited Traffic/, "Unmetered Bandwidth")
        .replace(/Host (\d+) Domains?/, "$1 Websites");
      const spec = page.category === "vps" ? vpsSpecs({ body }) : page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      const name = m[1].replace(/^BDIX[- ]/, "");
      plans.push({
        name: page.category === "bdix" ? `BDIX ${name}` : page.category === "reseller" ? `Reseller ${name.replace(/^Resell /, "")}` : name,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: termPrice({ total: num(m[2]), months: 1, note: "Monthly price." }),
        specs: spec.specs,
        features: page.category === "vps" ? spec.features : [...new Set([...spec.features, "cpanel", "litespeed"])],
        locations: page.locations,
      });
    }
  }
  return plans;
}
