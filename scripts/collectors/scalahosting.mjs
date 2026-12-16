import { fetchPage, toText, termPrice, readSpecs, resellerSpecs } from "../lib/html.mjs";

// https://www.scalahosting.com/web-hosting.html cards read "Mini Turbo-fast NVMe SSD 36 M 12 M 1 M
// $ 2.95 /mo INTRO OFFER - SAVE 75 % Get Started $ 11.95 /mo when you renew Core Features ...
// 10GB Fixed NVMe SSD Host 1 Website". The first tab (36 months) is the one shown. The "Cloud"
// cards on the same page are ScalaHosting's managed cloud VPS.
const URL = "https://www.scalahosting.com/web-hosting.html";
const CARD =
  /([A-Z][a-z]+(?: Cloud)?) Turbo-fast NVMe SSD (\d+) M \d+ M \d+ M \$ ([\d.]+) \/mo (?:INTRO OFFER - SAVE \d+ % )?Get Started \$ ([\d.]+) \/mo when you renew (.*?)Get Started/g;

// Reseller: https://www.scalahosting.com/cpanel-reseller-hosting.html "Scala 1 12 M 1 M $ 19.95 /mo
// INTRO OFFER - SAVE 20 % Get Started $ 19.95 /mo when you renew Core Features Manage up to 20 accounts
// Shared CPU & RAM 50GB SSD Disk Space ...". The same page repeats the SPanel cloud plans, which are
// already collected as managed cloud.
const RESELLER_URL = "https://www.scalahosting.com/cpanel-reseller-hosting.html";
const RESELLER = /\b(Scala \d+) (\d+) M (?:\d+ M )*\$ ([\d.]+) \/mo (?:INTRO OFFER - SAVE \d+ % )?Get Started \$ ([\d.]+) \/mo when you renew (.*?)Control Panel/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const months = Number(m[2]);
    const { specs, features } = resellerSpecs(m[5].replace(/Manage up to (\d+) accounts/, "$1 cPanel accounts"));
    return { name: `cPanel Reseller ${m[1]}`, category: "reseller", currency: "USD", url: RESELLER_URL, price: termPrice({ total: Number(m[3]) * months, months, renewalTotal: Number(m[4]) * months }), specs, features, locations: null };
  });
}

async function collectHosting() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  for (const m of text.matchAll(CARD)) {
    const [, name, term, intro, renew, body] = m;
    const months = Number(term);
    const { specs, features } = readSpecs(body.replace(/Fixed NVMe SSD/g, "NVMe SSD"));
    const sites = body.match(/Host (\d+|Unlimited) Websites?/i)?.[1];
    if (sites) specs.websites = /unlimited/i.test(sites) ? "unlimited" : Number(sites);
    plans.push({
      name,
      category: /Cloud/.test(name) ? "managed-cloud" : "shared",
      currency: "USD",
      url: URL,
      price: termPrice({ total: Number(intro) * months, months, renewalTotal: Number(renew) * months }),
      specs,
      features,
      locations: null,
    });
  }
  return plans;
}

export default async function collect() {
  return (await Promise.all([collectHosting(), collectReseller()])).flat();
}
