import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// CAD. WHC (Web Hosting Canada), servers in Canada. Each plan card shows the sale rate per month, the regular rate crossed out and an
// order link that names the billing term ("C$3.89 /mo <del>C$9.99</del> ... whc-cart-proxy.php?...billingcycle=triennially"): shared
// plans are priced on a 3-year term, reseller, VPS and dedicated on a 1-year term. The page has commented-out older cards, so HTML
// comments are removed first. Cards whose link has no billing term (the VPS "2G" entry, which links to a plan list, and the
// cross-sell boxes) are skipped. We take the crossed-out rate as the renewal rate; the page doesn't spell renewal out.
const BASE = "https://whc.ca/";
const CYCLE = { monthly: 1, quarterly: 3, semiannually: 6, annually: 12, biennially: 24, triennially: 36 };
const TERM = { 1: "monthly", 12: "1-year", 24: "2-year", 36: "3-year" };
const many = (v) => (/unlimited/i.test(v) ? "unlimited" : num(v));

// [{ name, sale, regular, months, text }] for each card on a page.
async function cards(path) {
  const html = (await fetchPage(BASE + path)).replace(/<!--[\s\S]*?-->/g, " ");
  const found = [...html.matchAll(/<strong>C\$([\d.,]+)<\/strong>[\s\S]{0,250}?<del>C\$([\d.,]+)<\/del>[\s\S]{0,600}?href="([^"]*)"/g)];
  return found
    .map((m, i) => {
      const headings = [...html.slice(Math.max(0, m.index - 1500), m.index).matchAll(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/g)];
      const end = found[i + 1]?.index ?? m.index + 6000;
      return {
        name: toText(headings.at(-1)?.[1] ?? ""),
        sale: num(m[1]), regular: num(m[2]),
        months: CYCLE[m[3].match(/billingcycle=(\w+)/)?.[1]] ?? null,
        text: toText(html.slice(m.index, end)),
        url: BASE + path,
      };
    })
    .filter((c) => c.months && c.name);
}

const price = (c) => ({
  ...termPrice({ total: c.sale * c.months, months: c.months, renewalTotal: c.regular * c.months, list: c.regular }),
  note: `Sale rate on a ${TERM[c.months] ?? `${c.months}-month`} prepaid term; regular rate C$${c.regular}/month, taken as the renewal rate.`,
});

export default async function collect() {
  const plans = [];

  for (const c of await cards("canadian-web-hosting")) {
    const sites = c.text.match(/(Single Website|Unlimited 1 Websites|(\d+) Websites)/)?.[1] ?? "";
    const disk = c.text.match(/(\d+) GB Disk Space/)?.[1];
    const email = c.text.match(/(Unlimited|\d+) Email Accounts?/)?.[1];
    const ram = c.text.match(/(\d+) GB RAM/)?.[1];
    plans.push({
      name: c.name, category: "shared", currency: "CAD", url: c.url, price: price(c),
      specs: {
        websites: sites === "Single Website" ? 1 : many(sites), storageGB: disk ? num(disk) : null, storageType: "SSD",
        ramGB: ram ? num(ram) : null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: email ? many(email) : null,
      },
      features: ["free-ssl", "email", "cpanel", "cdn", "free-migration", ...(/Free Domain/.test(c.text) ? ["free-domain"] : []), ...(/SSH Access/.test(c.text) ? ["ssh"] : [])],
      locations: ["CA"],
    });
  }

  for (const c of await cards("reseller-web-hosting")) {
    const m = c.text.match(/(\d+) GB Disk space Up to (\d+) cPanel accounts/);
    if (!m) continue;
    plans.push({
      name: `Reseller ${c.name}`, category: "reseller", currency: "CAD", url: c.url, price: price(c),
      specs: { websites: null, accounts: num(m[2]), storageGB: num(m[1]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: null },
      features: ["free-ssl", "email", "cpanel", ...(/Free Domain/.test(c.text) ? ["free-domain"] : [])], locations: ["CA"],
    });
  }

  for (const c of await cards("canadian-virtual-private-servers")) {
    const m = c.text.match(/(\d+) CPU Cores (\d+) GB Memory (\d+) GB SSD Disk Space/);
    if (!m) continue;
    plans.push({
      name: `VPS ${c.name}`, category: "vps", currency: "CAD", url: c.url, price: price(c),
      specs: { websites: null, storageGB: num(m[3]), storageType: "SSD", ramGB: num(m[2]), vcpu: num(m[1]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access", ...(/cPanel\/WHM included/.test(c.text) ? ["cpanel"] : [])], locations: ["CA"],
    });
  }

  for (const c of await cards("dedicated-servers")) {
    const m = c.text.match(/(\d+) Core \/ (\d+) Thread \*? ?(\d+) GB (DDR\d) RAM .*?((?:\d+x )?[\d.]+ (?:GB|TB) (?:SATA|SSD|NVMe)[^,]*?Storage)/);
    if (!m) continue;
    const { specs, features } = dedicatedSpecs({ model: `${m[1]}-core CPU (model not stated)`, cores: m[1], threads: m[2], ram: m[3], disks: m[5], bandwidthGB: "unmetered" });
    plans.push({
      name: `Dedicated ${c.name}`, category: "dedicated", currency: "CAD", url: c.url, price: price(c),
      specs, features, locations: ["CA"],
    });
  }
  return plans;
}
