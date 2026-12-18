import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// PHP, monthly: "₱ 295 /mo Starter Plan 5GB of Disk Space 100GB of Bandwidth 10 Email Accounts 1 Free Domain Name". The billing
// term isn't stated. Its virtual server page has no prices.
const URL_ = "https://webspace.ph/web-hosting-philippines-webhosting.html";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/₱ ([\d,]+) \/mo (\w+) Plan (\d+)GB (?:of )?Disk Space (\d+)GB (?:of )?Bandwidth (\d+|Unlimited) Email Accounts (\d+) Free Domain/g)].map((m) => ({
    name: m[2], category: "shared", currency: "PHP", url: URL_,
    price: { ...termPrice({ total: num(m[1]), months: 1 }), note: "Monthly price; billing term not stated." },
    specs: { websites: num(m[6]), storageGB: num(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: m[5] === "Unlimited" ? "unlimited" : num(m[5]) },
    features: ["free-domain", "email", "cpanel", "weekly-backups", "free-migration"], locations: [],
  }));
}
