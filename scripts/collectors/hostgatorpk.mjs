import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// PKR, Karachi (Edish Network Solutions; not HostGator.com). Every page ends its plan cards with a price table: "Plan
// Plan-specific specs 1 Month 12 Months 24 Months 36 Months DA-SSD-I - 300MB 300 MB Cloud SSD Space Rs. 300 Rs. 3,500 Rs. 7,000
// Rs. 10,000 Order ...". The columns differ per page (VPS and reseller: 1, 3, 6, 12 months), so the header is read first and the
// 12-month price used. Billing cycles are regular prices, so a plan renews at the same price. VPS servers are in the US
// (Los Angeles, Las Vegas, Denver, Chicago) or Amsterdam. Dedicated servers are quoted only.
const PAGES = [
  { url: "https://hostgator.com.pk/web-hosting-pakistan.html", category: "shared" },
  { url: "https://hostgator.com.pk/wordpress-hosting-pakistan.html", category: "wordpress" },
  { url: "https://hostgator.com.pk/reseller-hosting-pakistan.html", category: "reseller" },
  { url: "https://hostgator.com.pk/vps-hosting-pakistan.html", category: "vps" },
];

const gb = (v, unit = "GB") => (/unlimited/i.test(v) ? null : unit.toUpperCase().startsWith("M") ? num(v) / 1000 : num(v));

function specsFor(category, spec) {
  if (category === "vps") {
    return {
      specs: {
        websites: null,
        vcpu: num(spec.match(/(\d+) Cores vCPU/)?.[1]),
        ramGB: num(spec.match(/(\d+) GB Memory/)?.[1]),
        storageGB: num(spec.match(/(\d+) GB NVMe/)?.[1]),
        storageType: "NVMe",
        bandwidthGB: 4000,
        emailAccounts: null,
      },
      features: ["ssh", "root-access"],
    };
  }
  const disk = spec.match(/(Unlimited|[\d.]+) ?(MB|GB)? (?:Cloud |NVMe )?SSD/i);
  if (category === "reseller") {
    const acc = spec.match(/(Unlimited|\d+) DirectAdmin Accounts/i)?.[1];
    return {
      specs: { websites: null, accounts: acc == null ? null : /unlimited/i.test(acc) ? "unlimited" : num(acc), storageGB: disk ? gb(disk[1], disk[2]) : null, storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: "unlimited" },
      features: ["free-ssl", "email", /Daily/.test(spec) ? "daily-backups" : "weekly-backups", "directadmin", "litespeed"],
    };
  }
  const mail = spec.match(/(Unlimited|\d+) x? ?10GB Email/i)?.[1];
  return {
    specs: {
      websites: "unlimited",
      storageGB: disk ? gb(disk[1], disk[2]) : null,
      storageType: "SSD",
      ramGB: null,
      vcpu: null,
      bandwidthGB: category === "shared" ? "unmetered" : null,
      emailAccounts: category === "shared" ? "unlimited" : mail == null ? null : /unlimited/i.test(mail) ? "unlimited" : num(mail),
    },
    features: category === "shared" ? ["free-ssl", "email", "directadmin", "litespeed"] : ["free-ssl", "email", "staging", "ssh"],
  };
}

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const table = text.match(/Plan Plan-specific specs ((?:\d+ Months? )+)(.*?) Prices in Pakistani Rupees/);
    if (!table) continue;
    const terms = [...table[1].matchAll(/(\d+) Months?/g)].map((m) => num(m[1]));
    const yearly = terms.indexOf(12);
    const monthly = terms.indexOf(1);
    if (yearly < 0) continue;
    const priceRun = terms.map(() => "Rs\\. ([\\d,]+)").join(" ");
    for (const m of table[2].matchAll(new RegExp(`(.+?) - ([^ ]+) (.*?) ${priceRun} Order ?`, "g"))) {
      const prices = terms.map((_, i) => num(m[4 + i]));
      const { specs, features } = specsFor(page.category, m[3]);
      plans.push({
        name: `${m[1].trim()} ${m[2]}`,
        category: page.category,
        currency: "PKR",
        url: page.url,
        price: { ...termPrice({ total: prices[yearly], months: 12 }), note: `Yearly price${monthly >= 0 ? `; Rs. ${prices[monthly].toLocaleString("en")} billed monthly` : ""}.` },
        specs,
        features,
        locations: page.category === "vps" ? ["US", "NL"] : [],
      });
    }
  }
  return plans;
}
