import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL. Shared and WordPress cards: "Start Ideal para pequenos projetos e sites simples. a partir de R$ 7,90 / mês Valor para
// assinatura de 36 meses Economize até 62% 50GB de espaço NVME 5 Contas de e-mail" and "WordPress Profissional Para sites ... a
// partir de R$ 17,90 / mês Valor para assinatura de 36 meses Economize até 63% 200 GB NVME (espaço em disco) 100 Sites"; renewal
// isn't given. VPS table (24-month price): "R$ 13,90 / mês 1 CPU 30 GB de disco SSD Linux ... 1 GB de memória 2 GB de memória ...".
// Reseller shows a monthly and a yearly tab: "Revenda 1 R$ 813,40 equivale a R$ 67,78 por mês Servidor Compartilhado ...
// Armazenamento: 60 GB" (the yearly one is used; Revenda 4-7 run on their own cloud VPS). Private Cloud is monthly: "Private Cloud I
// R$ 390,00 /mês ... 200GB de espaço NVME vCPU - 4 Cores RAM - 8GB Contas de e-mail - 200". Servers are in Brazil.
const SHARED_URL = "https://www.homehost.com.br/hospedagem-de-sites/";
const WP_URL = "https://www.homehost.com.br/hospedagem-wordpress/";
const VPS_URL = "https://www.homehost.com.br/servidores-vps/";
const RESELLER_URL = "https://www.homehost.com.br/revenda-de-hospedagem/";
const CLOUD_URL = "https://www.homehost.com.br/hospedagem-cloud/";
const BR = ["BR"];
const CARD = /(?:(?:Contrate Agora )+|domínio\.\) )(?:Mais popular |Plano mais contratado )?((?:WordPress )?[A-Z]\w+(?: Avançado)?) .{5,140}?a partir de R\$ ([\d,]+) \/ mês Valor para assinatura de (\d+) meses Economize até (\d+)% (\d+) ?GB (?:de espaço )?(NVME|SSD)(.{0,200})/g;

export default async function collect() {
  const plans = [];
  for (const [url, category] of [[SHARED_URL, "shared"], [WP_URL, "wordpress"]]) {
    const text = toText(await fetchPage(url));
    for (const m of text.matchAll(CARD)) {
      const months = num(m[3]);
      const body = m[7];
      plans.push({
        name: m[1],
        category,
        currency: "BRL",
        url,
        price: { ...termPrice({ total: brl(m[2]) * months, months }), renewalMonthly: null, note: `Price per month on a ${months}-month subscription (up to ${m[4]}% off); the page doesn't say what it renews at.` },
        specs: {
          websites: num(body.match(/^ ?\(espaço em disco\) (\d+) Sites?/)?.[1]) ?? (/Hospedagem para um domínio/.test(body) ? 1 : null),
          storageGB: num(m[5]),
          storageType: m[6] === "NVME" ? "NVMe" : "SSD",
          ramGB: null,
          vcpu: null,
          bandwidthGB: null,
          emailAccounts: num(body.match(/^ ?(\d+) Contas de e-mail/)?.[1]),
        },
        features: ["free-ssl", "email", "free-migration", "cdn"],
        locations: BR,
      });
    }
  }

  const vps = toText(await fetchPage(VPS_URL));
  const months = num(vps.match(/Servidores VPS Valor para assinatura de (\d+) meses/)?.[1]) ?? 24;
  const rows = [...vps.matchAll(/R\$ ([\d,]+) \/ mês (\d+) CPUs? (\d+) GB de disco (\w+) Linux/g)];
  const ram = [...(vps.match(/Linux ((?:\d+ GB de memória ?)+)/)?.[1] ?? "").matchAll(/(\d+) GB/g)].map((r) => num(r[1]));
  rows.forEach((m, i) => {
    if (ram[i] == null) return;
    plans.push({
      name: `VPS ${ram[i]} GB`,
      category: "vps",
      currency: "BRL",
      url: VPS_URL,
      price: { ...termPrice({ total: brl(m[1]) * months, months }), renewalMonthly: null, note: `Price per month on a ${months}-month subscription; the page doesn't say what it renews at.` },
      specs: { websites: null, storageGB: num(m[3]), storageType: m[4], ramGB: ram[i], vcpu: num(m[2]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: BR,
    });
  });

  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(Revenda \d+) R\$ ([\d.,]+) equivale a R\$ [\d,]+ por mês Servidor (Compartilhado|Cloud VPS (\d+)GB e? ?(\d+) Cores).{0,200}?Domínios: (\d+|Ilimitados).{0,200}?Armazenamento: (\d+) ?(GB|TB)/g)) {
    plans.push({
      name: m[1],
      category: "reseller",
      currency: "BRL",
      url: RESELLER_URL,
      price: { ...termPrice({ total: brl(m[2]), months: 12 }), renewalMonthly: null, note: `Yearly price${m[4] ? `; runs on its own cloud VPS with ${m[4]} GB RAM and ${m[5]} cores` : ""}.` },
      specs: { websites: m[6] === "Ilimitados" ? "unlimited" : num(m[6]), accounts: null, storageGB: num(m[7]) * (m[8] === "TB" ? 1000 : 1), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[5]), bandwidthGB: null, emailAccounts: "unlimited" },
      features: ["free-ssl", "email"],
      locations: BR,
    });
  }

  const cloud = toText(await fetchPage(CLOUD_URL));
  for (const m of cloud.matchAll(/(Private Cloud [IV]+) R\$ ([\d.,]+) \/mês .{0,120}?(\d+)GB de espaço (?:em )?NVME vCPU - (\d+) Cores RAM - (\d+)GB Contas de e-mail - (\d+)/g)) {
    plans.push({
      name: m[1],
      category: "managed-cloud",
      currency: "BRL",
      url: CLOUD_URL,
      price: { ...termPrice({ total: brl(m[2]), months: 1 }), note: "Monthly price, managed with cPanel." },
      specs: { websites: null, storageGB: num(m[3]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: null, emailAccounts: num(m[6]) },
      features: ["cpanel", "email", "free-ssl"],
      locations: BR,
    });
  }
  return plans;
}
