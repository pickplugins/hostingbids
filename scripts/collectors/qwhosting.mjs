import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD, yearly. Karachi host: "Starter Plan ____ $12.99/Yr 1 Website 5 GB (Pure SSD) Disk Space 30 GB Bandwidth 10 Free FTP Account 5
// Free Email Account". Its reseller prices are labelled "$144.60 /m" for 50 GB, which looks like a mislabelled currency, so they
// aren't collected. Location isn't stated.
const URL_ = "https://qwhosting.com/shared-hosting/";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/(\w+) Plan _+ \$([\d.]+)\/Yr (\d+) Website (\d+) (?:GB )?(?:\(Pure SSD\) |SSD )?Disk Space (\d+) (?:GB )?Bandwidth \d+ (?:Free )?FTP Accounts? (\d+) (?:Free )?Email/g)].map((m) => ({
    name: m[1], category: "shared", currency: "USD", url: URL_,
    price: { ...termPrice({ total: Number(m[2]), months: 12 }), note: "Yearly price." },
    specs: { websites: num(m[3]), storageGB: num(m[4]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: num(m[5]), emailAccounts: num(m[6]) },
    features: ["free-ssl", "email", "cpanel", "litespeed", "daily-backups", "free-migration"], locations: [],
  }));
}
