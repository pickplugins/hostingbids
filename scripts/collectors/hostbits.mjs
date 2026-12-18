import { fetchPage, toText, brl, num, termPrice, dedicatedSpecs } from "../lib/html.mjs";

// BRL. Hosting and reseller pages list each plan once per billing cycle, in the order of the cycle header ("3 ANOS - 50% de
// desconto 2 ANOS -30% de desconto 1 ANO - 15% de desconto 6 MESES ..."): "Plano I Pagamento total antecipado de R$ 478,80 por R$
// 406,98 economize R$ 71,82 equivalente a R$ 33,91 /mês Armazenamento NVMe: 10GB ... Sites hospedados: Até 1 site ... Contas de
// E-mails: Até 10 contas"; the 1-year price is used. Reseller cards add "Contas Cpanel: Até 10 CPU: 3 vCPU ... Memória: 2 GB".
// Cloud: "Cloud I R$179,90 /mês CONTRATE AGORA 4 vCpu 8 GB DDR4 120 GB NVME Porta 1Gbps Tráfego Ilimitado ... Servidor em São
// Paulo". Dedicated (São Paulo; Miami is out of stock, João Pessoa on request): "2x Intel Xeon E5-2673v3 24C/48T - 2.40GHz/2.80GHz
// 64GB DDR4 2x 480GB SSD Enterprise 1Gbps Ilimitado 5 IPv4 R$998,00/mês".
const PAGES = [
  { url: "https://hostbits.com.br/hospedagem-de-sites/", category: "shared" },
  { url: "https://hostbits.com.br/revenda-de-hospedagem/", category: "reseller" },
];
const CLOUD_URL = "https://hostbits.com.br/cloud-servers/";
const DEDICATED_URL = "https://hostbits.com.br/servidore-dedicado/";
const CYCLE = { "3 ANOS": 36, "2 ANOS": 24, "1 ANO": 12, "6 MESES": 6, "1 MÊS": 1 };

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const header = text.match(/garanta seu desconto: (.*?) (?:Plano|Revenda) I /)?.[1] ?? "";
    const cycles = [...header.matchAll(/(\d (?:ANOS?|MESES|MÊS))/g)].map((c) => CYCLE[c[1]]);
    const count = {};
    for (const m of text.matchAll(/((?:Plano|Revenda) [IVX]+) Pagamento total antecipado de R\$ ([\d.,]+) por R\$ ([\d.,]+) economize R\$ [\d.,]+ equivalente a R\$ [\d,]+ \/mês (.{0,700})/g)) {
      const months = cycles[(count[m[1]] = (count[m[1]] ?? -1) + 1)];
      if (months !== 12) continue;
      const b = m[4];
      plans.push({
        name: m[1],
        category: page.category,
        currency: "BRL",
        url: page.url,
        price: { ...termPrice({ total: brl(m[3]), months: 12, list: brl(m[2]) / 12 }), note: "Yearly price (the 1-year discount); renews at the same rate." },
        specs: {
          websites: page.category === "reseller" ? null : num(b.match(/Sites hospedados: Até (\d+)/)?.[1]),
          ...(page.category === "reseller" ? { accounts: num(b.match(/Contas Cpanel: Até (\d+)/)?.[1]) } : {}),
          storageGB: num(b.match(/Armazenamento NVMe: (\d+)GB/)?.[1]),
          storageType: "NVMe",
          ramGB: num(b.match(/Memória: (\d+) GB/)?.[1]),
          vcpu: num(b.match(/CPU: (\d+) vCPU/)?.[1]),
          bandwidthGB: null,
          emailAccounts: num(b.match(/Contas de E-mails: Até (\d+)/)?.[1]),
        },
        features: ["free-ssl", "email", "cpanel", "litespeed"],
        locations: ["BR"],
      });
    }
  }

  const cloud = toText(await fetchPage(CLOUD_URL));
  for (const m of cloud.matchAll(/(Cloud [IVX]+) R\$([\d.,]+) \/mês CONTRATE AGORA (\d+) vCpu (\d+) GB DDR\d (\d+) GB (\w+)/g)) {
    plans.push({
      name: m[1],
      category: "cloud",
      currency: "BRL",
      url: CLOUD_URL,
      price: { ...termPrice({ total: brl(m[2]), months: 1 }), note: "Monthly price; 1 Gbps port, unmetered traffic, São Paulo." },
      specs: { websites: null, storageGB: num(m[5]), storageType: m[6] === "NVME" ? "NVMe" : m[6], ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access", "ddos-protection"],
      locations: ["BR"],
    });
  }

  const dedicated = toText(await fetchPage(DEDICATED_URL));
  for (const m of dedicated.matchAll(/(2x Intel Xeon [\w-]+) (\d+)[Cc]\/(\d+)[Tt] - [\d./GHz]+ (\d+)GB DDR4 (.+?) 1Gbps Ilimitado 5 IPv4 R\$([\d.,]+)\/mês/g)) {
    const { specs, features } = dedicatedSpecs({ model: m[1], cores: Number(m[2]), threads: Number(m[3]), ram: m[4], disks: m[5].replace(/ Enterprise/g, ""), bandwidthGB: "unmetered" });
    const groups = [...m[5].matchAll(/(\d+)x (\d+)(GB|TB) (\w+)/g)];
    specs.storageGB = groups.reduce((t, g) => t + Number(g[1]) * Number(g[2]) * (g[3] === "TB" ? 1000 : 1), 0) || specs.storageGB;
    plans.push({
      name: `${m[1]} ${m[4]}GB`,
      category: "dedicated",
      currency: "BRL",
      url: DEDICATED_URL,
      price: { ...termPrice({ total: brl(m[6]), months: 1 }), renewalMonthly: null, note: `Promotional monthly price, São Paulo; disks: ${m[5]}; 5 IPv4.` },
      specs,
      features,
      locations: ["BR"],
    });
  }
  return plans;
}
