import { fetchPage, num, termPrice, toText } from "./html.mjs";

// names.co.uk and LCN (both Namesco, UK) share one site platform and plan line-up at different prices (GBP, ex VAT). Each page has a
// monthly tab (an introductory first month, then the regular rate) and a yearly tab; the yearly one is used:
// shared "... £ 9 .16 /mo £ 109 .89 /yr Continue [an upsell on the first card] 1 Website 25GB Webspace ... Performance 1 CPU, 1GB RAM";
// VPS "Self-managed VPS XS £ 13 .74 /mo £ 164 .89 /yr Continue 1 vCPU 2GB RAM 75GB Storage 2TB Bandwidth";
// reseller "Reseller Web Hosting £ 60 .49 /mo £ 725 .89 /yr Buy Now Unlimited Monthly Bandwidth Unlimited Web Space".
const NOTE = "Billed yearly, ex VAT.";
const pounds = (whole, pence) => Number(`${whole.replace(/,/g, "")}.${pence}`);

export async function collectNamesco({ base, webPath, vpsPath, resellerPath, sharedNames }) {
  const plans = [];
  const web = toText(await fetchPage(base + webPath));
  // Cards are read in page order and named from sharedNames: the two sites name the same cards differently.
  const rows = [...web.matchAll(/£ ([\d,]+) \.(\d+) \/mo £ ([\d,]+) \.(\d+) \/yr Continue (?:Get more .{0,400}?No, Continue with [\w-]+ )?(\d+) Websites? (\d+)GB Webspace .{0,300}?Performance (\d+) CPUs?, ([\d.]+)GB RAM/g)];
  if (rows.length !== sharedNames.length) throw new Error(`expected ${sharedNames.length} yearly shared cards, found ${rows.length}`);
  for (const [i, m] of rows.entries()) {
    plans.push({
      name: sharedNames[i], category: "shared", currency: "GBP", url: base + webPath,
      price: { ...termPrice({ total: pounds(m[3], m[4]), months: 12 }), note: NOTE },
      specs: { websites: num(m[5]), storageGB: num(m[6]), storageType: "SSD", ramGB: num(m[8]), vcpu: num(m[7]), bandwidthGB: null, emailAccounts: null },
      features: ["free-ssl", "free-domain", "daily-backups"], locations: ["GB"],
    });
  }

  const vps = toText(await fetchPage(base + vpsPath));
  for (const m of vps.matchAll(/Self-managed VPS (\w+) £ ([\d,]+) \.(\d+) \/mo £ ([\d,]+) \.(\d+) \/yr Continue (\d+) vCPU (\d+)GB RAM (\d+)GB Storage (\d+)TB Bandwidth/g)) {
    plans.push({
      name: `Self-managed VPS ${m[1]}`, category: "vps", currency: "GBP", url: base + vpsPath,
      price: { ...termPrice({ total: pounds(m[4], m[5]), months: 12 }), note: NOTE },
      specs: { websites: null, storageGB: num(m[8]), storageType: null, ramGB: num(m[7]), vcpu: num(m[6]), bandwidthGB: num(m[9]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access", "daily-backups"], locations: ["GB"],
    });
  }

  if (resellerPath) {
    const resel = toText(await fetchPage(base + resellerPath));
    const m = resel.match(/£ ([\d,]+) \.(\d+) \/mo £ ([\d,]+) \.(\d+) \/yr Buy Now Unlimited Monthly Bandwidth Unlimited Web Space/);
    if (m) {
      plans.push({
        name: "Reseller Web Hosting", category: "reseller", currency: "GBP", url: base + resellerPath,
        price: { ...termPrice({ total: pounds(m[3], m[4]), months: 12 }), note: `${NOTE} Web space advertised as unlimited.` },
        specs: { websites: null, accounts: "unlimited", storageGB: null, storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
        features: [], locations: ["GB"],
      });
    }
  }
  return plans;
}
