import { fetchPage, toText, num, readSpecs, termPrice } from "../lib/html.mjs";

// Cards, in USD: "$1.06 /mo $12.71 /yr Starter Seize the best deal ... Coupon: GMHF 1GB Nvme SSD Disk Space 100GB
// Bandwidth Host 1 Extra Website ... Full Specifiation". A table below gives "CPU Cores 1 Core 1 Core 1.5 Core RAM 2 GB
// 3 GB 4 GB". The yearly price is used; the page doesn't say what it renews at, and the coupon on each card isn't
// applied.
const PAGES = [
  { url: "https://gotmyhost.com/shared-hosting", category: "shared", locations: ["US"] },
  { url: "https://gotmyhost.com/shared-hosting-bdix", category: "bdix", locations: ["BD"] },
];
const CARD = /\$([\d.]+) \/mo \$([\d.]+) \/yr (\w+) (.*?)Full Specifiation/g;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const cards = [...text.matchAll(CARD)];
    const table = text.slice(cards.at(-1)?.index ?? 0);
    const cpu = [...(table.match(/CPU Cores (.*?) RAM/)?.[1] ?? "").matchAll(/([\d.]+) Core/g)].map((x) => Number(x[1]));
    const ram = [...(table.match(/RAM (.*?) Disk I\/O/)?.[1] ?? "").matchAll(/([\d.]+) GB/g)].map((x) => Number(x[1]));
    cards.forEach((m, i) => {
      const [, monthly, yearly, name, raw] = m;
      const extra = raw.match(/Host (\d+) Extra Website/);
      const { specs, features } = readSpecs(raw.replace(/(\d+)GB Nvme/i, "$1 GB NVMe"));
      plans.push({
        name: page.category === "bdix" ? `BDIX ${name}` : name,
        category: page.category,
        currency: "USD",
        url: page.url,
        price: { ...termPrice({ total: num(yearly), months: 12 }), renewalMonthly: null, note: `Yearly price ($${monthly}/mo billed monthly); the page doesn't say what it renews at.` },
        specs: { ...specs, websites: extra ? Number(extra[1]) + 1 : specs.websites, vcpu: cpu[i] ?? specs.vcpu, ramGB: ram[i] ?? specs.ramGB },
        features: [...new Set([...features, "cpanel", "litespeed"])],
        locations: page.locations,
      });
    });
  }
  return plans;
}
