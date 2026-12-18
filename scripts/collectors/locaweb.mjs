import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL. Shared: "Hospedagem Go Para quem está começando R$ 27,90 78% OFF R$ 5,90 /mês* R$ 283,20 • até 12x sem juros Escolha seu plano
// 1 site 20.000 visitas mensais 15 GB de Armazenamento SSD 1 conta de email grátis" — R$ 283,20 is 48 months at R$ 5,90; the page
// doesn't give the renewal price (the struck-out R$ 27,90/mo is the list price). The WordPress page sells the same three plans.
// VPS: "VPS 1 GB Linux R$ 29,90 47% OFF R$ 15,90 /mês Contrate 2 vCPUs 40 GB de disco SSD ... contratação por 24 meses, por R$
// 15,90. Renovação: R$ 23,92/mês." Reseller: "Revenda 100GB ... de R$ 89,90 por R$ 39,90 * /mês ... Total no 1º ano: R$ 478,80 ...
// 100 GB de disco SSD 6 GB de memória 4 vCPUs 150 contas de e-mail Contas e sites ilimitados". "Hospedagem Dedicada" is managed
// hosting on its own resources: "Hospedagem Dedicada 4 GB R$ 107,90 54% OFF R$ 49,90 /mês* Total no 1º ano R$ 598,80 Escolha seu
// plano 120 GB de disco SSD 4 GB de memória 2 vCPU 100 contas de e-mail". Data centres are in Brazil.
const SHARED_URL = "https://www.locaweb.com.br/hospedagem-de-sites-com-dominio-gratis/";
const VPS_URL = "https://www.locaweb.com.br/servidor-vps/";
const RESELLER_URL = "https://www.locaweb.com.br/revenda-de-hospedagem/";
const DEDICATED_URL = "https://www.locaweb.com.br/hospedagem-dedicada/";
const BR = ["BR"];

export default async function collect() {
  const plans = [];

  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(Hospedagem [A-Z]\w*) Para [^R]{0,50}R\$ ([\d,]+) \d+% OFF R\$ ([\d,]+) \/mês\*? R\$ ([\d.,]+) [^E]{0,30}Escolha seu plano (.{0,400})/g)) {
    const body = m[5];
    const months = Math.round(brl(m[4]) / brl(m[3]));
    plans.push({
      name: m[1],
      category: "shared",
      currency: "BRL",
      url: SHARED_URL,
      price: { ...termPrice({ total: brl(m[4]), months, list: brl(m[2]) }), renewalMonthly: null, note: `R$ ${m[4]} for ${months} months; the page doesn't say what it renews at.` },
      specs: {
        websites: /Sites ilimitados/.test(body) ? "unlimited" : num(body.match(/(\d+) sites?\b/)?.[1]),
        storageGB: num(body.match(/(\d+) GB de Armazenamento/)?.[1]),
        storageType: "SSD",
        ramGB: null,
        vcpu: null,
        bandwidthGB: /Largura de banda ilimitada/.test(body) ? "unmetered" : null,
        emailAccounts: num(body.match(/(\d+) contas? de email/)?.[1]),
      },
      features: ["free-ssl", "free-domain", "email", "free-migration"],
      locations: BR,
    });
  }

  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(VPS \d+ GB Linux) R\$ ([\d,]+) \d+% OFF R\$ ([\d,]+) \/mês Contrate (\d+) vCPUs? (\d+) GB de disco (\w+).{0,400}?contratação por (\d+) meses, por R\$ [\d,]+\. Renovação: R\$ ([\d,]+)/g)) {
    const months = num(m[7]);
    plans.push({
      name: m[1],
      category: "vps",
      currency: "BRL",
      url: VPS_URL,
      price: { ...termPrice({ total: brl(m[3]) * months, months, renewalTotal: brl(m[8]) * months, renewalMonths: months, list: brl(m[2]) }), note: `Price per month on a ${months}-month contract; renews at R$ ${m[8]}/mo.` },
      specs: { websites: null, storageGB: num(m[5]), storageType: m[6], ramGB: num(m[1].match(/\d+/)[0]), vcpu: num(m[4]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: BR,
    });
  }

  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(Revenda \d+GB) (?:[^R]{0,80})?de R\$ ([\d,]+) por R\$ ([\d,]+) \* \/mês.{0,700}?Total no 1º ano: R\$ ([\d.,]+).{0,300}? (\d+) GB de disco (\w+) (\d+) GB de memória (\d+) vCPUs (\d+) contas de e-mail/g)) {
    plans.push({
      name: m[1],
      category: "reseller",
      currency: "BRL",
      url: RESELLER_URL,
      price: { ...termPrice({ total: brl(m[4]), months: 12, list: brl(m[2]) }), renewalMonthly: null, note: "First-year price, paid yearly; the page doesn't say what it renews at." },
      specs: { websites: "unlimited", accounts: "unlimited", storageGB: num(m[5]), storageType: m[6], ramGB: num(m[7]), vcpu: num(m[8]), bandwidthGB: null, emailAccounts: num(m[9]) },
      features: ["free-ssl", "email"],
      locations: BR,
    });
  }

  const dedicated = toText(await fetchPage(DEDICATED_URL));
  for (const m of dedicated.matchAll(/(Hospedagem Dedicada \d+ GB) R\$ ([\d,]+) \d+% OFF R\$ ([\d,]+) \/mês\* Total no 1º ano R\$ ([\d.,]+) Escolha seu plano (\d+) GB de disco (\w+) (\d+) GB de memória (\d+) vCPU (\d+) contas de e-mail/g)) {
    plans.push({
      name: m[1],
      category: "managed-cloud",
      currency: "BRL",
      url: DEDICATED_URL,
      price: { ...termPrice({ total: brl(m[4]), months: 12, list: brl(m[2]) }), renewalMonthly: null, note: "First-year price; the page doesn't say what it renews at. Managed hosting on dedicated resources (Linux)." },
      specs: { websites: "unlimited", storageGB: num(m[5]), storageType: m[6], ramGB: num(m[7]), vcpu: num(m[8]), bandwidthGB: null, emailAccounts: num(m[9]) },
      features: ["free-ssl", "free-domain", "email", "free-migration"],
      locations: BR,
    });
  }
  return plans;
}
