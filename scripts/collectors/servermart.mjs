import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Linux web hosting (Virtualmin): "Yearly vRegular Tk.1,683 Billed annually Order Now vStandard Tk.3,162 Billed annually
// ... Web Hosting Features Disk Space 1GB 5GB 10GB 20GB MySQL Database 2 10 Unlimited* Unlimited* ... Bandwidth (Traffic)
// 250GB 512GB 1TB Unlimited*". Yearly prices; the page doesn't give a renewal price. The VPS store loads by script.
const URL = "https://servermart.net/web/?services=linux-web-hosting";

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const heads = [...text.matchAll(/(v[A-Z]\w+) Tk\.([\d,]+) Billed annually/g)];
  const row = (from, to, re) => [...(text.match(new RegExp(`${from} (.*?) ${to}`))?.[1] ?? "").matchAll(re)].map((m) => m);
  const disk = row("Web Hosting Features Disk Space", "MySQL", /(\d+)GB/g).map((m) => Number(m[1]));
  const bw = row("Bandwidth \\(Traffic\\)", "PhpMyAdmin", /(\d+)(GB|TB)|Unlimited/g).map((m) => (m[1] ? Number(m[1]) * (m[2] === "TB" ? 1000 : 1) : "unmetered"));
  return heads.map((h, i) => ({
    name: h[1],
    category: "shared",
    currency: "BDT",
    url: URL,
    price: { ...termPrice({ total: num(h[2]), months: 12 }), renewalMonthly: null, note: "Yearly price, Virtualmin panel; the page doesn't say what it renews at." },
    specs: { websites: "unlimited", storageGB: disk[i] ?? null, storageType: null, ramGB: null, vcpu: null, bandwidthGB: bw[i] ?? null, emailAccounts: null },
    features: ["free-ssl"],
    locations: ["BD"],
  }));
}
