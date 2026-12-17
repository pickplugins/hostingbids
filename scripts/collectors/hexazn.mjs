import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// Prices are in USD, monthly, and the page's currency switch defaults to USD: "Starter For your every hosting need
// --> $1.99 /monthly 1 Core Processor 1 GB RAM 10 GB PCIe Gen 4.0 NVMe SSD Host 5 Websites/Domains 25 Email Accounts
// ... 750 GB Bandwidth Daily Backup Get Started". The coupon shown above the cards (30% off) isn't applied.
const PAGES = [
  { url: "https://hexazn.com/web-hosting", category: "bdix" },
  { url: "https://hexazn.com/reseller-hosting", category: "reseller" },
  { url: "https://hexazn.com/bdix-vps", category: "vps" },
];
// Card names come before a short description ("Start Up For every startup needs", "vOne Beginner").
const CARD = /^(.*?) (?:(?:For|Any|Affordable)\b[^$]*?|[A-Z][\w-]+ )?(?:--> )?\$([\d.]+) \/monthly (.*)$/;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const t = text.slice(text.indexOf("Select Currency USD BDT") + "Select Currency USD BDT ".length).replace(/^.*?Copy code /, "");
    for (const piece of t.split(/ Get Started /)) {
      const m = piece.match(CARD);
      if (!m) continue;
      const [, rawName, price, raw] = m;
      const body = raw
        .replace(/(\d+) Core (?:Up to [\d.]+ GHz )?Processor/, "$1 CPU Core")
        .replace(/PCIe Gen 4\.0 /, "")
        .replace(/Host (\d+) Websites\/Domains/, "$1 Websites")
        .replace(/([\d.]+) TB Transfer/, (_, n) => `${n * 1000} GB Bandwidth`)
        .replace(/Unmetered Transfer/, "Unmetered Bandwidth");
      const name = rawName.trim();
      const base = { category: page.category, currency: "USD", url: page.url, price: termPrice({ total: num(price), months: 1, note: "Monthly price; the coupon shown on the page isn't applied." }), locations: ["BD"] };
      if (page.category === "vps") {
        plans.push({ ...base, name: `BDIX VPS ${name}`, ...vpsSpecs({ body: `${body} Full Root Access` }) });
      } else if (page.category === "reseller") {
        const { specs, features } = resellerSpecs(body.replace(/(\d+) Core CPU Per cPanel/, "$1 CPU Core").replace(/(\d+) GB RAM Per cPanel/, "$1 GB RAM"));
        plans.push({ ...base, name: `Reseller ${name}`, specs, features: [...new Set([...features, "cpanel"])] });
      } else {
        const { specs, features } = readSpecs(body);
        plans.push({ ...base, name: `BDIX ${name}`, specs, features: [...new Set([...features, "litespeed"])] });
      }
    }
  }
  return plans;
}
