import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. MDDHosting (Indiana). Shared: a "Promotional Pricing Details" table per plan (Basic, Turbo, Plaid, Plaid Plus, in page order)
// with a row per term; we take the annual row, "Annually 7% Cycle Discount $7.00 $83.94 $167.88 53% Off Renews Dec 18, 2027 at
// $167.88/yr" (per month, due today, regular), and specs from "Basic Fast 2 Cores 2 GB 5 GB SSD". Elastic reseller: base monthly prices
// with included accounts, disk and bandwidth (usage above them is billed). VPS: "$99.95 -->$14.99 /mo" monthly rates and a spec summary.
const BASE = "https://www.mddhosting.com/";
const SHARED = ["Basic", "Turbo", "Plaid", "Plaid Plus"];

export default async function collect() {
  const plans = [];
  const page = async (path) => toText(await fetchPage(BASE + path));

  const shared = await page("shared");
  const annual = [...shared.matchAll(/Annually (?:\d+% Cycle Discount )?\$[\d.,]+ \$([\d.,]+) \$[\d.,]+ \d+% Off Renews [\w ,]+? at \$([\d.,]+)\/yr/g)];
  if (annual.length === SHARED.length) {
    SHARED.forEach((name, i) => {
      const spec = shared.match(new RegExp(`${name} Fast(?:est)? (\\d+) Cores (\\d+) GB (\\d+) GB (SSD|NVMe)`));
      if (!spec) return;
      plans.push({
        name, category: "shared", currency: "USD", url: BASE + "shared",
        price: { ...termPrice({ total: num(annual[i][1]), months: 12, renewalTotal: num(annual[i][2]) }), note: "First year with the site's promo code applied, billed yearly; renews at the regular yearly rate." },
        specs: {
          websites: name === "Basic" ? 1 : "unlimited", storageGB: num(spec[3]), storageType: spec[4], ramGB: num(spec[2]), vcpu: num(spec[1]),
          bandwidthGB: "unmetered", emailAccounts: name === "Basic" ? 5 : "unlimited",
        },
        features: ["free-ssl", "email", "cpanel", "daily-backups", "free-migration", "litespeed"], locations: [],
      });
    });
  }

  const resel = await page("reseller");
  for (const line of ["Turbo", "Plaid"]) {
    const block = resel.match(new RegExp(`(${line} Elastic \\d+) from \\$[\\d.]+\\/mo (${line} Elastic \\d+) from \\$[\\d.]+\\/mo (${line} Elastic \\d+) from \\$[\\d.]+\\/mo cPanel Accounts (\\d+) Included .*? (\\d+) Included .*? (\\d+) Included .*?(SSD|NVMe) Disk Space (\\d+) GB Included .*? (\\d+) GB Included .*? (\\d+) GB Included .*?Bandwidth (\\d+) TB Included .*? (\\d+) TB Included .*? (\\d+) TB Included .*?CPU (\\d+) Cores (\\d+) Cores (\\d+) Cores .*?Memory (\\d+) GB (\\d+) GB (\\d+) GB .*?Base Monthly Price \\$ ([\\d.]+) \\/mo \\$ ([\\d.]+) \\/mo \\$ ([\\d.]+) \\/mo`));
    if (!block) continue;
    for (let i = 0; i < 3; i++) {
      plans.push({
        name: block[1 + i], category: "reseller", currency: "USD", url: BASE + "reseller",
        price: { ...termPrice({ total: Number(block[20 + i]), months: 1 }), note: "Base monthly price; accounts, disk and bandwidth used beyond the included amounts are billed on top." },
        specs: {
          websites: null, accounts: num(block[4 + i]), storageGB: num(block[8 + i]), storageType: block[7], ramGB: num(block[17 + i]), vcpu: num(block[14 + i]),
          bandwidthGB: num(block[11 + i]) * 1000, emailAccounts: "unlimited",
        },
        features: ["free-ssl", "email", "cpanel", "free-migration", "litespeed"], locations: [],
      });
    }
  }

  const vps = await page("vps");
  const s = vps.match(/(\d+) GB (\d+) GB (\d+) GB (\d+) TB (\d+) TB (\d+) TB [\d,]+ MBPS (\d+)GB (\d+)GB (\d+)GB \d+GB (\d+) (\d+) (\d+) /);
  const p = vps.match(/Triennial Payment \$[\d.]+ -->\$([\d.]+) \/mo \$[\d.]+ -->\$([\d.]+) \/mo \$[\d.]+ -->\$([\d.]+) \/mo/);
  if (s && p) {
    ["CS 2G", "CS 4G", "CS 6G"].forEach((name, i) => {
      plans.push({
        name, category: "vps", currency: "USD", url: BASE + "vps",
        price: { ...termPrice({ total: Number(p[1 + i]), months: 1 }), note: "Monthly price; unmanaged, cPanel and management are paid add-ons." },
        specs: { websites: null, storageGB: num(s[1 + i]), storageType: "SSD", ramGB: num(s[7 + i]), vcpu: num(s[10 + i]), bandwidthGB: num(s[4 + i]) * 1000, emailAccounts: null },
        features: ["ssh", "root-access", "daily-backups"], locations: [],
      });
    });
  }
  return plans;
}
