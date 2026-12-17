import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Shared and reseller cards come twice, monthly then yearly, in USD: "Starter Launch one fast website ... $ 44.4 /yr Save
// up to 55% $ 20.0 /yr Use code HY55 at checkout Get Started Regular renewal pricing applies after the first order.
// 1 website 3 GB SSD storage 150 GB bandwidth ... 30-day money-back guarantee". The yearly price with the page's code is
// used, renewing at the regular yearly price (as the page says).
const PAGES = [
  { url: "https://hostyap.com/shared-hosting", category: "shared" },
  { url: "https://hostyap.com/reseller-hosting", category: "reseller" },
];
const CARD = /(?<=(?:guarantee|protection|save \d+%|Most popular) )(\w+) [A-Z][^$]*?\$ ([\d,.]+) \/yr Save up to \d+% \$ ([\d,.]+) \/yr Use code (\w+) at checkout Get Started Regular renewal pricing applies after the first order\. (.*?(?:guarantee|protection))/g;

async function collectHosting() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const [, name, regular, intro, code, raw] = m;
      const body = raw.split(/ (?:Frequently|FAQ|Compare|Why )/)[0]
        .replace(/(\d+) websites?/i, "$1 Websites")
        .replace(/(\d+) GB (SSD|NVMe) storage/i, "$1 GB $2 Storage")
        .replace(/([\d.]+) TB bandwidth/i, (_, n) => `${n * 1000} GB Bandwidth`)
        .replace(/(\d+) GB bandwidth/i, "$1 GB Bandwidth");
      const spec = page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      plans.push({
        name: page.category === "reseller" ? `Reseller ${name}` : name,
        category: page.category,
        currency: "USD",
        url: page.url,
        price: termPrice({ total: num(intro), months: 12, renewalTotal: num(regular), renewalMonths: 12, note: `First year with code ${code} (shown on the page); renews at the regular $${regular}/yr.` }),
        specs: spec.specs,
        features: [...new Set([...spec.features, "cpanel"])],
        locations: [],
      });
    }
  }
  return plans;
}

// VPS: "Starter NVMe Basic configuration CPU 2 vCPU RAM 2 GB Disks 40 GB NVMe Starting from $ 9.0 Monthly Configure".
const VPS_URL = "https://hostyap.com/vps-hosting";
const VPS = /(\w+) NVMe Basic configuration CPU (\d+) vCPU RAM (\d+) GB Disks (\d+) GB NVMe Starting from \$ ([\d.]+) Monthly/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  return [...text.matchAll(VPS)].map((m) => ({
    name: `VPS ${m[1]}`,
    category: "vps",
    currency: "USD",
    url: VPS_URL,
    price: termPrice({ total: num(m[5]), months: 1, note: '"Starting from" monthly price.' }),
    ...vpsSpecs({ body: "Full Root Access", cpu: m[2], ram: m[3], storage: m[4], storageType: "NVMe", bandwidth: "unmetered" }),
    locations: [],
  }));
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps())];
}
