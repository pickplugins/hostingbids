import { fetchPage, toText, num, readSpecs, termPrice } from "../lib/html.mjs";

// "Basic Perfect for beginners and personal websites in Bangladesh. ৳1,999 /year Regular price ৳299/month Save big on
// yearly order. ... Choose Basic 5 GB NVMe Storage 300 GB Bandwidth Host 2 Website 10 Email Accounts ... 1 GB RAM 1 Core
// CPU ...". The yearly price is used; the page says there are no hidden renewal fees but gives no renewal price.
// The VPS page loads its prices by script, so it isn't collected.
const URL = "https://bdixwebhost.com/bdix-hosting";
const CARD = /৳([\d,]+) \/year Regular price ৳([\d,]+)\/month .*? Choose (\w+) (.*?)(?= (?:USER CHOICE )?[A-Z]\w+ [A-Z][a-z]+ [a-z][^৳]{0,90}৳[\d,]+ \/year| All prices|$)/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(CARD)].map((m) => {
    const [, yearly, monthly, name, raw] = m;
    const body = raw.replace(/Bandwidth ?Host/, "Bandwidth Host").replace(/Host (\d+) Websites?/, "$1 Websites").replace(/(\d+) Core CPU/, "$1 CPU Core");
    const { specs, features } = readSpecs(body);
    return {
      name: `BDIX ${name}`,
      category: "bdix",
      currency: "BDT",
      url: URL,
      price: { ...termPrice({ total: num(yearly), months: 12, list: num(monthly) }), renewalMonthly: null, note: `Yearly price (৳${monthly}/mo billed monthly); the page doesn't say what it renews at.` },
      specs,
      features: [...new Set([...features, "free-ssl", "cpanel", "daily-backups"])],
      locations: ["BD"],
    };
  });
}
