import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// PKR, Lahore. Budget and WordPress ("Unlimited") plans are yearly and renew at the same rate: "Budget I Your first website Rs
// 5,000 ... Billed Rs 5,000 yearly · renews at the same rate Billed Rs 9,000 for 2 years Billed Rs 12,750 for 3 years 1,500 MB
// SSD disk 25 GB bandwidth 1 domain hosted 25 email accounts ... CPU: 1x RAM: 1 GB". Business plans are monthly with a yearly
// price: "Business Pro Corporate site Rs 5,000 /mo Rs 50,000 a year · save Rs 10,000 ... 25 GB SSD disk 100 GB bandwidth 1 domain
// hosted ... CPU: 2x RAM: 4 GB".
const PAGES = [
  { url: "https://www.easyhost.pk/web-hosting", category: "shared" },
  { url: "https://www.easyhost.pk/wordpress-hosting", category: "wordpress" },
  { url: "https://www.easyhost.pk/business-hosting", category: "shared" },
];
const many = (v) => (v == null ? null : /unlimited/i.test(v) ? "unlimited" : num(v));

function specs(body) {
  const disk = body.match(/(Unlimited|[\d,]+) (MB|GB)? ?SSD disk/);
  const bw = body.match(/(Unlimited|[\d,]+) ?(GB|TB)? bandwidth/);
  return {
    websites: many(body.match(/(Unlimited|\d+) domains? hosted/)?.[1]),
    storageGB: !disk || /unlimited/i.test(disk[1]) ? null : disk[2] === "MB" ? num(disk[1]) / 1000 : num(disk[1]),
    storageType: "SSD",
    ramGB: num(body.match(/RAM: ([\d.]+) GB/)?.[1]),
    vcpu: num(body.match(/CPU: (\d+)x/)?.[1]),
    bandwidthGB: !bw ? null : /unlimited/i.test(bw[1]) ? "unmetered" : bw[2] === "TB" ? num(bw[1]) * 1000 : num(bw[1]),
    emailAccounts: many(body.match(/(Unlimited|\d+) email accounts/)?.[1]),
  };
}

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(/((?:Budget|Unlimited) [IVX]+) [^R]*Rs ([\d,]+) .*? Billed Rs [\d,]+ yearly · renews at the same rate (.*?)(?= (?:MAX VALUE )?(?:Budget|Unlimited) [IVX]+ [A-Z]|Need m|$)/g)) {
      plans.push({
        name: m[1],
        category: page.category,
        currency: "PKR",
        url: page.url,
        price: { ...termPrice({ total: num(m[2]), months: 12 }), note: "Yearly price; the page says it renews at the same rate (2- and 3-year terms are 10% and 15% less)." },
        specs: specs(m[3]),
        features: ["free-ssl", "email", "cpanel", ...(/Free \.COM/i.test(m[3]) ? ["free-domain"] : [])],
        locations: [],
      });
    }
    for (const m of text.matchAll(/(Business Pro\+?) [\w ]+? Rs ([\d,]+) \/mo Rs ([\d,]+) a year (.*?)(?= POWER|TOP-TIER|$)/g)) {
      plans.push({
        name: m[1],
        category: page.category,
        currency: "PKR",
        url: page.url,
        price: { ...termPrice({ total: num(m[3]), months: 12 }), note: `Yearly price; Rs. ${m[2]} billed monthly. Semi-dedicated resources.` },
        specs: specs(m[4]),
        features: ["free-ssl", "free-domain", "email", "cpanel", "litespeed", "weekly-backups"],
        locations: [],
      });
    }
  }
  return plans;
}
