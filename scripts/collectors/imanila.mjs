import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// PHP. Web agency that sells hosting. Shared is yearly: "Bronze 10GB 3300 /year Choose Package 10GB 100GB /month 99.5% uptime 10
// Email Accounts". Business cloud hosting is managed cPanel hosting on its own resources in Singapore, with monthly and yearly
// prices ("Basic 100GB 4000 /month 44000 /year Choose Package 100GB 4 vCPU 6GB 30 TB /month") plus a one-time PHP 5,000 setup fee;
// the yearly price is used.
const SHARED_URL = "https://imanila.ph/hosting/shared-web-email-hosting/";
const CLOUD_URL = "https://imanila.ph/hosting/business-cloud-hosting/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(Bronze|Silver|Gold|Platinum|Diamond) (\d+)GB ([\d,]+) \/year Choose Package \d+GB (\d+)GB \/month 99\.5% uptime (\d+) Email Accounts/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "PHP", url: SHARED_URL,
      price: { ...termPrice({ total: num(m[3]), months: 12 }), note: "Yearly price." },
      specs: { websites: 1, storageGB: num(m[2]), storageType: null, ramGB: 0.5, vcpu: null, bandwidthGB: num(m[4]), emailAccounts: num(m[5]) },
      features: ["email", "cpanel"], locations: [],
    });
  }
  const cloud = toText(await fetchPage(CLOUD_URL));
  for (const m of cloud.matchAll(/(Basic|Pro|Premium|Enterprise) \d+GB ([\d,]+) \/month ([\d,]+) \/year Choose Package (\d+)GB (\d+) vCPU (\d+)GB (\d+) TB \/month/g)) {
    plans.push({
      name: `Business Cloud ${m[1]}`, category: "managed-cloud", currency: "PHP", url: CLOUD_URL,
      price: { ...termPrice({ total: num(m[3]), months: 12, list: num(m[2]) }), note: `Yearly price (PHP ${m[2]}/mo paying monthly); one-time PHP 5,000 setup fee; Singapore.` },
      specs: { websites: "unlimited", storageGB: num(m[4]), storageType: "NVMe", ramGB: num(m[6]), vcpu: num(m[5]), bandwidthGB: num(m[7]) * 1000, emailAccounts: "unlimited" },
      features: ["cpanel", "email"], locations: ["SG"],
    });
  }
  return plans;
}
