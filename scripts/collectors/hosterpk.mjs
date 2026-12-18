import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// PKR, Islamabad. Shared plans are a column table: "Hosting Plan I Rs. 5,470 / year Order Now ... Hosting Plan IV Rs. 12,500 /
// year Order Now Disk Space 1000 MB ... Monthly Transfer (Bandwidth) 20 GB ... CPU Core 1 Core ... RAM 2GB ... Sites 1 3 5 7 ...
// Email Accounts 10 20 30 60". The page says plans renew at the same yearly price. VPS is a column table too ("MICRO Rs. 3,330 /
// month ... Cores 2 Cores ... RAM 4 GB RAM ... Disk Space 80 GB SSD ... Bandwidth 8 TB Bandwidth"), in Europe (EU and UK) by
// default. Reseller cards: "Reseller I Rs. 15,870 / year 5 cPanel Accounts 5 GB SSD Disk Space 100 GB Data Transfer".
const SHARED_URL = "https://www.hosterpk.com/hostingplans";
const VPS_URL = "https://www.hosterpk.com/vps-hosting";
const RESELLER_URL = "https://www.hosterpk.com/reseller-hosting";

/** The `count` values that follow `label` in a column table. */
const row = (text, label, count, unit = "") => {
  const m = text.match(new RegExp(`${label} ((?:[\\d.,]+ ?\\w*${unit} ?){${count}})`));
  return m ? [...m[1].matchAll(/([\d.,]+)/g)].map((x) => num(x[1])) : [];
};

export default async function collect() {
  const plans = [];

  const shared = toText(await fetchPage(SHARED_URL));
  const heads = [...shared.matchAll(/(Hosting Plan [IVX]+) Rs\. ([\d,]+) \/ year Order Now/g)];
  const n = heads.length;
  const disk = row(shared, "Disk Space", n, " MB");
  const bw = row(shared, "Monthly Transfer \\(Bandwidth\\)", n, " GB");
  const cpu = row(shared, "CPU Core", n, " Core");
  const ram = row(shared, "RAM", n, "GB");
  const sites = row(shared, "Sites", n);
  const email = row(shared, "Email Accounts", n);
  heads.forEach((m, i) => {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "PKR",
      url: SHARED_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), note: "Yearly price; the page says plans renew at the same yearly price." },
      specs: { websites: sites[i] ?? null, storageGB: disk[i] != null ? disk[i] / 1000 : null, storageType: "SSD", ramGB: ram[i] ?? null, vcpu: cpu[i] ?? null, bandwidthGB: bw[i] ?? null, emailAccounts: email[i] ?? null },
      features: ["free-ssl", "free-domain", "email", "cpanel"],
      locations: [],
    });
  });

  const vps = toText(await fetchPage(VPS_URL));
  const vheads = [...vps.matchAll(/\b([A-Z]{3,}) Rs\. ([\d,]+) \/ month(?= [A-Z]{3,} Rs\.| Cores)/g)];
  const vn = vheads.length;
  const cores = row(vps, "Cores", vn, " Cores");
  const vram = row(vps, "RAM", vn, " GB RAM");
  const vdisk = row(vps, "Disk Space", vn, " GB SSD");
  const vbw = row(vps, "Bandwidth", vn, " TB Bandwidth");
  vheads.forEach((m, i) => {
    plans.push({
      name: `VPS ${m[1][0]}${m[1].slice(1).toLowerCase()}`,
      category: "vps",
      currency: "PKR",
      url: VPS_URL,
      price: { ...termPrice({ total: num(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly price; the page doesn't say what it renews at. Servers are in Europe (EU and UK) by default; US, Singapore and Australia on request." },
      specs: { websites: null, storageGB: vdisk[i] ?? null, storageType: "SSD", ramGB: vram[i] ?? null, vcpu: cores[i] ?? null, bandwidthGB: vbw[i] != null ? vbw[i] * 1000 : null, emailAccounts: null },
      features: ["ssh", "root-access", "managed", "cpanel"],
      locations: ["EU", "GB"],
    });
  });

  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(Reseller [IVX]+) Rs\. ([\d,]+) \/ year (\d+) cPanel Accounts (\d+) GB SSD Disk Space (\d+) GB Data Transfer/g)) {
    plans.push({
      name: m[1],
      category: "reseller",
      currency: "PKR",
      url: RESELLER_URL,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
      specs: { websites: null, accounts: num(m[3]), storageGB: num(m[4]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: num(m[5]), emailAccounts: "unlimited" },
      features: ["free-ssl", "email", "cpanel"],
      locations: [],
    });
  }
  return plans;
}
