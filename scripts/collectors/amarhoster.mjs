import { fetchPage, toText, readSpecs, resellerSpecs, termPrice } from "../lib/html.mjs";

// The pages are in Bengali, with Bengali digits. Digits are turned into ASCII and the spec words into English so the
// shared readers work: "Premium 6G ৳১১৩৪০ বছর রিনিউ ৳১৬২০০ প্রতি বছর ৫০ জিবি এনভিএমি স্টোরেজ ১.৫ টিবি মাসিক ব্যান্ডউইথ
// ৬ জিবি র‍্যাম - ৩ কোর সিপিইউ ... এখনি কিনুন" (yearly price, renews at, storage, bandwidth, RAM, CPU, "buy now").
// Each page lists the cPanel plans first, then the same plans with Webuzo; the second set is named "(Webuzo)".
const WORDS = [
  [/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))],
  [/ জিবি/g, " GB"],
  [/ টিবি/g, " TB"],
  [/এনভিএমি স্টোরেজ/g, "NVMe Storage"],
  [/আনমিটারড মাসিক ব্যান্ডউইথ/g, "Unmetered Bandwidth"],
  [/মাসিক ব্যান্ডউইথ/g, "Bandwidth"],
  [/র‍্যাম - (\d+) কোর সিপি(?:ই)?উ/g, "RAM $1 CPU Core"],
  [/অ্যাডঅন ডোমেইন/g, "Addon Domains"],
  [/সিপ্যানেল অ্যাকাউন্ট/g, "cPanel Accounts"],
  [/আনলিমিটেড ইমেইল/g, "Unlimited Email Accounts"],
  [/ফ্রি আনলিমিটেড SSL|আনলিমিটেড ডোমেইন এবং SSL/g, "Free SSL"],
];
const english = (text) => WORDS.reduce((t, [re, to]) => t.replace(re, to), text);
const tb = (body) => body.replace(/(\d+(?:\.\d+)?) TB Bandwidth/, (_, n) => `${Number(n) * 1000} GB Bandwidth`);

const PREMIUM_URL = "https://www.amarhoster.com/bdix-premium-hosting/";
const RESELLER_URL = "https://www.amarhoster.com/bdix-reseller-hosting/";
const BUDGET_URL = "https://www.amarhoster.com/bangladesh-web-hosting";
const YEARLY = /((?:Premium \d+G)|(?:\d+ cP)) ৳(\d+) বছর রিনিউ ৳(\d+) প্রতি বছর (.*?)এখনি কিনুন/g;
const BUDGET = /(Budget \d+G) ৳(\d+) মাস ৳(\d+) (?:টাকা )?প্রতি বছর (.*?)এখনি কিনুন/g;
const LOCATIONS = ["BD", "US", "EU", "SG", "NL"];

/** Cards in page order; a name seen before belongs to the Webuzo set. */
function webuzo(name, seen) {
  if (seen.has(name)) return `${name} (Webuzo)`;
  seen.add(name);
  return name;
}

async function collectYearly(url, category) {
  const text = english(toText(await fetchPage(url)));
  const seen = new Set();
  return [...text.matchAll(YEARLY)].map((m) => {
    const [, rawName, yearly, renewal, raw] = m;
    const body = tb(raw);
    const name = webuzo(category === "reseller" ? `Reseller ${rawName.replace(" cP", " cPanel")}` : `BDIX ${rawName}`, seen);
    const { specs, features } = category === "reseller" ? resellerSpecs(body.replace(/RAM (\d+) CPU Core প্রতি cPanel/, "RAM $1 CPU Core")) : readSpecs(body);
    return {
      name,
      category,
      currency: "BDT",
      url,
      price: termPrice({ total: Number(yearly), months: 12, renewalTotal: Number(renewal), renewalMonths: 12 }),
      specs: { ...specs, websites: category === "reseller" ? null : /Free SSL/.test(raw) ? "unlimited" : specs.websites },
      features: [...new Set([...features, ...(name.includes("Webuzo") ? [] : ["cpanel"])])],
      locations: LOCATIONS,
    };
  });
}

// Budget plans: "Budget 5G ৳২০০ মাস ৳২৪০০ প্রতি বছর প্রথম বছর ফ্রী .XYZ ডোমেইন ফাস্ট BDIX কানেক্টিভিটি ... ৫ জিবি এনভিএমি
// স্টোরেজ ২ অ্যাডঅন ডোমেইন ...": monthly price, and twelve times it for a year. The page doesn't give a renewal price.
async function collectBudget() {
  const text = english(toText(await fetchPage(BUDGET_URL)));
  const seen = new Set();
  return [...text.matchAll(BUDGET)].map((m) => {
    const [, rawName, monthly, , body] = m;
    const name = webuzo(`BDIX ${rawName}`, seen);
    const { specs, features } = readSpecs(body);
    return {
      name,
      category: "bdix",
      currency: "BDT",
      url: BUDGET_URL,
      price: termPrice({ total: Number(monthly), months: 1, note: "Monthly price; a yearly order adds a free domain for the first year." }),
      specs,
      features: [...new Set([...features, ...(name.includes("Webuzo") ? [] : ["cpanel"])])],
      locations: ["BD"],
    };
  });
}

export default async function collect() {
  return [...(await collectBudget()), ...(await collectYearly(PREMIUM_URL, "bdix")), ...(await collectYearly(RESELLER_URL, "reseller"))];
}
