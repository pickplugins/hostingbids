import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs } from "../lib/html.mjs";

// "GreenWeb Nano BDT 500 /year 5000MB Bandwidth 500MB SSD Disk Space 512MB RAM ... Server Location: Singapore ... Order Now"
const URL = "https://greenweb.com.bd/bd-linux-shared-hosting.php";
const PLAN = /GreenWeb (\w+) BDT ([\d,]+) \/\s?year (.*?)Order Now/gi;

async function collectHosting() {
  const text = toText(await fetchPage(URL));
  const plans = [];
  for (const m of text.matchAll(PLAN)) {
    const yearly = num(m[2]);
    const body = m[3];
    const { specs, features } = readSpecs(body);
    const sites = body.match(/(\d+) (?:Sub\/addon|Addon\/Sub) Domain/i);
    if (sites) specs.websites = Number(sites[1]) + 1;
    const mb = body.match(/(\d+)MB SSD Disk Space/i);
    if (mb) specs.storageGB = Number(mb[1]) / 1000; // sold as 500MB, 1000MB...: decimal units
    plans.push({
      name: m[1],
      category: "shared",
      currency: "BDT",
      url: URL,
      price: {
        introMonthly: Math.round((yearly / 12) * 100) / 100,
        renewalMonthly: null,
        termMonths: 12,
        upfront: yearly,
        listMonthly: null,
        note: "Yearly price; the page doesn't show a separate renewal price.",
      },
      specs,
      features,
      locations: /Server Location: Singapore/i.test(body) ? ["SG"] : [],
    });
  }
  return plans;
}

// VPS: "VPS 1 BDT 8000 /year Cpu Core 1 KVM Ram 4GB ... 40GB NVME Space 1 TB Bandwidth Root Access Fully Managed"
const VPS_URL = "https://greenweb.com.bd/bd-vps-hosting.php";
const VPS_PLAN = /(VPS \d+) BDT ([\d,]+) \/\s?year Cpu Core (\d+) (KVM|OpenVZ) Ram (\d+)GB .*? (\d+)GB (NVME|SSD) Space (\d+) ?TB Bandwidth(.*?)Contact Us/gi;

async function collectVps() {
  const text = toText(await fetchPage(VPS_URL));
  const plans = [];
  for (const v of text.matchAll(VPS_PLAN)) {
    const { specs, features } = vpsSpecs({ body: v[9], cpu: v[3], ram: v[5], storage: v[6], storageType: v[7].toUpperCase() === "NVME" ? "NVMe" : "SSD", bandwidth: Number(v[8]) * 1000 });
    plans.push({
      name: v[1],
      category: "vps",
      currency: "BDT",
      url: VPS_URL,
      price: { ...termPrice({ total: num(v[2]), months: 12 }), renewalMonthly: null, note: "Fully managed. Yearly price; the page doesn't show a separate renewal price or server location." },
      specs,
      features,
      locations: [],
    });
  }
  return plans;
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps())];
}
