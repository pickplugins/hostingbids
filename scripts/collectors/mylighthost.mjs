import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs } from "../lib/html.mjs";

// Cards, monthly billing in USD (the page's default): "Economy $2.59 / month Standard renewal: $2.98 / month. Taxes,
// options, and eligible discounts confirmed at checkout. -------- 1cPanel & FTP You can Host 1 WebSite 10 GB SSD Storage
// ... Choose Economy →". The intro price includes the page's recurring shared-hosting code.
const PAGES = [
  { url: "https://mylighthost.com/world/shared-hosting", category: "shared" },
  { url: "https://mylighthost.com/world/vps-server", category: "vps" },
  { url: "https://mylighthost.com/world/reseller-hosting", category: "reseller" },
];
const CARD = /([A-Z][\w ]*?) \$([\d.]+) \/ month Standard renewal: \$([\d.]+) \/ month\. Taxes, options, and eligible discounts confirmed at checkout\. (.*?) Choose \1 →/g;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const [, name, intro, renewal, raw] = m;
      const body = raw
        .replace(/You can Host (\d+) WebSite/i, "$1 Websites")
        .replace(/(\d+) GB SSD Store/, "$1 GB SSD Storage")
        .replace(/Bandwidth (\d+) TB/, (_, n) => `${n * 1000} GB Bandwidth`)
        .replace(/Separate cPanel Accounts (\d+|Unlimited)/, "$1 cPanel Accounts")
        .replace(/(\d+) ?vCores? /, "$1 vCPU ")
        .replace(/(\d+) GB SSD(?! Storage)/, "$1 GB SSD Storage")
        .replace(/Unlimited traffic/, "Unmetered Bandwidth");
      const spec = page.category === "vps" ? vpsSpecs({ body: `${body} root access` }) : page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      const loc = page.category === "reseller" && /Germany/.test(name) ? ["DE"] : [];
      plans.push({
        name: page.category === "vps" || /Reseller/.test(name) ? name : page.category === "reseller" ? `Reseller ${name}` : name,
        category: page.category,
        currency: "USD",
        url: page.url,
        price: { introMonthly: num(intro), renewalMonthly: num(renewal), termMonths: 1, upfront: num(intro), listMonthly: null },
        specs: spec.specs,
        features: page.category === "vps" ? spec.features : [...new Set([...spec.features, "cpanel"])],
        locations: loc,
      });
    }
  }
  return plans;
}
