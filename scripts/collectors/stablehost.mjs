import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. StableHost (Phoenix). Shared: the cards give the first-year promo rate ("STARTER 50% off $12.71 $ 6.35 per month") and a
// comparison table gives "12 Month Renewal Pricing" and the specs. Reseller cards: "BASIC $ 11.65 per month ... 20GB Disk Space Host up
// to 10 clients". VPS table: "VZ 1GB 1024MB 1 Core 40GB 2TB 1000Mbit $ 12.18 / month". Dedicated: "PROFESSIONAL $ 145 per month Intel
// Pentium G3450 3.4GHz 2C 4 GB RAM Hard drives 2 x 300 GB SAS Traffic 2 TB". Data centres in Phoenix, Chicago and Amsterdam.
const BASE = "https://www.stablehost.com/";
const LOC = ["US", "NL"];
const title = (s) => s[0] + s.slice(1).toLowerCase();

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const web = await page("web-hosting.php");
  const row = (label, re = "([^ ]+)") => web.match(new RegExp(`${label} ${Array(4).fill(re).join(" ")}`))?.slice(1) ?? [];
  const renew = (web.match(/12 Month Renewal Pricing ((?:\$ [\d.]+ \/ month ?){4})/)?.[1].match(/[\d.]+/g) ?? []).map(Number);
  const disk = row("Disk Space");
  const bw = row("Bandwidth");
  const sites = row("Websites");
  const names = ["MINI", "STARTER", "PRO", "PLATINUM"];
  names.forEach((n, i) => {
    const m = web.match(new RegExp(`${n} (?:\\d+% off \\$([\\d.]+) )?\\$ ([\\d.]+) per month`));
    if (!m || renew.length !== 4) return;
    const promo = Boolean(m[1]);
    const unl = (v) => (v === "Unlimited" ? null : num(v.replace(/GB$/, "")));
    plans.push({
      name: title(n), category: "shared", currency: "USD", url: BASE + "web-hosting.php",
      price: {
        ...termPrice({ total: Number(m[2]) * 12, months: 12, renewalTotal: renew[i] * 12, list: promo ? Number(m[1]) : null }),
        note: (promo ? "First-year discounted rate, billed yearly; renews at the 12-month rate." : "Billed yearly.") +
          (disk[i] === "Unlimited" ? " Disk space advertised as unlimited." : ""),
      },
      specs: {
        websites: sites[i] === "Unlimited" ? "unlimited" : num(sites[i]), storageGB: unl(disk[i]), storageType: "SSD", ramGB: null, vcpu: null,
        bandwidthGB: bw[i] === "Unlimited" ? "unmetered" : num(bw[i].replace(/GB$/, "")), emailAccounts: "unlimited",
      },
      features: ["free-ssl", "email", "cpanel", "daily-backups", "litespeed"], locations: LOC,
    });
  });

  const resel = await page("reseller-hosting.php");
  for (const m of resel.matchAll(/(BASIC|PRO|PLUS) \$ ([\d.]+) per month .{0,90}?(\d+)GB Disk Space Host up to (\d+) clients/g)) {
    plans.push({
      name: `Reseller ${title(m[1])}`, category: "reseller", currency: "USD", url: BASE + "reseller-hosting.php",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: "Monthly price." },
      specs: { websites: null, accounts: num(m[4]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "email", "cpanel", "daily-backups", "litespeed"], locations: LOC,
    });
  }

  const vps = await page("vps-hosting.php");
  for (const m of vps.matchAll(/(VZ \d+GB) (\d+)MB (\d+) Core (\d+)GB (\d+)TB \d+Mbit \$ ([\d.]+) \/ month/g)) {
    plans.push({
      name: m[1], category: "vps", currency: "USD", url: BASE + "vps-hosting.php",
      price: { ...termPrice({ total: Number(m[6]), months: 1 }), note: "Monthly price; unmanaged, no control panel." },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[2]) / 1024, vcpu: num(m[3]), bandwidthGB: num(m[5]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access"], locations: LOC,
    });
  }

  const dedi = await page("dedicated-servers.php");
  for (const m of dedi.matchAll(/(PROFESSIONAL|PREMIUM|ULTIMATE) \$ ([\d.]+) per month (Intel [\w -]+?) [\d.]+GHz (\d+)C (\d+) GB RAM Hard drives (\d+ x \d+ GB) SAS Traffic (\d+) TB/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[3], cores: m[4], ram: m[5], disks: m[6].replace(" x ", "x") + " SAS", bandwidthGB: num(m[7]) * 1000 });
    plans.push({
      name: `${title(m[1])} (${m[3]})`, category: "dedicated", currency: "USD", url: BASE + "dedicated-servers.php",
      price: { ...termPrice({ total: Number(m[2]), months: 1 }), note: "Monthly price." },
      specs: { ...specs, storageType: "HDD" }, features: [...features, "ssh"], locations: [],
    });
  }
  return plans;
}
