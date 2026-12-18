import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// USD (the site's default currency; a switcher converts to PKR in the browser). Pakistani company (eHostPK Private Limited).
// Price-table cards: "Student Ideal solution for beginners 7.00 Yearly 1 GB SSD NVMe Storage 10 GB Bandwidth for 2 Website 10
// Email Accounts ... Buy Now"; WordPress: "WP I ... 15.00 Yearly 1 GB SSD NVMe Storage 10 GB Bandwidth Server Litespeed Cache for
// 2 Websites"; reseller, monthly: "cP Reseller I 15.00 Monthly 25 GB SSD NVMe Storage 250 GB Bandwidth 25 cPanel Accounts ... 1
// CPU 2048 MB RAM". On the shared cards "Unlimited Unlimited Unlimited" stands for email, FTP and databases. VPS and cloud prices
// load by script, so they aren't collected.
const PAGES = [
  { url: "https://www.ehostpk.com/shared-web-hosting/", category: "shared" },
  { url: "https://www.ehostpk.com/wordpress-web-hosting/", category: "wordpress" },
  { url: "https://www.ehostpk.com/reseller-web-hosting/", category: "reseller" },
];
const CARD = /(?<=(?:comparison chart to pick the correct hosting plan based on your needs and budget\.|Buy Now(?: Popular| Best Choice)?(?: \d+% off)?) )((?:Student|\dG Package|\w+ Package|Professional|WP [IVX]+|cP Reseller [IVX]+))(?: [A-Z][\w ]*?)? ([\d.]+) (Yearly|Monthly) (.*?) Buy Now/g;
const bw = (v, u) => (u === "TB" ? num(v) * 1000 : num(v));

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const body = m[4];
      const disk = body.match(/(\d+) GB SSD NVMe Storage/);
      const band = body.match(/([\d.]+) (GB|TB) Bandwidth/);
      const mail = body.match(/(\d+|Unlimited) Email Accounts?/)?.[1] ?? (/Unlimited Unlimited Unlimited/.test(body) ? "Unlimited" : null);
      const months = m[3] === "Yearly" ? 12 : 1;
      const specs = {
        websites: page.category === "reseller" ? null : num(body.match(/for (\d+) Websites?/)?.[1]),
        storageGB: num(disk?.[1]),
        storageType: "NVMe",
        ramGB: page.category === "reseller" ? (num(body.match(/(\d+) MB RAM/)?.[1]) ?? 0) / 1024 || null : null,
        vcpu: page.category === "reseller" ? num(body.match(/(\d+) CPU/)?.[1]) : null,
        bandwidthGB: band ? bw(band[1], band[2]) : null,
        emailAccounts: mail == null ? null : /unlimited/i.test(mail) ? "unlimited" : num(mail),
      };
      if (page.category === "reseller") specs.accounts = num(body.match(/(\d+) cPanel Accounts/)?.[1]);
      plans.push({
        name: m[1],
        category: page.category,
        currency: "USD",
        url: page.url,
        price: { ...termPrice({ total: num(m[2]), months }), renewalMonthly: null, note: `${months === 12 ? "Yearly" : "Monthly"} price; the page doesn't say what it renews at.` },
        specs,
        features: ["free-ssl", "email", "cpanel", ...(/Litespeed/i.test(body) ? ["litespeed"] : [])],
        locations: [],
      });
    }
  }
  return plans;
}
