import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// VPS in INR on a 2-year term: "VPS - SM 1 750 60% OFF 299 /mo* 1st Month Free ... Pay 7176 for 24 months (regular
// price 18000). Renews at 600/mo. 1 vCPU core 4 GB RAM 50 GB SSD 4 TB bandwidth ...". The shared hosting page loads its
// prices by script.
const URL = "https://www.hostitsmart.com/servers/vps-hosting-india";
const CARD = /VPS - (SM \d+) [\d,]+ \d+% OFF [\d,]+ \/mo\* .*?Pay ([\d,]+) for (\d+) months \(regular price ([\d,]+)\)\. Renews at ([\d,]+)\/mo\. (\d+) vCPU cores? (\d+) GB RAM (\d+) GB (SSD|NVMe) (\d+) TB [bB]andwidth/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(CARD)].map((m) => {
    const months = num(m[3]);
    return {
      name: `VPS ${m[1]}`,
      category: "vps",
      currency: "INR",
      url: URL,
      price: termPrice({
        total: num(m[2]),
        months,
        renewalTotal: num(m[5]),
        renewalMonths: 1,
        list: Math.round((num(m[4]) / months) * 100) / 100,
        note: `${months}-month price (first month free), renewing at ₹${m[5]}/mo.`,
      }),
      specs: { websites: null, storageGB: num(m[8]), storageType: m[9], ramGB: num(m[7]), vcpu: num(m[6]), bandwidthGB: num(m[10]) * 1000, emailAccounts: null },
      features: ["ssh"],
      locations: ["IN"],
    };
  });
}
