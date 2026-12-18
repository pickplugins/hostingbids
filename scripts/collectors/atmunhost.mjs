import { brl, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL. Hosting and reseller pages end with a table of every cycle ("Ciclos e descontos Mensal Trimestral Semestral - 7% Anual - 15%
// ... Hospedagem NVMe #1 R$ 27,90 R$ 83,70 R$ 155,68 R$ 25,95 / mês R$ 284,58 R$ 23,72 / mês"); the yearly total is used. Specs
// come from the cards: "Hospedagem NVMe #1 Para sites pequenos/simples R$ 27,90 /mês TESTE POR 7 DIAS GRÁTIS 50GB espaço SSD NVMe
// ... Painel DirectAdmin 1GB RAM por conta"; reseller cards say "Sem limite de contas". VPS are in the US: "VPS EUA #1 4 vCPU AMD
// EPYC™ 100GB SSD NVMe¹ 6GB memória RAM 30TB tráfego mensal ... R$ 82,90 /mês".
const PAGES = [
  { url: "https://atmunhost.com.br/hospedagem-ssd", category: "shared", prefix: "Hospedagem NVMe" },
  { url: "https://atmunhost.com.br/revenda-hospedagem-ssd", category: "reseller", prefix: "Revenda NVMe" },
];
const VPS_URL = "https://atmunhost.com.br/servidores-vps";

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const table = text.slice(text.indexOf("Ciclos e descontos"));
    for (const m of table.matchAll(new RegExp(`(${page.prefix} #\\d) R\\$ ([\\d,]+) R\\$ [\\d.,]+ R\\$ [\\d.,]+ R\\$ [\\d,]+ \\/ m.s R\\$ ([\\d.,]+)`, "g"))) {
      const card = text.match(new RegExp(`${m[1].replace("#", "#")} .{0,60}?R\\$ [\\d,]+ \\/mês .{0,60}?(\\d+)GB espaço SSD NVMe(.{0,300})`));
      plans.push({
        name: m[1],
        category: page.category,
        currency: "BRL",
        url: page.url,
        price: { ...termPrice({ total: brl(m[3]), months: 12, list: brl(m[2]) }), note: `Yearly price (R$ ${m[2]}/mo paying monthly); renews at the same rate.` },
        specs: {
          websites: "unlimited",
          ...(page.category === "reseller" ? { accounts: "unlimited" } : {}),
          storageGB: num(card?.[1]),
          storageType: "NVMe",
          ramGB: num(card?.[2].match(/(\d+)GB (?:memória )?RAM/)?.[1]),
          vcpu: null,
          bandwidthGB: "unmetered",
          emailAccounts: "unlimited",
        },
        features: ["free-ssl", "email", "directadmin", "litespeed"],
        locations: ["BR"],
      });
    }
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(VPS EUA #\d) (\d+) vCPU AMD EPYC™ (\d+)GB SSD NVMe¹ (\d+)GB memória RAM (\d+)TB tráfego mensal .{0,120}?R\$ ([\d,]+) \/mês/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "BRL",
      url: VPS_URL,
      price: { ...termPrice({ total: brl(m[6]), months: 1 }), note: "Monthly price; server in the US." },
      specs: { websites: null, storageGB: num(m[3]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[2]), bandwidthGB: num(m[5]) * 1000, emailAccounts: null },
      features: ["ssh", "root-access", "ddos-protection"],
      locations: ["US"],
    });
  }
  return plans;
}
