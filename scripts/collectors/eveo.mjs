import { fetchPage, toText, brl, termPrice, dedicatedSpecs } from "../lib/html.mjs";

// BRL. Ready-made dedicated servers in Brazilian Tier III data centres: "Processador 2x Intel Xeon Gold 6138 3.7GHz Turbo total:
// 40C/80T Memória 128GB de RAM DDR4 Drive 2TB NVMe em RAID Tráfego Ilimitado De R$ 1.570,00 Por R$ 999,00/mês". The page
// doesn't say how long the discounted price lasts.
const URL_ = "https://www.eveo.com.br/produtos/servidor-dedicado";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/Processador (\d+x [\w ]+?) [\d.]+GHz Turbo total: (\d+)C\/(\d+)T Memória (\d+)GB de RAM DDR\d Drive (\d+TB \w+) em RAID Tráfego Ilimitado De R\$ ([\d.,]+) Por R\$ ([\d.,]+)\/mês/g)].map((m) => {
    const { specs, features } = dedicatedSpecs({ model: m[1], cores: Number(m[2]), threads: Number(m[3]), ram: m[4], disks: m[5], bandwidthGB: "unmetered" });
    return {
      name: m[1],
      category: "dedicated",
      currency: "BRL",
      url: URL_,
      price: { ...termPrice({ total: brl(m[7]), months: 1, list: brl(m[6]) }), renewalMonthly: null, note: `Discounted monthly price (regular R$ ${m[6]}); the page doesn't say how long the discount lasts. Disks in RAID.` },
      specs,
      features,
      locations: ["BR"],
    };
  });
}
