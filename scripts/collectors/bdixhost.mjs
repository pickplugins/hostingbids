import { fetchPage, toText, num, readSpecs, termPrice, resellerSpecs } from "../lib/html.mjs";

// "Lite ৳ 145 / month 2,610 / yr 5,568 / 2 yrs 8,352 / 3 yrs ৳290 on renewal ৳3,480 on renewal
// ৳6,960 on renewal ৳10,440 on renewal 8 GB NVMe Space 250 GB Bandwidth 1 CPU Core & 1 GB RAM ...
// 1 Addon Domain ... Order Now". The yearly price and its renewal are recorded.
const PAGES = [
  { url: "https://www.bdixhost.com/web-hosting/", category: "shared", prefix: "", locations: [] },
  { url: "https://www.bdixhost.com/business-hosting/", category: "bdix", prefix: "BDIX Business ", locations: ["BD"] },
];
const CARD = /\b([A-Z]\w+) ৳ ([\d,]+) \/ month ([\d,]+) \/ yr [\d,]+ \/ 2 yrs [\d,]+ \/ 3 yrs ৳[\d,]+ on renewal ৳([\d,]+) on renewal ৳[\d,]+ on renewal ৳[\d,]+ on renewal (.*?)Order Now/g;

async function collectHosting({ url, category, prefix, locations }) {
  const text = toText(await fetchPage(url));
  const plans = [];
  for (const m of text.matchAll(CARD)) {
    const [, name, , yearly, renewal, body] = m;
    const { specs, features } = readSpecs(body.replace(/NVMe Space/, "NVMe storage"));
    const cpu = body.match(/(\d+) CPU Core & (\d+) GB RAM/);
    if (cpu) { specs.vcpu = Number(cpu[1]); specs.ramGB = Number(cpu[2]); }
    const addons = body.match(/(\d+) Addon Domains?/);
    specs.websites = /Unlimited Domains?/.test(body) ? "unlimited" : addons ? Number(addons[1]) + 1 : specs.websites;
    plans.push({ name: prefix + name, category, currency: "BDT", url, price: termPrice({ total: num(yearly), months: 12, renewalTotal: num(renewal) }), specs, features, locations });
  }
  return plans;
}

// Reseller: "20 cP ৳ 1,100 / month 19,800 / yr ... ৳2,200 on renewal ৳26,400 on renewal ... 40 GB NVMe
// Disk 20 cPanel Accounts 2 GB RAM Per Account 2 Core CPU Per Account ... Order Now"
const RESELLER_URL = "https://www.bdixhost.com/reseller-hosting/";
const RESELLER = /\b(\d+) cP ৳ ([\d,]+) \/ month ([\d,]+) \/ yr [\d,]+ \/ 2 yrs [\d,]+ \/ 3 yrs ৳[\d,]+ on renewal ৳([\d,]+) on renewal ৳[\d,]+ on renewal ৳[\d,]+ on renewal (.*?)Order Now/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const { specs, features } = resellerSpecs(m[5].replace(/NVMe Disk/, "NVMe storage").replace(/ Per Account/g, "").replace(/(\d+) Core CPU/, "$1 CPU Core"));
    return { name: `Reseller ${m[1]} cPanel`, category: "reseller", currency: "BDT", url: RESELLER_URL, price: termPrice({ total: num(m[3]), months: 12, renewalTotal: num(m[4]) }), specs, features, locations: [] };
  });
}

export default async function collect() {
  return (await Promise.all([...PAGES.map(collectHosting), collectReseller()])).flat();
}
