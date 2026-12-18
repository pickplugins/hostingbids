import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL. Hosting and reseller cards show the monthly price, and the page gives fixed discounts per billing cycle ("Mensal Trimestral
// −10% Semestral −20% Anual −30% Bienal −40% Trienal −50%"); the yearly price (30% off, renewing at the same rate) is used:
// "Básico Para o site ... R$ 27,99 /mês pagamento mensal Assinar o Básico 50 GB de espaço SSD 1 core de processamento 1 GB de
// memória 1 TB de tráfego por mês Sites e e-mails ilimitados", "Essencial ... R$ 13,99 /mês ... Assinar o Essencial 1 site e 5
// e-mails com o seu domínio 1 banco de dados 5 GB de espaço 1 vCPU e 256 MB de memória" (DirectAdmin), "Pro ... R$ 79,99 /mês ...
// Assinar o Pro 10 contas cPanel 100 GB de espaço SSD 1 vCPU de processamento 2 GB de memória". VPS table with monthly and yearly
// prices: "VPS 2 GB 1 2 GB 50 GB R$ 50,00 R$ 480,00". Dedicated servers are quoted. Servers are in Brazil.
const PAGES = [
  { url: "https://k2host.com.br/hospedagem-de-sites/", category: "shared", panel: "cPanel" },
  { url: "https://k2host.com.br/hospedagem-de-sites-barata/", category: "shared", panel: "DirectAdmin" },
  { url: "https://k2host.com.br/revenda-de-hospedagem/", category: "reseller", panel: "cPanel" },
];
const VPS_URL = "https://k2host.com.br/servidor-vps/";
const YEARLY_OFF = 0.3;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const off = Number(text.match(/Anual −(\d+)%/)?.[1] ?? YEARLY_OFF * 100) / 100;
    for (const m of text.matchAll(/([A-ZÁ][a-zçíá]+) Para [^R]{10,160}? R\$ ([\d,]+) \/mês pagamento mensal Assinar o \1 /g)) {
      const b = text.slice(m.index + m[0].length, m.index + m[0].length + 200);
      const monthly = brl(m[2]);
      const yearly = Math.round(monthly * 12 * (1 - off) * 100) / 100;
      const ramMB = b.match(/(\d+) (MB|GB) de memória/);
      const many = /Sites e e-mails ilimitados/.test(b);
      plans.push({
        name: page.panel === "DirectAdmin" ? `${m[1]} (DirectAdmin)` : m[1],
        category: page.category,
        currency: "BRL",
        url: page.url,
        price: { ...termPrice({ total: yearly, months: 12, list: monthly }), note: `Yearly price: R$ ${m[2]}/mo less the ${off * 100}% yearly discount the page gives; renews at the same rate.` },
        specs: {
          websites: many ? "unlimited" : num(b.match(/(\d+) sites?/)?.[1]),
          ...(page.category === "reseller" ? { accounts: num(b.match(/(\d+) contas cPanel/)?.[1]) } : {}),
          storageGB: num(b.match(/(\d+) GB de espaço/)?.[1]),
          storageType: "SSD",
          ramGB: ramMB ? (ramMB[2] === "MB" ? num(ramMB[1]) / 1024 : num(ramMB[1])) : null,
          vcpu: num(b.match(/(\d+) (?:cores?|vCPUs?)/)?.[1]),
          bandwidthGB: num(b.match(/(\d+) TB de tráfego/)?.[1]) * 1000 || null,
          emailAccounts: many ? "unlimited" : num(b.match(/(\d+) e-mails/)?.[1]),
        },
        features: ["free-ssl", "email", "daily-backups", page.panel === "cPanel" ? "cpanel" : "directadmin"],
        locations: ["BR"],
      });
    }
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(VPS \d+ GB) (\d+) (\d+) GB (\d+) GB R\$ ([\d.,]+) R\$ ([\d.,]+) Assinar/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "BRL",
      url: VPS_URL,
      price: { ...termPrice({ total: brl(m[6]), months: 12, list: brl(m[5]) }), note: `Yearly price (R$ ${m[5]} paying monthly); renews at the same rate.` },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: ["BR"],
    });
  }
  return plans;
}
