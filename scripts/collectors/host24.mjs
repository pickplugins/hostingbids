import { fetchPage, firstNum, num, termPrice, toText } from "../lib/html.mjs";

// PKR. Karachi host. Shared is yearly: "Starter Web Hosting Rs. 2000 yearly 1 Domain Free SSL Certificate 250MB Disk Space 2000MB
// Bandwidth 3 Email Account". Cloud Linux VPS (Europe data centre) is a column table, monthly: "X11 New X21 New ... Rs2 ,200 monthly
// Rs3 ,700 monthly ... Processor: 2vCPU ... RAM: 4GB ... SSD: 40GB ... Bandwidth: 20TB Bandwidth: Unlimited Traffic* ...".
const BASE = "https://www.host24.com.pk/";
const size = (v) => (/UNLIMITED/i.test(v) ? null : firstNum(v) / (/MB/i.test(v) ? 1000 : 1));

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}linux-web-hosting/`));
  for (const m of shared.matchAll(/(Student|Starter|Professional|Business|Unlimited) (?:Web )?Hosting Rs\.? ?([\d,]+) yearly 1 (?:Free )?Domain\*? Free SSL Certificate (\d+MB|UNLIMITED) Disk Space(?: \(FUP\))? (\d+MB|UNLIMITED) Bandwidth (\d+|UNLIMITED) Email/gi)) {
    plans.push({
      name: m[1], category: "shared", currency: "PKR", url: `${BASE}linux-web-hosting/`,
      price: { ...termPrice({ total: num(m[2]), months: 12 }), note: `Yearly price.${/UNLIMITED/i.test(m[3]) ? " Disk space advertised as unlimited (fair use)." : ""}` },
      specs: { websites: 1, storageGB: size(m[3]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: /UNLIMITED/i.test(m[4]) ? "unmetered" : size(m[4]), emailAccounts: /UNLIMITED/i.test(m[5]) ? "unlimited" : num(m[5]) },
      features: ["free-ssl", "email", "cpanel", "litespeed"], locations: [],
    });
  }
  const vps = toText(await fetchPage(`${BASE}cloud-linux-vps-hosting/`));
  const names = [...vps.matchAll(/\b(X\d1) New/g)].map((m) => m[1]);
  const col = (re) => [...vps.matchAll(re)].map((m) => m[1]);
  const prices = col(/Rs ?([\d ,]+) monthly/g).map((p) => num(p.replace(/\s/g, "")));
  const cpu = col(/Processor: (\d+)vCPU/g), ram = col(/RAM: (\d+)GB/g), ssd = col(/SSD: ?(\d+)GB/g), bw = col(/Bandwidth: (\d+TB|Unlimited)/g);
  names.forEach((name, i) => {
    if (!prices[i]) return;
    plans.push({
      name: `Cloud VPS ${name}`, category: "vps", currency: "PKR", url: `${BASE}cloud-linux-vps-hosting/`,
      price: { ...termPrice({ total: prices[i], months: 1 }), note: "Monthly price; Europe data centre." },
      specs: { websites: null, storageGB: num(ssd[i]), storageType: "SSD", ramGB: num(ram[i]), vcpu: num(cpu[i]), bandwidthGB: /TB/.test(bw[i] ?? "") ? firstNum(bw[i]) * 1000 : "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  });
  return plans;
}
