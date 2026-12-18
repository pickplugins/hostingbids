import { fetchPage, toText, num, termPrice, dedicatedSpecs, readDisks } from "../lib/html.mjs";

// PKR, Lahore. Every page lists each plan with all its billing cycles, then a spec list: "Shared-Starter Rs. 5499 Annually Rs.
// 10999 Biennially Rs. 16499 Triennially Diskspace 1 GB SSD Bandwidth 5 GB Email Accounts 3 ... SSL No Domain Only .com Free Buy
// Now". VPS: "VPS-Linux-1 Rs. 3100 Monthly ... Rs. 37000 Annually SSD Drive 40 GB vaCores 2 RAM 4 GB Bandwidth 2 TB". Reseller:
// "... Hostable Domain (Separate cPanel) 10". Dedicated: "Dedicated-Server-Twin-1 Rs. 23100 Monthly ... HDD Drive 1 x 2.0 TB
// Enterprise SSD Drive 2 x 512 GB CPU Intel Xeon E3-1275V6 RAM 64 GB Bandwidth Unlimited". The yearly price is used; billing
// cycles are regular prices, so a plan renews at the same price.
const PAGES = [
  { url: "https://softhof.com/shared-hosting/", category: "shared" },
  { url: "https://softhof.com/reseller-hosting-pakistan/", category: "reseller" },
  { url: "https://softhof.com/linux-vps/", category: "vps" },
  { url: "https://softhof.com/dedicated-servers-pakistan/", category: "dedicated" },
];
const CYCLES = "Monthly|Quarterly|Semi Annually|Annually|Biennially|Triennially";
const CARD = new RegExp(`([A-Z][\\w-]+) ((?:Rs\\. [\\d.]+ (?:${CYCLES}) ?)+)(.*?) Buy Now`, "g");
const field = (body, label) => body.match(new RegExp(`${label} (\\S+(?: (?:GB|TB|MB))?)`))?.[1] ?? null;
const size = (v) => (v == null ? null : /unlimited/i.test(v) ? "unmetered" : /TB/.test(v) ? num(v.replace(/ TB/, "")) * 1000 : num(v.replace(/ (GB|MB)/, "")));
const count = (v) => (v == null || /^no$/i.test(v) ? null : /unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const prices = Object.fromEntries([...m[2].matchAll(new RegExp(`Rs\\. ([\\d.]+) (${CYCLES})`, "g"))].map((x) => [x[2], num(x[1])]));
      if (!prices.Annually) continue;
      const body = m[3];
      const note = `Yearly price${prices.Monthly ? `; Rs. ${prices.Monthly.toLocaleString("en")} billed monthly` : ""}.`;
      const base = { name: m[1].replace(/-/g, " "), category: page.category, currency: "PKR", url: page.url, price: { ...termPrice({ total: prices.Annually, months: 12 }), note }, locations: [] };
      if (page.category === "vps") {
        plans.push({ ...base, specs: { websites: null, storageGB: size(field(body, "SSD Drive")), storageType: "SSD", ramGB: size(field(body, "RAM")), vcpu: num(field(body, "vaCores")), bandwidthGB: size(field(body, "Bandwidth")), emailAccounts: null }, features: ["ssh", "root-access"] });
      } else if (page.category === "dedicated") {
        const disks = [...body.matchAll(/(?:HDD|SSD) Drive (\d+ x [\d.]+ (?:GB|TB))(?: (Enterprise|Datacenter))?/g)].map((d) => d[1]);
        const total = disks.reduce((s, d) => s + (readDisks(d).storageGB ?? 0), 0);
        const { specs, features } = dedicatedSpecs({ model: body.match(/CPU (.+?) RAM/)?.[1] ?? "", ram: num(body.match(/RAM (\d+) GB/)?.[1]), disks: disks[0] ?? "" });
        specs.storageGB = total || null;
        specs.storageType = /SSD Drive/.test(body) && !/HDD/.test(body) ? "SSD" : /HDD/.test(body) ? "HDD" : null;
        specs.bandwidthGB = /Bandwidth Unlimited/.test(body) ? "unmetered" : null;
        plans.push({ ...base, price: { ...base.price, note: `${note} Disks: ${disks.join(" + ")}.` }, specs, features });
      } else {
        const ssl = /SSL Yes/.test(body);
        const features = ["email", "cpanel", ...(ssl ? ["free-ssl"] : []), ...(/Domain Only \.com Free/.test(body) ? ["free-domain"] : [])];
        const specs = { websites: page.category === "shared" ? 1 : null, storageGB: size(field(body, "Diskspace")), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: size(field(body, "Bandwidth")), emailAccounts: count(field(body, "Email Accounts")) };
        if (page.category === "reseller") specs.accounts = count(body.match(/Hostable Domain \(Separate cPanel\) (\w+)/)?.[1]);
        plans.push({ ...base, specs, features });
      }
    }
  }
  return plans;
}
