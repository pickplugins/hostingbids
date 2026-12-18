import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL, monthly, Brazilian data centres. VPS: "Profissional R$ 127,20/mês 2 vCPUs Xeon 8 GB de RAM DDR5 40 GB de SSD NVMe Porta de 1
// GB 2 TB de tráfego por mês". Cloud Server: "Profissional R$ 159/mês 2 vCPUs Xeon 8 GB de RAM DDR5 40 GB SSD NVMe Porta de 1 GB 1
// IPv4 público fixo Linux 2 TB de tráfego por mês" (several sizes share a name, so the RAM is added to it).
const PAGES = [
  { url: "https://brasilcloud.com.br/solucoes-e-produtos/vps-servidor-virtual-privado/", category: "vps", prefix: "VPS" },
  { url: "https://brasilcloud.com.br/solucoes-e-produtos/cloud-server/", category: "cloud", prefix: "Cloud Server" },
];

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(/([A-ZÊ][a-zê]+) R\$ ([\d.,]+)\/mês (\d+) vCPUs Xeon (\d+) GB de RAM DDR5 (\d+) GB (?:de )?SSD( NVMe)? Porta de 1 GB(.{0,60})/g)) {
      const tb = num(m[7].match(/(\d+) TB de tráfego/)?.[1]);
      plans.push({
        name: `${page.prefix} ${m[1]} ${m[4]} GB`,
        category: page.category,
        currency: "BRL",
        url: page.url,
        price: { ...termPrice({ total: brl(m[2]), months: 1 }), note: "Monthly price, no contract; Windows licence extra." },
        specs: { websites: null, storageGB: num(m[5]), storageType: m[6] ? "NVMe" : "SSD", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: tb ? tb * 1000 : null, emailAccounts: null },
        features: ["ssh", "root-access", "ddos-protection"],
        locations: ["BR"],
      });
    }
  }
  return plans;
}
