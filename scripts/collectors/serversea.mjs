import { fetchPage, toText, num } from "../lib/html.mjs";

// PKR, Lahore (since 2003). Cards show a discounted and a regular monthly price and the total saving: "12 % Discount Bronze Price
// (per month) Rs. 567 Rs. 642 SAVE Rs. 2,700 ... Web Space 2 GB SSD Band width 10 GB ... Email Accounts 5 ... No. of Websites to
// Host 1 ... Buy Now". The saving is 36 months of the difference (642 - 567 = 75; 75 x 36 = 2,700) on every shared, WordPress
// and reseller card, so the discounted price is taken as a 36-month price that renews at the regular one. VPS cards give only the
// discounted price ("VPS B0 Price (per month) Rs. 15,033 SAVE Rs. 15,900 ... Diskspace 100 GB SSD RAM 8 GB vCPU 4 CORE ...
// Bandwidth Unlimited"). The Linux dedicated servers are all out of stock.
const PAGES = [
  { url: "https://www.serversea.pk/cheap-hosting", category: "shared" },
  { url: "https://www.serversea.pk/wordpress-hosting", category: "wordpress" },
  { url: "https://www.serversea.pk/reseller-hosting", category: "reseller" },
  { url: "https://www.serversea.pk/vps-hosting", category: "vps" },
];
const CARD = /(\d+) % Discount ([A-Z][\w ]*?) Price \(per month\) Rs\. ([\d,]+) (?:Rs\. ([\d,]+) )?SAVE Rs\. ([\d,]+) (.*?) (?:Buy Now|Out of Stock)/g;
const many = (v) => (v == null ? null : /unlimited/i.test(v) ? "unlimited" : num(v));
const round = (n) => Math.round(n * 100) / 100;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const [, pct, name, low, high, save, body] = m;
      const intro = num(low);
      const regular = high ? num(high) : null;
      const months = regular && Math.abs((regular - intro) * 36 - num(save)) <= 100 ? 36 : null;
      const price = months
        ? { introMonthly: intro, renewalMonthly: regular, termMonths: 36, upfront: round(intro * 36), listMonthly: regular, note: `${pct}% off for 36 months (the saving shown, Rs. ${save}, is 36 months of the difference); renews at Rs. ${high}/month.` }
        : { introMonthly: intro, renewalMonthly: null, termMonths: null, upfront: null, listMonthly: regular, note: `Monthly price with its ${pct}% discount; the page doesn't say which term it needs or what it renews at.` };
      if (page.category === "vps") {
        plans.push({
          name,
          category: "vps",
          currency: "PKR",
          url: page.url,
          price,
          specs: { websites: null, storageGB: num(body.match(/Diskspace (\d+) GB/)?.[1]), storageType: "SSD", ramGB: num(body.match(/RAM (\d+) GB/)?.[1]), vcpu: num(body.match(/vCPU (\d+) CORE/)?.[1]), bandwidthGB: /Bandwidth Unlimited/.test(body) ? "unmetered" : null, emailAccounts: null },
          features: ["ssh", "root-access", "cpanel"],
          locations: [],
        });
        continue;
      }
      const disk = body.match(/(?:Web ?[Ss]pace|Diskspace) (\d+) GB/)?.[1];
      const bw = body.match(/Band ?width (\d+(?= GB)|Unlimited)/)?.[1];
      const sites = body.match(/(?:No\. of Websites to Host|Websites) (\d+|Unlimited)/)?.[1];
      plans.push({
        name: page.category === "reseller" ? name : name.trim(),
        category: page.category,
        currency: "PKR",
        url: page.url,
        price,
        specs: {
          websites: page.category === "reseller" ? null : many(sites),
          ...(page.category === "reseller" ? { accounts: many(sites) } : {}),
          storageGB: num(disk),
          storageType: "SSD",
          ramGB: num(body.match(/RAM (\d+) GB/)?.[1]),
          vcpu: null,
          bandwidthGB: bw == null ? null : /unlimited/i.test(bw) ? "unmetered" : num(bw),
          emailAccounts: many(body.match(/Email Accounts (\d+|Unlimited)/)?.[1]),
        },
        features: ["free-ssl", "email", "cpanel", ...(/Free Domain/i.test(body) ? ["free-domain"] : [])],
        locations: [],
      });
    }
  }
  return plans;
}
