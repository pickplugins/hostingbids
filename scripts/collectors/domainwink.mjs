import { fetchPage, firstNum, num, termPrice, toText } from "../lib/html.mjs";

// PHP. Philippine host. Each page is one comparison table: plan headings ("Starter 1GB Hosting Standard 10GB Hosting ..."), then a
// price row ("Annual Pricing ₱900.00/yr Order Now ₱3,900.00/yr ..."), then spec rows ("Disk Space Allocation 1GB 10GB ...",
// "Monthly Bandwidth 10GB 100GB Unmetered Unmetered", "Email Accounts 5 10 20 Unlimited", "Hosted Domains Allowed 1 3 5 5"). Shared
// (Webuzo panel) and reseller (cPanel/WHM) are priced yearly; managed KVM VPS monthly ("VPS #1 30GB/1GB ... Monthly Pricing
// ₱3,200.00 ... Monthly Bandwidth 2TB ... Guaranteed RAM 1GB"). Server location isn't stated.
const BASE = "https://www.domainwink.com/";
const row = (text, label, cell) => {
  const i = text.indexOf(label);
  if (i < 0) return [];
  return [...text.slice(i + label.length, i + label.length + 300).matchAll(cell)].map((m) => m[1]);
};
const many = (v) => (v == null ? null : /Unlimited/i.test(v) ? "unlimited" : num(v));
const gb = (v) => (v == null ? null : /Unmetered|Unlimited/i.test(v) ? "unmetered" : firstNum(v) * (/TB/.test(v) ? 1000 : 1));

export default async function collect() {
  const plans = [];
  for (const [path, category] of [["hosting", "shared"], ["hosting/reseller", "reseller"], ["vps", "vps"]]) {
    const url = BASE + path;
    const text = toText(await fetchPage(url));
    const yearly = category !== "vps";
    const names = category === "vps"
      ? [...text.matchAll(/(VPS #\d) \d+GB\/\d+GB/g)].map((m) => m[1])
      : [...text.matchAll(/(\w+) \d+GB (?:Hosting|Reseller)\b/g)].map((m) => m[1]);
    const prices = row(text, yearly ? "Annual Pricing" : "Monthly Pricing", /₱([\d,]+)\.\d\d/g).slice(0, names.length);
    const disk = row(text, "Disk Space Allocation", /(\d+GB)/g);
    const bw = row(text, "Monthly Bandwidth", /(\d+(?:GB|TB)|Unmetered)/g);
    const email = row(text, "Email Accounts", /(\d+|Unlimited)/g);
    const sites = row(text, category === "reseller" ? "Domains Allowed" : "Hosted Domains Allowed", /(\d+|Unlimited)/g);
    const ram = row(text, "Guaranteed RAM", /(\d+)GB/g);
    names.forEach((name, i) => {
      if (!prices[i]) return;
      plans.push({
        name: category === "vps" ? name.replace(" #", " ") : category === "reseller" ? `Reseller ${name}` : name,
        category, currency: "PHP", url,
        price: { ...termPrice({ total: num(prices[i]), months: yearly ? 12 : 1 }), note: yearly ? "Yearly price." : "Monthly price, managed KVM VPS; cPanel licence extra." },
        specs: {
          websites: category === "vps" ? null : many(sites[i]), ...(category === "reseller" ? { accounts: null } : {}),
          storageGB: firstNum(disk[i]), storageType: category === "vps" ? "SSD" : null, ramGB: category === "vps" ? num(ram[i]) : null, vcpu: null,
          bandwidthGB: gb(bw[i]), emailAccounts: category === "shared" ? many(email[i]) : null,
        },
        features: category === "vps" ? ["ssh", "root-access", "managed"] : category === "reseller" ? ["cpanel"] : ["email"],
        locations: [],
      });
    });
  }
  return plans;
}
