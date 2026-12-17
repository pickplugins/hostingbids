import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Shared: "Plan 1 - Web Hosting BDT 2,000 /year Order Now Disk Space 2GB Disk Space Bandwidth 120GB Bandwidth Websites
// 3 Websites ... LIFETIME DOMAIN FREE* SINGAPORE / BDIX". Yearly prices; the page doesn't give a renewal price.
// /web-hosting and /shared-hosting list the same plans, so one is read.
const URL = "https://www.wehostdhaka.com/shared-hosting";
const CARD = /Plan (\d+) - Web Hosting BDT ([\d,]+) \/year Order Now (.*?)(?= Plan \d+ - Web Hosting|$)/g;

async function collectShared() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(CARD)].map((m) => {
    const body = m[3];
    const sites = body.match(/(?:Websites|Domains) (\d+|Unlimited) (?:Websites|Domains)/)?.[1];
    return {
      name: `Plan ${m[1]}`,
      category: "shared",
      currency: "BDT",
      url: URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
      specs: {
        websites: sites ? (sites === "Unlimited" ? "unlimited" : Number(sites)) : null,
        storageGB: Number(body.match(/Disk Space (\d+)GB/)?.[1]) || null,
        storageType: "SSD",
        ramGB: null,
        vcpu: null,
        bandwidthGB: Number(body.match(/Bandwidth (\d+)GB/)?.[1]) || null,
        emailAccounts: /Unlimited Email Accounts/.test(body) ? "unlimited" : null,
      },
      features: ["free-ssl", "email", ...(/DOMAIN FREE/i.test(body) ? ["free-domain"] : [])],
      locations: ["SG", "BD"],
    };
  });
}

// VPS: "KVM VPS 2G SG1 / BDIX 1,490 /mo 2 Dedicated vCPU 4 GB ECC RAM 60 GB Gen4 NVMe SSD Full Root SSH + IPv4 Deploy VPS".
const VPS_URL = "https://www.wehostdhaka.com/vps";
const VPS = /(KVM VPS \d+G) (?:[A-Z][A-Z0-9 \/]*? )?([\d,]+) \/mo (\d+) Dedicated vCPU (\d+) GB ECC RAM (\d+) GB Gen4 NVMe SSD/g;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  return [...text.matchAll(VPS)].map((m) => ({
    name: m[1],
    category: "vps",
    currency: "BDT",
    url: VPS_URL,
    price: termPrice({ total: num(m[2]), months: 1, note: "Monthly price; servers in Singapore or Dhaka (BDIX)." }),
    specs: { websites: null, storageGB: Number(m[5]), storageType: "NVMe", ramGB: Number(m[4]), vcpu: Number(m[3]), bandwidthGB: null, emailAccounts: null },
    features: ["ssh", "root-access"],
    locations: ["SG", "BD"],
  }));
}

export default async function collect() {
  return [...(await collectShared()), ...(await collectVps())];
}
