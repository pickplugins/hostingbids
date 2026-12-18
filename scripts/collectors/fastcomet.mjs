import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. FastComet (San Francisco). Shared cards: "Starter $3.99 /mo Regular price: $11.95 get started"; the comparison table below
// gives "Hosted Websites 1 1 Unlimited Unlimited SSD Storage ? 10 GB 20 GB 30 GB 40 GB Traffic ? 20480 ...", with no unit for traffic, so bandwidth is left blank. The discounted
// rate's term isn't stated; the regular price is kept as the list price. Data centres in the US, Europe and Asia.
const URL_ = "https://www.fastcomet.com/pricing";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const cards = [];
  const seen = new Set();
  for (const m of text.matchAll(/(Starter|Essential|Plus|Extra) \$([\d.]+) \/mo Regular price: \$([\d.]+)/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    cards.push(m);
  }
  const sites = (text.match(/Hosted Websites ((?:(?:\d+|Unlimited) ){4})/)?.[1] ?? "").trim().split(" ");
  const disk = [...(text.match(/SSD Storage \? ((?:\d+ GB ){4})/)?.[1] ?? "").matchAll(/(\d+) GB/g)].map((m) => num(m[1]));
  return cards.map((m, i) => ({
    name: m[1], category: "shared", currency: "USD", url: URL_,
    price: { ...termPrice({ total: Number(m[2]), months: 1, list: Number(m[3]) }), renewalMonthly: null, note: `Discounted monthly rate ($${m[3]}/mo regular); billing term and renewal not stated.` },
    specs: { websites: sites[i] === "Unlimited" ? "unlimited" : num(sites[i]), storageGB: disk[i] ?? null, storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: null },
    features: ["free-ssl", "cpanel", "daily-backups", "free-migration"], locations: [],
  }));
}
