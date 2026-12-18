import { fetchPage, toText, num, readSpecs, resellerSpecs, termPrice, dedicatedSpecs } from "../lib/html.mjs";

// PKR, Lahore. Hosting cards give every term with its first-term discount and renewal: "Starter Rs. 1450 /mo Billed monthly
// ... Rs. 8700/Year 15% OFF Rs. 7398 /Year Renews at Rs. 8700 /Year ... Rs. 24795/3 Years 15% OFF Rs. 21084 /3 Years Renews at
// Rs. 24795 /3 Years 20GB SSD Diskspace Unlimited Bandwidth 10 Email Accounts 2 Websites ... Buy Now". The yearly price and its
// renewal are used. The cloud plans (own CPU and RAM, control panel, websites) are managed cloud. VPS in Lahore: "pak-vps-1 Your
// own virtual server Processor Guaranteed CPU 4 vCore (2.4 GHz) Memory: 4 GB RAM Disk 40 GB Data Transfer: Unlimited Rs. 14400
// /mo ... Billed at Rs. 155520 /12 Months" (the yearly bill is read from just before the card). Dedicated servers hosted in
// Pakistan: "PK Pak-Server-1 ... Processor Intel Xeon 16 GB RAM Storage 256 GB SSD ... Rs. 43,250 per month".
const PAGES = [
  { url: "https://creativeon.com/shared-hosting/", category: "shared" },
  { url: "https://creativeon.com/wordpress-hosting/", category: "wordpress" },
  { url: "https://creativeon.com/reseller-hosting/", category: "reseller" },
  { url: "https://creativeon.com/cloud-hosting-service/", category: "managed-cloud" },
];
const VPS_URL = "https://creativeon.com/vps-hosting-in-pakistan/";
const DEDICATED_URL = "https://creativeon.com/dedicated-server-in-pakistan/";
const CARD = /(?<=(?:Buy Now|Years|Most \w+|Monthly Yearly(?: 2 Years)?(?: 3 Years)?) )([A-Z][\w ]{2,30}?) Rs\. (\d+) \/mo Billed monthly (?:(?!Buy Now).)*?Rs\. (\d+) ?\/Year(?: 15% OFF Rs\. (\d+) \/Year Renews at Rs\. \d+ \/Year)? ((?:(?!Buy Now).)*?) Buy Now/g;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const body = m[5].replace(/.*(?:Renews at Rs\. \d+|Rs\. \d+ ?)\/\d Years /, "").replace(/ Diskspace/g, " Disk Space").replace(/Data Transfer/, "Bandwidth").replace(/(\d+) Cpanel Accounts/i, "$1 cPanel Accounts");
      const spec = page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      if (page.category === "managed-cloud") {
        spec.specs.vcpu = num(body.match(/(\d+) CPU Cores/)?.[1]);
        spec.specs.ramGB = num(body.match(/(\d+) ?GB RAM/)?.[1]);
      }
      plans.push({
        name: m[1].replace(/^Most \w+ /, "").trim(),
        category: page.category,
        currency: "PKR",
        url: page.url,
        price: { ...termPrice({ total: num(m[4] ?? m[3]), months: 12, renewalTotal: num(m[3]) }), note: `Yearly price${m[4] ? " with its 15% first-year discount" : ""}; Rs. ${m[2]} billed monthly.` },
        specs: spec.specs,
        features: [...new Set([...spec.features, "free-ssl", "email"])],
        locations: [],
      });
    }
  }

  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/Billed at Rs\. (\d+) \/12 Months(?:(?!Your own virtual server).)*?(pak-vps-\d+) Your own virtual server Processor Guaranteed CPU (\d+) vCore[^M]*Memory: (\d+) GB RAM Disk (\d+) GB Data Transfer: (\w+) Rs\. (\d+) \/mo/g)) {
    plans.push({
      name: m[2].replace("pak-vps", "Pak VPS"),
      category: "vps",
      currency: "PKR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[1]), months: 12 }), note: `Yearly price; Rs. ${m[7]} billed monthly. Servers in Lahore.` },
      specs: { websites: null, storageGB: num(m[5]), storageType: null, ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: /unlimited/i.test(m[6]) ? "unmetered" : null, emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: ["PK"],
    });
  }

  const dedicated = toText(await fetchPage(DEDICATED_URL));
  for (const m of dedicated.matchAll(/PK (Pak-Server-\d+) Delivered in 8 hours Processor (Intel [\w ]+?) (\d+) GB RAM Storage ([\d.]+ (?:GB|TB) \w+).*? Rs\. ([\d,]+) per month/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[2], ram: m[3], disks: m[4] });
    plans.push({
      name: m[1],
      category: "dedicated",
      currency: "PKR",
      url: DEDICATED_URL,
      price: { ...termPrice({ total: num(m[5]), months: 1 }), renewalMonthly: null, note: "Monthly price; servers in Lahore, Karachi or Islamabad. The page doesn't name the Xeon model or say what it renews at." },
      specs,
      features,
      locations: ["PK"],
    });
  }
  return plans;
}
