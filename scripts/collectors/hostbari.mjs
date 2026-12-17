import { fetchPage, toText, termPrice } from "../lib/html.mjs";

// The site is in Bengali with Bengali digits. Each shared card is a plan and a data centre: "স্ট্যান্ডার্ড (যুক্তরাষ্ট্র)
// যুক্তরাষ্ট্রের ডেটাসেন্টার থেকে ৳২,৪৫৬ /বছর ✓ একটি ডোমেইন ✓ ২০ জিবি ডিস্ক স্পেস ✓ ২০০ জিবি ডেটা ট্রান্সফার ✓ ১০টি
// ইমেইল অ্যাকাউন্ট ✓ ফ্রি এসএসএল সার্টিফিকেট নির্বাচন করুন". Most cards show a yearly price, one a quarterly one.
// The VPS cards give no specs and the reseller page no prices, so only shared hosting is read.
const URL = "https://hostbari.com/hosting/shared";
const NAMES = { "স্ট্যান্ডার্ড": "Standard", "বিজনেস": "Business", "প্রো": "Pro", "স্টার্টার": "Starter", "আনলিমিটেড": "Unlimited" };
const PLACES = { "যুক্তরাষ্ট্র": ["US", "US"], "ভারত": ["India", "IN"], "সিঙ্গাপুর": ["Singapore", "SG"] };
const TERMS = { "বছর": 12, "ত্রৈমাসিক": 3, "৬ মাস": 6, "মাস": 1 };
const digits = (s) => Number(s.replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/,/g, ""));
const CARD = /(\S+) \((\S+)\) [^৳]{0,80}৳([০-৯,]+) \/(বছর|ত্রৈমাসিক|মাস)(.{0,260}?)নির্বাচন করুন/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  for (const m of text.matchAll(CARD)) {
    const [, rawName, rawPlace, rawPrice, term, body] = m;
    const place = PLACES[rawPlace];
    if (!NAMES[rawName] || !place) continue;
    const months = TERMS[term];
    const read = (re) => body.match(re)?.[1];
    const sites = body.includes("একটি ডোমেইন") ? 1 : digits(read(/([০-৯]+)টি ডোমেইন/) ?? "") || null;
    const disk = read(/([০-৯]+) জিবি ডিস্ক/);
    const bw = body.includes("আনমিটারড") ? "unmetered" : digits(read(/([০-৯,]+) জিবি ডেটা/) ?? "") || null;
    const mail = read(/([০-৯]+)টি ইমেইল/);
    plans.push({
      name: `${NAMES[rawName]} (${place[0]})`,
      category: "shared",
      currency: "BDT",
      url: URL,
      price: {
        ...termPrice({ total: digits(rawPrice), months }),
        renewalMonthly: null,
        note: `${months === 12 ? "Yearly" : months === 3 ? "Quarterly" : `${months}-month`} price; the page doesn't say what it renews at.`,
      },
      specs: { websites: sites, storageGB: disk ? digits(disk) : null, storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: bw, emailAccounts: mail ? digits(mail) : null },
      features: ["free-ssl", "email", "cpanel", "litespeed"],
      locations: [place[1]],
    });
  }
  return plans;
}
