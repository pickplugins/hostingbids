import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// INR. VPS (self-managed, India): "Basic Cloud Affordable hosting for small websites and apps ₹ 879 SAVE 25% ₹ 659 /Mo
// Buy Now 1 vCPU 2 GB RAM 30 GB SSD Storage 500 GB Bandwidth ...". Reseller, Plesk then cPanel: "Economy ... ₹ 499
// SAVE 50% ₹ 249 /Mo Billed for 36 month term. Buy Now Unlimited Websites 10 GB SSD Disk Space Unlimited Plesk Accounts
// ...". The struck-through price is kept as the list price; renewal isn't stated. The shared page loads prices by script.
const VPS_URL = "https://www.cantech.in/vps-hosting/";
const RESELLER_URL = "https://www.cantech.in/reseller-hosting/";
const VPS = /([A-Z]\w+ [A-Z]\w+) [A-Z][a-z-]+ [a-z][^₹]{0,70}₹ ([\d,]+) SAVE \d+% ₹ ([\d,]+) \/Mo Buy Now (\d+) vCPU (\d+) GB RAM (\d+) GB SSD Storage ([\d.]+) (TB|GB) Bandwidth/g;
const RES = /([A-Z]\w+) [A-Z][a-z-]+ [a-z][^₹]{0,70}₹ ([\d,]+) SAVE \d+% ₹ ([\d,]+) \/Mo Billed for (\d+) month term\. Buy Now (.*?) 24\/7 Support/g;
const NOTE = "The page doesn't say what it renews at.";

export default async function collect() {
  const plans = [];
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(VPS)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "INR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[3]), months: 1, list: num(m[2]) }), renewalMonthly: null, note: `Monthly price, self-managed. ${NOTE}` },
      specs: { websites: null, storageGB: num(m[6]), storageType: "SSD", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: num(m[7]) * (m[8] === "TB" ? 1000 : 1), emailAccounts: null },
      features: ["ssh", "daily-backups"],
      locations: ["IN"],
    });
  }
  const res = toText(await fetchPage(RESELLER_URL));
  let i = 0;
  for (const m of res.matchAll(RES)) {
    const body = m[5];
    const panel = /Plesk Accounts/.test(body) ? "Plesk" : "cPanel";
    const accounts = body.match(/(\d+|Unlimited) (?:cPanel|Plesk) Accounts/)?.[1];
    const months = num(m[4]);
    plans.push({
      name: `${panel} Reseller ${m[1]}`,
      category: "reseller",
      currency: "INR",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[3]) * months, months, list: num(m[2]) }), renewalMonthly: null, note: `Monthly rate on a ${months}-month term. ${NOTE}` },
      specs: { websites: "unlimited", accounts: accounts === "Unlimited" ? "unlimited" : accounts ? num(accounts) : null, storageGB: /Unlimited SSD/.test(body) ? null : num(body.match(/(\d+) GB SSD/)?.[1]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: /Unlimited Bandwidth/.test(body) ? "unmetered" : null, emailAccounts: "unlimited" },
      features: ["free-ssl", "email", panel === "Plesk" ? "plesk" : "cpanel"],
      locations: ["IN"],
    });
    i++;
  }
  return plans;
}
