import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// PKR. Three shared-hosting pages, each with a three-plan table, yearly: "Price Details Plan One 5 GB 10 Rs.2500 /Yr Order Now"
// (disk space, then email/FTP/database accounts). Every plan has unlimited bandwidth and domains, a free domain and free SSL. The
// reseller page only takes quote requests.
const PAGES = [
  { url: "https://hostings.pk/cheap-web-hosting-in-pakistan.php", tier: "Cheap" },
  { url: "https://hostings.pk/best-web-hosting-in-pakistan.php", tier: "Best" },
  { url: "https://hostings.pk/advanced-web-hosting-pakistan.php", tier: "Advance" },
];

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(/Plan (One|Two|Three) (\d+) GB (\d+) Rs\.([\d,]+) \/Yr Order Now/g)) {
      plans.push({
        name: `${page.tier} Plan ${m[1]}`,
        category: "shared",
        currency: "PKR",
        url: page.url,
        price: { ...termPrice({ total: num(m[4]), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
        specs: { websites: "unlimited", storageGB: num(m[2]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: num(m[3]) },
        features: ["free-ssl", "free-domain", "email", "cpanel", "cdn"],
        locations: [],
      });
    }
  }
  return plans;
}
