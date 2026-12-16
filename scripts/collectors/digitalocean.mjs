import { fetchPage, toText, num, toGB } from "../lib/html.mjs";

// The Basic Droplets table, Regular CPU (the tab shown first):
// "512 MiB 1 vCPU 500 GiB 10 GiB $0.00595 $ 4.00"
const URL = "https://www.digitalocean.com/pricing/droplets";
const ROW = /([\d.]+) (MiB|GiB) (\d+) vCPUs? ([\d,]+) GiB (\d+) GiB \$[\d.]+ \$ ([\d.,]+)/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const start = text.indexOf("Basic Droplets");
  const end = text.indexOf("CPU-Optimized Droplets", start);
  if (start < 0 || end < 0) throw new Error("Basic Droplets table not found");
  const table = text.slice(start, end);

  return [...table.matchAll(ROW)].map((m) => {
    const ram = toGB(m[1], m[2]);
    const price = num(m[6]);
    return {
      name: `Basic ${m[2] === "MiB" ? `${m[1]} MB` : `${m[1]} GB`} / ${m[3]} vCPU`,
      category: "cloud",
      url: URL,
      price: { introMonthly: price, renewalMonthly: price, termMonths: 1, upfront: price, listMonthly: null },
      specs: {
        websites: "unlimited",
        storageGB: Number(m[5]),
        storageType: "SSD",
        ramGB: ram,
        vcpu: Number(m[3]),
        bandwidthGB: num(m[4]),
        emailAccounts: null,
      },
      features: ["root-access", "ssh", "hourly-billing"],
    };
  });
}
