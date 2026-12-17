import { fetchPage, toText, num, readSpecs, vpsSpecs, termPrice } from "../lib/html.mjs";

// BDIX cards: "Starter Plan Perfect for blogs ... ৳378 Billed monthly Order Now → Your Hosting Benefits 5 GB NVMe SSD
// Storage 250 GB Monthly Bandwidth 2 Domains Allowed 1 Core CPU 1 GB RAM ...". Each price element also carries
// data-monthly="৳378" data-yearly="৳3,780"; the yearly price (two months free) is used. Renewal isn't stated.
// The web hosting page lists the same plans, so only the BDIX page is read.
const BDIX_URL = "https://hostomega.com/bdix-hosting";
const CARD = /\b(?!Hosting\b)(\w+) Plan [^৳]*?৳[\d,]+ Billed monthly Order Now → Your Hosting Benefits:? (.*?)(?= (?:Recommended For Your Business )?\w+ Plan [A-Z]| Spatiality|$)/g;
const PRICES = /data-monthly="৳([\d,]+)"\s+data-yearly="৳([\d,]+)"/g;

const year = (monthly, yearly, note) => ({ ...termPrice({ total: num(yearly), months: 12, list: num(monthly) }), renewalMonthly: null, note });

async function collectBdix() {
  const html = await fetchPage(BDIX_URL);
  const prices = [...html.matchAll(PRICES)];
  return [...toText(html).matchAll(CARD)].map((m, i) => {
    const { specs, features } = readSpecs(m[2].replace(/(\d+) Domains Allowed/, "$1 Websites").replace(/Unlimited Domains/, "Unlimited Websites").replace(/Monthly Bandwidth/, "Bandwidth"));
    if (!prices[i]) throw new Error("price list and plan cards don't line up");
    return {
      name: `BDIX ${m[1]}`,
      category: "bdix",
      currency: "BDT",
      url: BDIX_URL,
      price: year(prices[i][1], prices[i][2], `Yearly price (৳${prices[i][1]}/mo billed monthly); the page doesn't say what it renews at.`),
      specs,
      features: [...new Set([...features, "free-ssl", "cpanel"])],
      locations: ["BD"],
    };
  });
}

// VPS: "BDIX KVM 2G ৳1,890 /mo Great for starters Ryzen 9 9950X CPU ... CORES: 1 RAM: 2 GB DISK: 30 GB NVME BANDWIDTH:
// 1000 GB Bangladesh Bangladesh United States Sold out Order Now →". Every card carries the "Sold out" label (it belongs
// to the location picker), so it isn't read as the plan being unavailable.
const VPS_URL = "https://hostomega.com/vps";
const VPS = /((?:BDIX )?\w+ KVM(?: \d+G)?) ৳([\d,]+) \/mo [^:]*?(Ryzen [\w ]+?|Xeon [\w-]+) CPU .*? CORES: (\d+) RAM: (\d+) GB DISK: (\d+) GB (NVME|SSD) BANDWIDTH: (\d+) GB/g;

async function collectVps() {
  const html = await fetchPage(VPS_URL);
  const prices = [...html.matchAll(PRICES)];
  return [...toText(html).matchAll(VPS)].map((m, i) => ({
    name: m[1],
    category: "vps",
    currency: "BDT",
    url: VPS_URL,
    price: prices[i] && num(prices[i][1]) === num(m[2])
      ? year(prices[i][1], prices[i][2], `Yearly price (৳${prices[i][1]}/mo billed monthly); ${m[3]} CPU. The page doesn't say what it renews at.`)
      : termPrice({ total: num(m[2]), months: 1, note: `Monthly price; ${m[3]} CPU.` }),
    ...vpsSpecs({ body: "Full root access", cpu: m[4], ram: m[5], storage: m[6], storageType: m[7] === "NVME" ? "NVMe" : "SSD", bandwidth: Number(m[8]) }),
    locations: ["BD", "US"],
  }));
}

export default async function collect() {
  return [...(await collectBdix()), ...(await collectVps())];
}
