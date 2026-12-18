import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// PKR, yearly, renews at the same price (Pakistani host since 2004): "Starter For personal sites and small businesses PKR 7,500 /year
// Save PKR 900 vs monthly Get started 2 GB SSD Storage 1 Website 10 Email Accounts Free SSL Daily backups". Location isn't stated.
const URL_ = "https://xeces.com/hosting";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/(Starter|Professional|Business) For [^P]{0,60}PKR ([\d,]+) \/year Save PKR [\d,]+ vs monthly Get started (\d+) GB SSD Storage (\d+|Unlimited) Websites? (\d+|Unlimited) Email Accounts/g)].map((m) => ({
    name: m[1], category: "shared", currency: "PKR", url: URL_,
    price: { ...termPrice({ total: num(m[2]), months: 12 }), note: "Yearly price; renews at the same price." },
    specs: { websites: m[4] === "Unlimited" ? "unlimited" : num(m[4]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: m[5] === "Unlimited" ? "unlimited" : num(m[5]) },
    features: ["free-ssl", "email", "daily-backups", "free-migration", ...(m[1] === "Starter" ? [] : ["free-domain"])], locations: [],
  }));
}
