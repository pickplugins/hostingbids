import { fetchPage, num, termPrice } from "../lib/html.mjs";

// PHP, monthly. ZOOM (ZPH Digital). Its plan tables have unbalanced HTML comments, so tags are stripped without dropping comments.
// Rapid (shared): "SWIFT Perfect shared hosting plan for beginners Web Space 5GB RAM 2GB Control Panel cPanel Only ₱ 200.00 PHP
// /month"; Stellar (cloud shared): "BIZARRE Reliable low-cost Cloud plan SSD Web Space 45GB Bandwidth Unlimited ... Only ₱ 1,150.00";
// Cosmic (the page calls it reseller hosting): "VAST Perfect reseller hosting plan for beginners Web Space 10GB ...". Managed VPS:
// "VPS Lite Perfect VPS plan for beginners 3.50GHz/2 Cores 4GB 200GB SSD Up to 1Gbit/s Only ₱ 7,850.00 PHP /month".
const BASE = "https://www.zoom.ph/";
const T = (s) => s.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[#\w]+;/g, " ").replace(/\s+/g, " ");
const PAGES = [["rapid.php", "Rapid", "shared"], ["stellar.php", "Stellar", "shared"], ["cosmic.php", "Cosmic", "reseller"]];

export default async function collect() {
  const plans = [];
  for (const [path, line, category] of PAGES) {
    const text = T(await fetchPage(BASE + path));
    const seen = new Set();
    for (const m of text.matchAll(/([A-Z]{4,}) ((?:Perfect|Reliable|Advanced)[^₱]{0,60}?) (SSD )?Web Space (\d+)GB (?:RAM (\d+)GB|Bandwidth Unlimited) Control Panel cPanel Only ₱ ([\d,.]+) PHP \/month/g)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      plans.push({
        name: `${line} ${m[1][0]}${m[1].slice(1).toLowerCase()}`, category, currency: "PHP", url: BASE + path,
        price: { ...termPrice({ total: num(m[6]), months: 1 }), note: "Monthly price." },
        specs: { websites: null, ...(category === "reseller" ? { accounts: null } : {}), storageGB: num(m[4]), storageType: m[3] ? "SSD" : null, ramGB: m[5] ? num(m[5]) : null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: null },
        features: ["cpanel", "weekly-backups"], locations: [],
      });
    }
  }
  const VPS_URL = "https://zoom.ph/vps-hosting.php";
  const vps = T(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(VPS [A-Z][a-z]+) [A-Z][^₱]{0,50}? [\d.]+GHz\/(\d+) Cores (\d+)GB (\d+)(GB|TB) SSD Up to 1Gbit\/s Only ₱ ([\d,.]+) PHP \/month/g)) {
    plans.push({
      name: m[1], category: "vps", currency: "PHP", url: VPS_URL,
      price: { ...termPrice({ total: num(m[6]), months: 1 }), note: "Monthly price, managed; cPanel licence with selected plans." },
      specs: { websites: null, storageGB: num(m[4]) * (m[5] === "TB" ? 1000 : 1), storageType: "SSD", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access", "managed"], locations: [],
    });
  }
  return plans;
}
