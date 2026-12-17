import { fetchPage, toText, num, readSpecs, resellerSpecs } from "../lib/html.mjs";

// Shared and BDIX: each plan's order link carries its prices, "/order/configure?pid=313&name=Web+Hosting+-+Basic
// &currency=BDT&monthly=799&annually=2995&triennially=5364". The cards say the 3-year price is "Same price on
// renewal, limited time". The feature lists follow in plan order: "Features 20 GB NVMe Storage ... 2 Domain Hosted".
const PAGES = [
  { url: "https://hostnin.com/hosting/web-hosting", category: "shared", locations: [] },
  { url: "https://hostnin.com/hosting/bdix-hosting", category: "bdix", locations: ["BD"] },
];
const ORDER = /\/order\/configure\?pid=\d+&(?:amp;)?name=([^&]+)&(?:amp;)?currency=BDT&(?:amp;)?monthly=(\d+)&(?:amp;)?annually=(\d+)&(?:amp;)?triennially=(\d+)/g;

async function collectHosting() {
  const plans = [];
  for (const page of PAGES) {
    const html = await fetchPage(page.url);
    const text = toText(html);
    const bodies = text.split(/ Features (?=\d+ GB)/).slice(1).map((b) => b.split(/ Features | Choose Your Perfect Plan/)[0]);
    const orders = [...new Map([...html.matchAll(ORDER)].map((m) => [m[1], m])).values()];
    orders.forEach((m, i) => {
      const name = decodeURIComponent(m[1].replace(/\+/g, " ")).replace(/^.* - /, "");
      const [monthly, triennial] = [num(m[2]), num(m[4])];
      const body = bodies[i] ?? "";
      const { specs, features } = readSpecs(body.replace(/(\d+|Unlimited) Domain Hosted/, "$1 Websites"));
      plans.push({
        name: `${page.category === "bdix" ? "BDIX " : ""}${name}`,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: {
          introMonthly: Math.round((triennial / 36) * 100) / 100,
          renewalMonthly: Math.round((triennial / 36) * 100) / 100,
          termMonths: 36,
          upfront: triennial,
          listMonthly: monthly,
          note: `3-year price; the page says it renews at the same price ("limited time"). Monthly billing is ৳${monthly}/mo.`,
        },
        specs,
        features: [...new Set([...features, "free-ssl", "cpanel"])],
        locations: page.locations,
      });
    });
    // Order links and feature lists must line up, or the specs would land on the wrong plan.
    if (orders.length !== bodies.length) throw new Error(`${page.url}: ${orders.length} order links but ${bodies.length} feature lists`);
  }
  return plans;
}

// Reseller: "Starter Perfect for beginners ৳ 4,999 $ 49.99 Save 50 % ৳ $ 2,500 25.00 /mo Select Plan ৳29,994 billed every
// year ... Features 50 GB NVMe SSD Storage 1000 GB Bandwidth 15 Accounts 1 GB RAM / Account 1 Core CPU / Account ...".
const RESELLER_URL = "https://hostnin.com/hosting/reseller-hosting";
const RESELLER = /(?<=Billing |Popular |Retention )(\w+) [A-Z][a-z]+(?: [a-z]+)* ৳ ([\d,]+) \$ [\d.]+ Save \d+ % ৳ \$ ([\d,]+) [\d.]+ \/mo Select Plan ৳([\d,]+) billed every year .*? Features (.*?)(?= Most Popular | \w+ [A-Z][a-z]+(?: [a-z]+)* ৳ [\d,]+ \$|$)/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  const t = text.slice(text.indexOf("Choose Your Perfect Plan"));
  return [...t.matchAll(RESELLER)].map((m) => {
    const body = m[5].split(/ Backup Retention/)[0];
    const { specs, features } = resellerSpecs(body.replace(/(\d+) GB RAM \/ Account/, "$1 GB RAM").replace(/(\d+) Core CPU \/ Account/, "$1 vCPU"));
    return {
      name: `Reseller ${m[1]}`,
      category: "reseller",
      currency: "BDT",
      url: RESELLER_URL,
      price: {
        introMonthly: Math.round((num(m[4]) / 12) * 100) / 100,
        renewalMonthly: null,
        termMonths: 12,
        upfront: num(m[4]),
        listMonthly: num(m[2]),
        note: `Yearly price (half the ৳${m[2]}/mo monthly rate); the page doesn't say what it renews at.`,
      },
      specs,
      features: [...new Set([...features, "cpanel"])],
      locations: [],
    };
  });
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectReseller())];
}
