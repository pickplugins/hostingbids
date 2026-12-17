import { fetchPage, toText, num, uniqueNames } from "../lib/html.mjs";

// Prices in USD: "Starter $12.00 /Y best value Business $25.00 /Y Premium $60.00 /Y All Shared Hosting Features ...
// Regularly $24.00 BUY NOW ...", then a comparison table: "Number of Websites 1 Website 2 Website 5 Website ... Space
// 1 GB SSD 5 GB SSD Unlimited SSD Bandwidth 10GB 50GB Unlimited Sub-domain ...". Shared plans are yearly (/Y), VPS and
// reseller monthly (/M); "Regularly" is the crossed-out price. The pages don't say what plans renew at.
const HEADS = /(\w+) \$([\d.]+) \/([YM])/g;

/** The cells of a table row, between its label and the next row's label. */
function row(text, from, to, re) {
  const cells = text.match(new RegExp(`${from} (.*?) ${to}`))?.[1] ?? "";
  return [...cells.matchAll(re)].map((m) => (/unlimited/i.test(m[0]) ? "unlimited" : num(m[1]) * (/TB/i.test(m[0]) ? 1000 : 1)));
}

async function read(url, category) {
  const text = toText(await fetchPage(url));
  const t = text.slice(text.search(/Perfect For You!/i));
  const heads = [...t.slice(0, t.indexOf(" All ")).matchAll(HEADS)];
  const regular = [...t.matchAll(/Regularly \$([\d.]+)/g)].map((m) => num(m[1]));
  return { t, heads, regular, url, category };
}

function price(head, regular) {
  const months = head[3] === "Y" ? 12 : 1;
  const total = num(head[2]);
  return {
    introMonthly: Math.round((total / months) * 100) / 100,
    renewalMonthly: null,
    termMonths: months,
    upfront: total,
    listMonthly: regular ? Math.round((regular / months) * 100) / 100 : null,
    note: `${months === 12 ? "Yearly" : "Monthly"} price${regular ? ` (regularly $${regular.toFixed(2)})` : ""}; the page doesn't say what it renews at.`,
  };
}

async function collectShared() {
  const { t, heads, regular, url } = await read("https://natoreit.com/shared-hosting", "shared");
  const sites = row(t, "Number of Websites", "Domain Registration", /(\d+) Website/g);
  const disk = row(t, "Space", "Bandwidth", /(\d+) GB|Unlimited/g);
  const bw = row(t, "Bandwidth", "Sub-domain", /(\d+) ?GB|Unlimited/g);
  const mail = row(t, "Email Accounts", "MySQL", /(\d+)|Unlimited/g);
  return heads.map((h, i) => ({
    name: h[1],
    category: "shared",
    currency: "USD",
    url,
    price: price(h, regular[i]),
    specs: {
      websites: sites[i] ?? null,
      storageGB: disk[i] === "unlimited" ? null : disk[i] ?? null, // unlimited storage is left blank
      storageType: "SSD",
      ramGB: null,
      vcpu: null,
      bandwidthGB: bw[i] === "unlimited" ? "unmetered" : bw[i] ?? null,
      emailAccounts: mail[i] ?? null,
    },
    features: ["free-ssl", "email", "cpanel", "litespeed"],
    locations: [],
  }));
}

async function collectVps() {
  const { t, heads, regular, url } = await read("https://natoreit.com/vps", "vps");
  const cpu = row(t, "CPU", "RAM", /(\d+) Cores/g);
  const ram = row(t, "RAM", "SSD", /(\d+) GB/g);
  const disk = row(t, "SSD", "Port", /([\d.]+) (?:GB|TB)/g);
  const bw = row(t, "Traffic \\(100 Mbit\\/s\\)", "Incoming", /(\d+) TB/g);
  return uniqueNames(heads.map((h, i) => ({
    name: `VPS ${h[1]}`,
    category: "vps",
    currency: "USD",
    url,
    price: { ...price(h, regular[i]), note: `Monthly price${regular[i] ? ` (regularly $${regular[i].toFixed(2)})` : ""}, with cPanel/WHM and LiteSpeed included.` },
    specs: { websites: null, storageGB: disk[i] ?? null, storageType: "SSD", ramGB: ram[i] ?? null, vcpu: cpu[i] ?? null, bandwidthGB: bw[i] ?? null, emailAccounts: null },
    features: ["cpanel", "ssh"],
    locations: [],
  })));
}

async function collectReseller() {
  const { t, heads, regular, url } = await read("https://natoreit.com/reseller-hosting", "reseller");
  const accounts = row(t, "cPanel Accounts Supported", "Disk Space", /(\d+)|Unlimited/g);
  const disk = row(t, "Disk Space", "Bandwidth", /(\d+) GB|Unlimited/g);
  return heads.map((h, i) => ({
    name: `Reseller ${h[1]}`,
    category: "reseller",
    currency: "USD",
    url,
    price: price(h, regular[i]),
    specs: {
      websites: null,
      accounts: accounts[i] ?? null,
      storageGB: disk[i] === "unlimited" ? null : disk[i] ?? null,
      storageType: "SSD",
      ramGB: null,
      vcpu: null,
      bandwidthGB: "unmetered",
      emailAccounts: null,
    },
    features: ["free-ssl", "cpanel"],
    locations: [],
  }));
}

export default async function collect() {
  return [...(await collectShared()), ...(await collectVps()), ...(await collectReseller())];
}
