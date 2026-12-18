import { fetchPage, toText, num, termPrice, readSpecs, dedicatedSpecs } from "../lib/html.mjs";

// PKR, Lahore (since 2002). Shared and reseller cards state the first term and the renewal: "Lite Save 33% Rs 499 /mon Rs 333
// /mon Get Started Pay Rs11,998 for 3 years. Renews at Rs499/mo, billed yearly at Rs17,998. 3GB SSD Storage 1 Website ...
// Unlimited Bandwidth ... 5 Email IDs". (The WordPress page lists the same plans.) Reseller: "WEB-4 Rs 1,273 /mon Get Started Pay
// Rs15,277 for 1 year. Renews at ... 5GB Web Space 300GB Bandwidth 10 cPanel/WHM Accounts". Cloud VPS: "Cloud Basic Save 30% Rs
// 5,099 /mon Rs 3,570 /mon Get Started Rs 5,099 /mon when you renew 2 vCores CPU 4GB DDR5 RAM 40GB NVMe SSD Disk Space 20TB
// Bandwidth"; the page doesn't say which term the discount needs. PK VPS (servers in Pakistan), monthly: "PK VPS-1 Rs 6,281 /mon
// Get Started 1 vCore CPU 2GB RAM 40GB Disk Space 100GB Bandwidth". Dedicated: "DS01 Save 5% Rs 31,304 /mon Rs 29,739 /mon Get
// Started Rs 31,304 /mon when you renew Intel Core i7-7700 32GB RAM 2 x 512GB NVMe SSD ... 20TB Bandwidth".
const SHARED_URL = "https://websouls.com/hosting/shared-hosting";
const RESELLER_URL = "https://websouls.com/hosting/reseller-hosting";
const VPS_URL = "https://websouls.com/hosting/vps-hosting";
const PKVPS_URL = "https://websouls.com/hosting/pk-vps";
const DEDICATED_URL = "https://websouls.com/hosting/dedicated-server";
const TERM = /(?:Save \d+% Rs [\d,]+ \/mon )?Rs ([\d,]+) \/mon Get Started Pay Rs([\d,]+) for (\d) years?\. Renews at Rs([\d,]+)\/mo, billed yearly at Rs([\d,]+)\. (.*?)(?= Proactive Support| NodeJs[^ ]* [\w ]*?Supported|$)/;

function termOf(m) {
  const months = num(m[4]) * 12;
  // The card's "Renews at Rs499/mo" is used: on Lite it disagrees with the yearly figure beside it (Rs17,998).
  return { ...termPrice({ total: num(m[3]), months, renewalTotal: num(m[5]), renewalMonths: 1 }), note: `Rs. ${m[3]} for the first ${months === 12 ? "year" : `${months / 12} years`}; renews at Rs. ${m[5]}/month (billed yearly).` };
}

export default async function collect() {
  const plans = [];
  const seen = new Set();

  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(new RegExp(`(?<=[A-Z]{4,}(?: [A-Z]+)? )([A-Z][a-z]+) ${TERM.source}`, "g"))) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    const body = m[7].replace(/Email IDs/, "Email Accounts");
    const { specs, features } = readSpecs(body);
    plans.push({
      name: m[1],
      category: "shared",
      currency: "PKR",
      url: SHARED_URL,
      price: termOf(m),
      specs,
      features: [...new Set([...features.filter((f) => f !== "free-domain"), ...(/Free Domain \(/.test(body) ? ["free-domain"] : []), "free-ssl", "cpanel"])],
      locations: [],
    });
  }

  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(new RegExp(`(WEB-\\d+) ${TERM.source}`, "g"))) {
    const body = m[7];
    const acc = body.match(/(\d+|Unlimited) cPanel\/WHM Accounts/)?.[1];
    const domains = body.match(/No\. of Domains - (\d+|Unlimited)/)?.[1];
    const bw = body.match(/(\d+)(GB|TB) Bandwidth/);
    plans.push({
      name: `Reseller ${m[1]}`,
      category: "reseller",
      currency: "PKR",
      url: RESELLER_URL,
      price: termOf(m),
      specs: {
        websites: domains == null ? null : /unlimited/i.test(domains) ? "unlimited" : num(domains),
        accounts: acc == null ? null : /unlimited/i.test(acc) ? "unlimited" : num(acc),
        storageGB: num(body.match(/(\d+)GB Web Space/)?.[1]),
        storageType: null,
        ramGB: null,
        vcpu: null,
        bandwidthGB: bw ? (bw[2] === "TB" ? num(bw[1]) * 1000 : num(bw[1])) : null,
        emailAccounts: /Unlimited Email/.test(body) ? "unlimited" : null,
      },
      features: ["email", "cpanel"],
      locations: [],
    });
  }

  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(Cloud \w+) Save \d+% Rs ([\d,]+) \/mon Rs ([\d,]+) \/mon Get Started Rs [\d,]+ \/mon when you renew (\d+) vCores CPU (\d+)GB \w+ RAM (\d+)GB NVMe SSD Disk Space (\d+)TB Bandwidth/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "PKR",
      url: VPS_URL,
      price: { introMonthly: num(m[3]), renewalMonthly: num(m[2]), termMonths: null, upfront: null, listMonthly: num(m[2]), note: "Discounted monthly price; the page doesn't say which term it needs. Renews at the list price." },
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: num(m[7]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: [],
    });
  }

  const pk = toText(await fetchPage(PKVPS_URL));
  for (const m of pk.matchAll(/(PK VPS-\d+) Rs ([\d,]+) \/mon Get Started (\d+) vCores? CPU (\d+)GB RAM (\d+)GB Disk Space (\d+)GB Bandwidth/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "PKR",
      url: PKVPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly price; servers in Pakistan. The page doesn't say what it renews at." },
      specs: { websites: null, storageGB: num(m[5]), storageType: null, ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: num(m[6]), emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: ["PK"],
    });
  }

  const dedicated = toText(await fetchPage(DEDICATED_URL));
  for (const m of dedicated.matchAll(/(DS\d+) Save \d+% Rs ([\d,]+) \/mon Rs ([\d,]+) \/mon Get Started Rs [\d,]+ \/mon when you renew (.*?)(?= DS\d+ Save|$)/g)) {
    const body = m[4].replace(/[®™]/g, "");
    const cpu = body.match(/((?:Intel|AMD) [\w ]+?(?:-\w+| \d{4}\w*))/)?.[1];
    const { specs, features } = dedicatedSpecs({ model: cpu ?? m[1], ram: num(body.match(/(\d+)GB (?:DDR\d)?(?: ?ECC)?(?: Reg)? ?(?:RAM)?(?= \d+ x)/)?.[1] ?? body.match(/(\d+)GB (?:DDR\d )?RAM/)?.[1]), disks: body.match(/\d+ x [\d.]+(?:GB|TB) NVMe/)?.[0] ?? "", bandwidthGB: num(body.match(/(\d+)TB Bandwidth/)?.[1]) * 1000 || null });
    plans.push({
      name: `${m[1]} ${cpu ?? ""}`.trim(),
      category: "dedicated",
      currency: "PKR",
      url: DEDICATED_URL,
      price: { introMonthly: num(m[3]), renewalMonthly: num(m[2]), termMonths: null, upfront: null, listMonthly: num(m[2]), note: "Discounted monthly price; the page doesn't say which term it needs or where the server is." },
      specs,
      features,
      locations: [],
    });
  }
  return plans;
}
