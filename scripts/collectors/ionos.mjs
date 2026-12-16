import { fetchPage, toText, termPrice, readSpecs } from "../lib/html.mjs";

// https://www.ionos.com/hosting/web-hosting embeds its prices as JSON
// (<script id="__prices__">): "tariff-wh-waas-cluster-s" → "Save 60% $10 $ 4 /month with a
// 1-year term Then only $8 /month". Sizes s/m/l/xl are the Essential/Starter/Plus/Ultimate cards.
const URL = "https://www.ionos.com/hosting/web-hosting";
const PLANS = [["s", "Essential"], ["m", "Starter"], ["l", "Plus"], ["xl", "Ultimate"]];

export default async function collect() {
  const html = await fetchPage(URL);
  const prices = JSON.parse(html.match(/<script id="__prices__" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  const text = toText(html).replace(/\S*(?:tw-|data-astro)\S*/g, " ").replace(/\s+/g, " ");
  const plans = [];
  for (const [size, name] of PLANS) {
    const box = prices[`tariff-wh-waas-cluster-${size}`]?.html;
    if (!box) continue;
    const t = box.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const m = t.match(/(?:\$(\d[\d.]*) )?\$ ?(\d[\d.]*) \/month with a (\d+)-year term Then only \$(\d[\d.]*) \/month/);
    if (!m) continue;
    const months = Number(m[3]) * 12;
    const at = text.indexOf(`${name} `, text.indexOf("Essential "));
    const { specs, features } = readSpecs(text.slice(at, at + 700));
    plans.push({
      name,
      category: "shared",
      currency: "USD",
      url: URL,
      price: termPrice({ total: Number(m[2]) * months, months, renewalTotal: Number(m[4]) * months, list: m[1] ? Number(m[1]) : null }),
      specs,
      features,
      locations: null,
    });
  }
  return plans;
}
