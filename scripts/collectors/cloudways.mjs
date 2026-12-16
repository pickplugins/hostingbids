import { fetchPage, ldOffers, toGB } from "../lib/html.mjs";

// The pricing page's JSON-LD names every server size, e.g.
// "Flexible DigitalOcean Standard Basic Micro (1GB RAM, 1 vCPU, 25GB SSD, 1TB bandwidth)"
const URL = "https://www.cloudways.com/en/pricing.php";
/** Smallest sizes per cloud; the full list runs to well over a hundred. */
const PER_CLOUD = 4;

export default async function collect() {
  const offers = ldOffers(await fetchPage(URL)).filter((o) => o.name && /^Flexible /.test(o.name) && o.price > 0);
  const count = {};
  const plans = [];

  for (const o of offers) {
    const m = o.name.match(/^Flexible (\S+(?: Cloud)?)\s+(.*?)\s*\((.*)\)$/);
    if (!m) continue;
    const cloud = m[1] === "Google" ? "Google Cloud" : m[1];
    count[cloud] = (count[cloud] ?? 0) + 1;
    if (count[cloud] > PER_CLOUD) continue;

    const specs = m[3];
    const ram = specs.match(/([\d.]+)\s?(GB|MB) RAM/i);
    const cpu = specs.match(/([\d.]+)\s?vCPU/i);
    const disk = specs.match(/([\d.]+)\s?(GB|TB)\s?(SSD|Storage|NVMe)/i);
    const bw = specs.match(/([\d.]+)\s?(GB|TB) bandwidth/i);

    plans.push({
      name: `${cloud} ${m[2].replace(/^Standard\s+/, "")}`.trim(),
      category: "managed-cloud",
      url: URL,
      price: { introMonthly: o.price, renewalMonthly: o.price, termMonths: 1, upfront: o.price, listMonthly: null },
      specs: {
        websites: "unlimited",
        storageGB: disk ? toGB(disk[1], disk[2]) : null,
        storageType: disk && /nvme/i.test(disk[3]) ? "NVMe" : "SSD",
        ramGB: ram ? toGB(ram[1], ram[2]) : null,
        vcpu: cpu ? Number(cpu[1]) : null,
        bandwidthGB: bw ? toGB(bw[1], bw[2]) : null,
        emailAccounts: null,
      },
      features: ["free-ssl", "cdn", "staging", "daily-backups", "ssh", "managed"],
    });
  }

  return plans;
}
