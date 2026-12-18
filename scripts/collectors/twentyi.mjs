import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// GBP. 20i (UK). Monthly, no contract; the shared and reseller plans cost £1 for the first month. Pages don't say whether prices
// include VAT. Shared: "Plan 1 First Month £ 1 Then only £20/mo ... Plan Specifications 1 Website 10 GB Storage 100 GB Bandwidth 20 x 10
// GB Mailboxes". Reseller: "Reseller 25 First month £1 Then £39.99 /mo ... 25 hosting accounts ... Unlimited SSD web space". Managed
// cloud servers: "X Large £119.99 /mo ... Server Specifications 8 core Processor 16 GB RAM 320 GB SSD Disk Space 10 TB Bandwidth".
// Data centres in the UK, US and Asia.
const BASE = "https://www.20i.com/";
const FIRST = (p) => `£1 for the first month, then £${p}/month; no contract.`;

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const web = await page("web-hosting");
  for (const m of web.matchAll(/(Startup|Plan \d+) First Month £ 1 Then only £([\d.]+)\/mo .{0,120}?Plan Specifications (\d+) Websites? (\d+) GB Storage (\d+) (GB|TB) Bandwidth (\d+) x \d+ GB Mailboxes/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "GBP", url: BASE + "web-hosting",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: FIRST(m[2]) },
      specs: { websites: num(m[3]), storageGB: num(m[4]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: num(m[5]) * (m[6] === "TB" ? 1000 : 1), emailAccounts: num(m[7]) },
      features: ["free-ssl", "email", "cdn", "daily-backups", "free-migration"], locations: ["GB", "US", "SG"],
    });
  }

  const resel = await page("reseller-hosting");
  for (const m of resel.matchAll(/(Reseller (?:\d+|Unlimited)) First month £1 Then £([\d.]+) \/mo .{0,60}?Plan Specifications (\d+|Unlimited) hosting accounts/g)) {
    plans.push({
      name: m[1], category: "reseller", currency: "GBP", url: BASE + "reseller-hosting",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: `${FIRST(m[2])} Web space and bandwidth advertised as unlimited.` },
      specs: { websites: null, accounts: m[3] === "Unlimited" ? "unlimited" : num(m[3]), storageGB: null, storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "email", "free-migration"], locations: ["GB", "US", "SG"],
    });
  }

  const cloud = await page("managed-cloud-servers");
  for (const m of cloud.matchAll(/(Micro|Small|Medium|Large|\d*X Large) £([\d.]+) \/mo .{0,420}?Specifications (\d+) cores? Processor (\d+) GB RAM (\d+) GB (SSD|NVMe) Disk Space (\d+) TB Bandwidth/g)) {
    plans.push({
      name: `Managed Cloud ${m[1]}`, category: "managed-cloud", currency: "GBP", url: BASE + "managed-cloud-servers",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: "Monthly price; no contract." },
      specs: { websites: "unlimited", storageGB: num(m[5]), storageType: m[6], ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[7]) * 1000, emailAccounts: "unlimited" },
      features: ["free-ssl", "email", "ssh", "cdn", "daily-backups", "free-migration", "managed"], locations: [],
    });
  }
  return plans;
}
