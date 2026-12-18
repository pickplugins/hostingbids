import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// PKR. Shared plans are a table on the pricing page, yearly, renewing at the same price: "XLITE PRO Rs 722/mo Rs 6,499/yr (Rs
// 542/mo) 3 10 GB 10 Entry shared hosting ..." (plan, monthly display price, yearly price, websites, NVMe storage, email
// accounts); every plan has unlimited bandwidth and weekly backups, on servers in the USA, UK, Germany and Finland. VPS, monthly
// "from" prices: "KVM 1 1 vCPU Core 1 GB RAM 20 GB NVMe SSD 20 TB Bandwidth Finland, Germany, Singapore Rs 2,499/mo". Reseller is
// a column table: "XCORE XPLUS ... Monthly wholesale PKR 1,999 ... cPanel accounts 30 50 ... Total storage pool 50 GB 75 GB ...".
const PRICING_URL = "https://xhost.pk/pricing";
const VPS_URL = "https://xhost.pk/services/vps-hosting";
const RESELLER_URL = "https://xhost.pk/services/reseller-hosting";
const COUNTRY = { Finland: "FI", Germany: "DE", Singapore: "SG", USA: "US" };
const SHARED_LOCATIONS = ["US", "GB", "DE", "FI"];

export default async function collect() {
  const plans = [];

  const pricing = toText(await fetchPage(PRICING_URL));
  for (const m of pricing.matchAll(/(X[A-Z]+(?: PRO)?)(?: Popular)? Rs ([\d,]+)\/mo Rs ([\d,]+)\/yr \(Rs [\d,]+\/mo\) (\d+) (\d+) GB (\d+) /g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "PKR",
      url: PRICING_URL,
      price: { ...termPrice({ total: num(m[3]), months: 12 }), note: "Yearly price; the page says hosting renews at the same price." },
      specs: { websites: num(m[4]), storageGB: num(m[5]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: num(m[6]) },
      features: ["free-ssl", "free-domain", "email", "cpanel", "weekly-backups"],
      locations: SHARED_LOCATIONS,
    });
  }

  const vps = toText(await fetchPage(VPS_URL));
  const table = vps.slice(vps.indexOf("XHOST NVMe VPS plans compared"));
  for (const m of table.matchAll(/(KVM \d+) (\d+) (Dedicated )?vCPU Cores? (\d+) GB RAM (\d+) GB NVMe SSD (\d+) TB Bandwidth ([A-Za-z, ]+?) Rs ([\d,]+)\/mo/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "PKR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[8]), months: 1 }), renewalMonthly: null, note: `Monthly "from" price; some locations cost more.${m[3] ? " Dedicated vCPU cores." : ""}` },
      specs: { websites: null, storageGB: num(m[5]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[2]), bandwidthGB: num(m[6]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: m[7].split(", ").map((c) => COUNTRY[c.trim()]).filter(Boolean),
    });
  }

  const reseller = toText(await fetchPage(RESELLER_URL));
  const cols = reseller.match(/Plan comparison ((?:X[A-Z]+ )+)Monthly wholesale ((?:PKR [\d,]+ ?)+)cPanel accounts ((?:\d+ ?)+).*?Total storage pool ((?:\d+ GB ?)+)/);
  if (cols) {
    const names = cols[1].trim().split(" ");
    const prices = [...cols[2].matchAll(/PKR ([\d,]+)/g)].map((x) => num(x[1]));
    const accounts = cols[3].trim().split(" ").map(num);
    const storage = [...cols[4].matchAll(/(\d+) GB/g)].map((x) => num(x[1]));
    names.forEach((name, i) => {
      plans.push({
        name: `Reseller ${name}`,
        category: "reseller",
        currency: "PKR",
        url: RESELLER_URL,
        price: { ...termPrice({ total: prices[i], months: 1 }), renewalMonthly: null, note: "Monthly wholesale price; the page doesn't say what it renews at." },
        specs: { websites: null, accounts: accounts[i] ?? null, storageGB: storage[i] ?? null, storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: null },
        features: ["free-ssl", "email", "cpanel"],
        locations: SHARED_LOCATIONS,
      });
    });
  }
  return plans;
}
