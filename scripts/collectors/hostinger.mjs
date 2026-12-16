import { fetchPage, toText, num } from "../lib/html.mjs";

// Hostinger prints each plan card as text:
// "Premium Run websites ... $ 11.99 $ 2.99 /mo Choose plan Today you pay $143.52
//  for 48 months. Renews at $10.99/mo for 12 months. ... 3 websites ... 20 GB SSD storage"
const PAGES = [
  { url: "https://www.hostinger.com/web-hosting", category: "shared", name: /^(\S+)/ },
  { url: "https://www.hostinger.com/vps-hosting", category: "vps", name: /(KVM \d+)/ },
];

const CARD =
  /\$ ([\d.,]+) \$ ([\d.,]+) \/mo Choose plan Today you pay \$([\d.,]+) for (\d+) months\. Renews at \$([\d.,]+)\/mo/g;

export default async function collect() {
  const plans = [];

  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const cards = [...text.matchAll(CARD)];

    cards.forEach((m, i) => {
      /* The name sits after the "NN% off" badge that opens each card. */
      const before = text.slice(Math.max(0, m.index - 250), m.index);
      const badge = before.lastIndexOf("% off ");
      const head = badge >= 0 ? before.slice(badge + 6) : before;
      const name = (head.match(page.name) || [])[1];
      if (!name) return;

      const end = i + 1 < cards.length ? cards[i + 1].index : m.index + 1200;
      const body = text.slice(m.index, end);

      const websites = body.match(/(\d+|Unlimited) websites/i);
      const storage = body.match(/(\d+) GB (SSD|NVMe)/i);
      const ram = body.match(/(\d+) GB RAM/i);
      const cpu = body.match(/(\d+) vCPU/i);
      const bandwidth = body.match(/(\d+) TB bandwidth/i);

      const features = [];
      if (/Domain - free/i.test(body)) features.push("free-domain");
      if (/Daily/i.test(body)) features.push("daily-backups");
      else if (/weekly backups/i.test(body)) features.push("weekly-backups");
      if (/CDN/.test(body)) features.push("cdn");
      if (/mailbox/i.test(body)) features.push("email");
      if (page.category === "vps") features.push("root-access");
      features.push("free-ssl");

      plans.push({
        name,
        category: page.category,
        url: page.url,
        price: {
          introMonthly: num(m[2]),
          renewalMonthly: num(m[5]),
          termMonths: Number(m[4]),
          upfront: num(m[3]),
          listMonthly: num(m[1]),
        },
        specs: {
          websites: websites ? (/unlimited/i.test(websites[1]) ? "unlimited" : Number(websites[1])) : null,
          storageGB: storage ? Number(storage[1]) : null,
          storageType: storage ? (/nvme/i.test(storage[2]) ? "NVMe" : "SSD") : null,
          ramGB: ram ? Number(ram[1]) : null,
          vcpu: cpu ? Number(cpu[1]) : null,
          bandwidthGB: bandwidth ? Number(bandwidth[1]) * 1000 : page.category === "shared" ? "unmetered" : null,
          emailAccounts: /Unlimited mailboxes/i.test(body) ? "unlimited" : (body.match(/(\d+) mailboxes/i) || [])[1] ? Number(body.match(/(\d+) mailboxes/i)[1]) : null,
        },
        features,
      });
    });
  }

  return plans;
}
