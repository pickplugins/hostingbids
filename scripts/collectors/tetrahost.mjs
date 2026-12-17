import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Cards: "Starter Personal sites and portfolios ৳ 2,000 /year Works out at ৳167/month save ৳400 Choose Starter NVMe storage
// 1 GB Bandwidth 30 GB Memory 1 GB CPU 1 core". VPS cards read "vCPU 1 core Memory 1 GB NVMe storage 15 GB Bandwidth 1 TB",
// reseller cards "NVMe storage 25 GB Bandwidth 500 GB cPanel accounts 10". Prices are yearly ("Yearly billing saves two
// months"); the page doesn't give a renewal price. The cPanel hosting page lists the same plans as the BDIX page.
const PAGES = [
  { url: "https://www.tetrahostbd.com/bdix-hosting.html", category: "bdix", prefix: "BDIX " },
  { url: "https://www.tetrahostbd.com/vps-hosting.html", category: "vps", prefix: "VPS " },
  { url: "https://www.tetrahostbd.com/reseller-hosting.html", category: "reseller", prefix: "Reseller " },
];
const CARD = /৳ ([\d,]+) \/year Works out at ৳[\d,]+\/month save ৳[\d,]+ (FREE domain included )?Choose (\w+) (.*?)(?= Best Value| \w+ [A-Z][^৳]{0,60}৳ [\d,]+ \/year| Same | Prices in|$)/g;

const size = (body, label) => {
  const m = body.match(new RegExp(`${label} ([\\d.,]+) (GB|TB)|${label} (Unmetered)`));
  if (!m) return null;
  if (m[3]) return "unmetered";
  return num(m[1]) * (m[2] === "TB" ? 1000 : 1);
};

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const [, yearly, freeDomain, name, body] = m;
      const accounts = body.match(/cPanel accounts (\d+)/)?.[1];
      plans.push({
        name: page.prefix + name,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: { ...termPrice({ total: num(yearly), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
        specs: {
          websites: null,
          ...(page.category === "reseller" ? { accounts: accounts ? Number(accounts) : null } : {}),
          storageGB: size(body, "NVMe storage"),
          storageType: "NVMe",
          ramGB: size(body, "Memory"),
          vcpu: Number(body.match(/(?:CPU|vCPU) (\d+) cores?/)?.[1]) || null,
          bandwidthGB: size(body, "Bandwidth"),
          emailAccounts: null,
        },
        features: page.category === "vps" ? ["ssh"] : ["cpanel", "daily-backups", ...(freeDomain ? ["free-domain"] : [])],
        locations: ["BD"],
      });
    }
  }
  return plans;
}
