import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// CAD ("pay for it in Canadian dollars"), monthly. hosting.ca, hosted in Vancouver. Cards read "Advance cPanel $15 / month Disk Space:
// 4 GB Traffic: 50GB Mailboxes: 25 Mailbox Space: 4 GB Domains Allowed: 5". The Linux page lists the same three plans twice, with
// Plesk ("Basic Linux") and with cPanel ("Basic cPanel"), at the same prices: we keep the cPanel ones, plus the Windows plans.
const BASE = "https://hosting.ca/hosting/";
const RE = /\b(Basic|Advance|Pro) (cPanel|Windows) \$([\d.]+) \/ month Disk Space: (\d+) GB Traffic: (\d+) ?GB Mailboxes: (\d+) Mailbox Space: [\d.]+ GB Domains Allowed: (\d+)/g;

export default async function collect() {
  const plans = [];
  for (const path of ["linux-web-hosting/", "windows-web-hosting/"]) {
    const text = toText(await fetchPage(BASE + path));
    for (const m of text.matchAll(RE)) {
      const windows = m[2] === "Windows";
      plans.push({
        name: `${m[1]} ${m[2]}`, category: "shared", currency: "CAD", url: BASE + path,
        price: { ...termPrice({ total: Number(m[3]), months: 1 }), note: windows ? "Monthly price." : "Monthly price; the same plan is offered with Plesk at the same price." },
        specs: { websites: num(m[7]), storageGB: num(m[4]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[5]), emailAccounts: num(m[6]) },
        features: ["email", windows ? "windows" : "cpanel"], locations: ["CA"],
      });
    }
  }
  return plans;
}
