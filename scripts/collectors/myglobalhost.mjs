import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// INR. Indian host (since 2020). Shared cards show each term: "MYLT-1 rs 54 month Normally Rs.219 ... 1 Month at Rs 219/mo 60%
// Discount 1 Year at Rs 85/mo 75% Discount 3 Year at Rs 54/mo Hosting Configuration Free Domain Not Included Host 1 Website cPanel
// Control Panel 2 GB Disk Storage 100% NVMe SSD Storage ... 2 Email ID's"; the 1-year rate is used. Renewal isn't stated. SSD VPS
// is monthly: "CLVPS-N1 rs 875 month Normally Rs 1,225 Configuration 3 Core 8 GB RAM 150 GB SSD 30 TB Monthly Bandwidth", with
// servers in the USA, India, Europe and Singapore.
const BASE = "https://www.myglobalhost.net/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}webhosting/`));
  for (const m of shared.matchAll(/(MYLT-\d+) rs [\d,]+ month Normally Rs\.?([\d,]+) .{0,120}?1 Year at Rs ([\d,]+)\/mo .{0,120}?Free Domain (Not Included|Doman [^H]{0,40}) Host (\d+|Unlimited) Websites? cPanel Control Panel (\d+) GB Disk Storage .{0,200}?(\d+|Unlimited) Email ID/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "INR", url: `${BASE}webhosting/`,
      price: { ...termPrice({ total: num(m[3]) * 12, months: 12, list: num(m[2]) }), renewalMonthly: null, note: `1-year rate (Rs ${m[2]}/mo paying monthly); renewal not stated.` },
      specs: { websites: m[5] === "Unlimited" ? "unlimited" : num(m[5]), storageGB: num(m[6]), storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: m[7] === "Unlimited" ? "unlimited" : num(m[7]) },
      features: ["free-ssl", "email", "cpanel", "litespeed", ...(/Not/.test(m[4]) ? [] : ["free-domain"])], locations: [],
    });
  }
  const vps = toText(await fetchPage(`${BASE}ssd-vps/`));
  for (const m of vps.matchAll(/(CLVPS-N\d+) rs ([\d,]+) month Normally Rs ([\d,]+) Configuration (\d+) Core (\d+) GB RAM (\d+) GB SSD (\d+) TB Monthly Bandwidth/g)) {
    plans.push({
      name: m[1], category: "vps", currency: "INR", url: `${BASE}ssd-vps/`,
      price: { ...termPrice({ total: num(m[2]), months: 1, list: num(m[3]) }), renewalMonthly: null, note: "Monthly price (regular price shown crossed out); servers in the USA, India, Europe or Singapore." },
      specs: { websites: null, storageGB: num(m[6]), storageType: "SSD", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: num(m[7]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["US", "IN", "SG"],
    });
  }
  return plans;
}
