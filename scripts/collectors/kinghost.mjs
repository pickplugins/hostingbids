import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL. Shared plan cards are in the page's JSON, one set per billing tab: {"title":"Hospedagem I", "priceOld":"R$ <s>358,80</s>",
// "priceNew":"por R$155,90 por 1 ano equivalente a", "pricePer":"12,99", "features":[{"text":"<strong>1</strong> site"}, ... "10 GB
// de armazenamento", "5 contas de email grátis", "Largura de banda ilimitada"]}. The yearly tab is used (the monthly tab's JSON
// repeats the yearly totals); the page says the regular price (priceOld) is charged at renewal. The WordPress page sells the
// same plans. Reseller and Cloud WEB cards: "Revenda 70 GB de R$ 862,80 economize 12 % por R$ 759,26 por 1 ano", features listed
// after all cards in order. VPS is a monthly table: "VPS 4GB R$ 32 , 90 /mês ... Memória 4 Gb 8 Gb 16 Gb Espaço em Disco 70 GB 170
// GB 240 GB Processamento 2 vCPU 6 vCPU 8 vCPU", with VPS 32GB in its own column. King Cloud is pay-as-you-go: "Micro 1 1 40 R$
// 0,0298 R$ 20,00" (RAM, vCPU, disk, per hour, per month). Data centres are in Brazil (Porto Alegre / São Paulo).
const SHARED_URL = "https://king.host/hospedagem-de-sites";
const VPS_URL = "https://king.host/servidor-vps";
const RESELLER_URL = "https://king.host/revenda-de-hospedagem";
const WEBCLOUD_URL = "https://king.host/hospedagem-cloud";
const CLOUD_URL = "https://king.host/king-cloud";
const BR = ["BR"];
const strip = (s) => s.replace(/\\u003c/g, "<").replace(/\\u003e/g, ">").replace(/\\"/g, '"');

export default async function collect() {
  const plans = [];

  const html = strip(await fetchPage(SHARED_URL));
  const seen = new Set();
  for (const m of html.matchAll(/"title":"(Hospedagem [IV]+)",[^]{0,400}?"priceOld":"([^"]*)","priceNew":"([^"]*)","pricePer":"([\d,]+)"[^]{0,600}?"features":\[([^\]]*)\]/g)) {
    const total = brl(m[3].match(/R\$ ?([\d.,]+)/)?.[1]);
    const regular = brl(m[2].replace(/<[^>]+>/g, "").match(/([\d.,]+)/)?.[1]);
    if (!/por 1 ano/.test(m[3]) || Math.abs(total / 12 - brl(m[4])) > 0.05 || seen.has(m[1])) continue;
    seen.add(m[1]);
    const f = m[5].replace(/<[^>]+>/g, "");
    plans.push({
      name: m[1],
      category: "shared",
      currency: "BRL",
      url: SHARED_URL,
      price: { ...termPrice({ total, months: 12, renewalTotal: regular, renewalMonths: 12 }), note: "First-year price; renews at the regular yearly price shown struck out." },
      specs: {
        websites: num(f.match(/(\d+) sites?/)?.[1]),
        storageGB: num(f.match(/(\d+) GB de armazenamento/)?.[1]),
        storageType: "NVMe",
        ramGB: null,
        vcpu: null,
        bandwidthGB: /banda ilimitada/.test(f) ? "unmetered" : null,
        emailAccounts: num(f.match(/(\d+) contas de email/)?.[1]),
      },
      features: ["free-ssl", "email", "free-migration", ...(/Domínio grátis/.test(f) ? ["free-domain"] : [])],
      locations: BR,
    });
  }

  const vps = toText(await fetchPage(VPS_URL));
  const table = vps.match(/VPS 4GB R\$ 32.*?Transferência/)?.[0] ?? "";
  const names = [...table.matchAll(/(VPS \d+GB) R\$ (\d+) , (\d+) \/mês/g)];
  const ram = [...(table.match(/Memória ((?:\d+ Gb ?)+)/)?.[1] ?? "").matchAll(/\d+/g)].map(Number);
  const disk = [...(table.match(/Espaço em Disco ((?:\d+ GB ?)+)/)?.[1] ?? "").matchAll(/\d+/g)].map(Number);
  const cpu = [...(table.match(/Processamento ((?:\d+ vCPU ?)+)/)?.[1] ?? "").matchAll(/\d+/g)].map(Number);
  const rows = names.map((n, i) => ({ name: n[1], price: Number(`${n[2]}.${n[3]}`), ram: ram[i], disk: disk[i], cpu: cpu[i] }));
  const big = vps.match(/(VPS 32GB) Recursos por plano Preço por mês R\$ (\d+), (\d+) Memória (\d+) Gb Espaço em Disco (\d+) GB Processamento (\d+) vCPU/);
  if (big) rows.push({ name: big[1], price: Number(`${big[2]}.${big[3]}`), ram: num(big[4]), disk: num(big[5]), cpu: num(big[6]) });
  for (const r of rows) {
    plans.push({
      name: r.name,
      category: "vps",
      currency: "BRL",
      url: VPS_URL,
      price: { ...termPrice({ total: r.price, months: 1 }), renewalMonthly: null, note: "Monthly price; the page doesn't say whether it changes at renewal." },
      specs: { websites: null, storageGB: r.disk, storageType: "SSD", ramGB: r.ram, vcpu: r.cpu, bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access", "dedicated-ip"],
      locations: BR,
    });
  }

  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(Revenda (\d+) GB) de R\$ ([\d.,]+) economize \d+ % por R\$ ([\d.,]+) por 1 ano/g)) {
    plans.push({
      name: m[1],
      category: "reseller",
      currency: "BRL",
      url: RESELLER_URL,
      price: { ...termPrice({ total: brl(m[4]), months: 12, renewalTotal: brl(m[3]), renewalMonths: 12 }), note: "First-year price; renews at the regular yearly price shown struck out." },
      specs: { websites: "unlimited", accounts: null, storageGB: num(m[2]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "email", "daily-backups"],
      locations: BR,
    });
  }

  const webCloud = toText(await fetchPage(WEBCLOUD_URL));
  for (const m of webCloud.matchAll(/(Cloud WEB (\d+)\/(\d+)) .{0,200}?de R\$ ([\d.,]+) economize \d+ % por R\$ ([\d.,]+) por 1 ano/g)) {
    plans.push({
      name: m[1],
      category: "managed-cloud",
      currency: "BRL",
      url: WEBCLOUD_URL,
      price: { ...termPrice({ total: brl(m[5]), months: 12, renewalTotal: brl(m[4]), renewalMonths: 12 }), note: "First-year price; renews at the regular yearly price shown struck out. Up to 10 sites, 1 TB of email storage." },
      specs: { websites: 10, storageGB: 50, storageType: "SSD", ramGB: num(m[2]), vcpu: num(m[3]), bandwidthGB: null, emailAccounts: null },
      features: ["free-ssl", "email"],
      locations: BR,
    });
  }

  const cloud = toText(await fetchPage(CLOUD_URL));
  for (const m of cloud.matchAll(/\b(Micro|Small|Medium|Large|xLarge|2xLarge|4xLarge) (\d+) (\d+) (\d+) R\$ [\d,]+ R\$ ([\d.,]+)/g)) {
    plans.push({
      name: `King Cloud ${m[1]}`,
      category: "cloud",
      currency: "BRL",
      url: CLOUD_URL,
      price: { ...termPrice({ total: brl(m[5]), months: 1 }), note: "Pay-as-you-go monthly figure; billed by the hour. A public IP (R$ 5/mo) is extra." },
      specs: { websites: null, storageGB: num(m[4]), storageType: null, ramGB: num(m[2]), vcpu: num(m[3]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access", "hourly-billing"],
      locations: BR,
    });
  }
  return plans;
}
