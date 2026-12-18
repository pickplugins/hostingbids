import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Philippine host (Metro Manila). Budget cloud hosting, priced per year: "BC-1 Starter Plan $9.95/yr. 2GB Storage Host Unlimited
// Domains ... 200 Hourly Emails". Its business and unlimited cloud pages don't put prices in the page. Location isn't stated.
const URL_ = "https://www.capitanhosting.com/ph-budget-cloud-hosting/";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const seen = new Set();
  const plans = [];
  for (const m of text.matchAll(/(BC-\d) [A-Za-z ]{0,20}?\$([\d.]+)\/yr\. (\d+)GB Storage Host Unlimited Domains/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: `Budget Cloud ${m[1]}`, category: "shared", currency: "USD", url: URL_,
      price: { ...termPrice({ total: Number(m[2]), months: 12 }), note: "Yearly price." },
      specs: { websites: "unlimited", storageGB: num(m[3]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: null },
      features: ["free-ssl"], locations: [],
    });
  }
  return plans;
}
