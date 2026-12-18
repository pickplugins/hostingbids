import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// CAD, taxes extra. 4GoodHosting (Canadian data centres). Each page has a comparison table: plan names, then one row per billing term
// with, for each plan, the regular monthly rate, the sale rate and the prepaid total ("36-month introductory term /mo $3.95 $2.95
// $106.20 prepaid $7.95 $6.95 $250.20 prepaid ..."), then feature rows ("Storage ... 5 GB 10 GB Unlimited Monthly transfer ... 50 GB
// Unlimited Unlimited Websites 1 2 5 Email accounts ... 3 200 Unlimited"). The page says sale prices apply to the first term and renewal
// is at the regular rate shown crossed out. The 36-month row is used.
const BASE = "https://4goodhosting.com/";
const many = (v) => (v === "Unlimited" ? "unlimited" : num(v));

// The 36-month row: [{ regular, sale, total }] in column order.
function term36(text) {
  const row = text.match(/36-month (?:introductory )?term \/mo (.*?) 24-month term/)?.[1] ?? "";
  return [...row.matchAll(/\$([\d,.]+) \$([\d,.]+) \$([\d,.]+) prepaid/g)].map((m) => ({ regular: num(m[1]), sale: num(m[2]), total: num(m[3]) }));
}
// The values of a feature row: the n tokens after its label (and any explanation), e.g. "5 GB", "Unlimited", "3".
function row(text, label, n) {
  const re = new RegExp(`${label} (?:[^\\d]*?[.)] )?((?:(?:[\\d,.]+ (?:GB|TB)|Unlimited|[\\d,]+|Linux|Windows) ?){${n}})`);
  return (text.match(re)?.[1].match(/[\d,.]+ (?:GB|TB)|Unlimited|[\d,]+|Linux|Windows/g) ?? []);
}
const price = (t) => ({
  ...termPrice({ total: t.total, months: 36, renewalTotal: t.regular * 36, list: t.regular }),
  note: `Sale price for a 36-month prepaid first term (C$${t.total} up front); renews at the regular C$${t.regular}/month. Taxes extra.`,
});

export default async function collect() {
  const plans = [];
  const web = toText(await fetchPage(BASE + "web-hosting"));
  const names = web.match(/Choose your billing term ((?:\w+ Cloud ?){3})/)?.[1].trim().split(/ (?=\w+ Cloud)/) ?? [];
  const prices = term36(web);
  const storage = row(web, "Storage Space shared by website files and email\\.", 3);
  const transfer = row(web, "Monthly transfer Data transferred by your website and email each month\\.", 3);
  const sites = row(web, "Websites", 3);
  const email = row(web, "Email accounts Mailboxes for addresses at your own domain, accessible through webmail and compatible email applications\\.", 3);
  names.forEach((name, i) => {
    if (!prices[i] || !storage[i]) return;
    plans.push({
      name, category: "shared", currency: "CAD", url: BASE + "web-hosting",
      price: { ...price(prices[i]), ...(storage[i] === "Unlimited" ? { note: `${price(prices[i]).note} Storage advertised as unlimited.` } : {}) },
      specs: {
        websites: many(sites[i]), storageGB: storage[i] === "Unlimited" ? null : num(storage[i].split(" ")[0]), storageType: "SSD", ramGB: null, vcpu: null,
        bandwidthGB: transfer[i] === "Unlimited" ? "unmetered" : num(transfer[i].split(" ")[0]), emailAccounts: many(email[i]),
      },
      features: ["email", "cpanel", ...(i > 0 ? ["free-domain"] : [])], locations: ["CA"],
    });
  });

  const vps = toText(await fetchPage(BASE + "vps-hosting"));
  const vpsPrices = term36(vps);
  const os = row(vps, "Operating system", 4);
  const disk = row(vps, "Storage", 4);
  const ram = row(vps, "RAM", 4);
  const cores = row(vps, "vCPU cores", 4);
  const vpsNames = vps.match(/Choose your billing term ((?:\w+ ){4})36-month/)?.[1].trim().split(" ") ?? [];
  vpsNames.forEach((name, i) => {
    if (!vpsPrices[i] || !os[i] || !disk[i]) return;
    plans.push({
      name: `${os[i]} VPS ${name}`, category: "vps", currency: "CAD", url: BASE + "vps-hosting",
      price: price(vpsPrices[i]),
      specs: { websites: null, storageGB: num(disk[i].split(" ")[0]), storageType: "SSD", ramGB: num(ram[i].split(" ")[0]), vcpu: num(cores[i]), bandwidthGB: 10000, emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["CA"],
    });
  });
  return plans;
}
