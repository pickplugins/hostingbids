import { brl, dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL, monthly; data centres in São Paulo (Equinix/Alog, Ascenty). The pages are Latin-1, so accented letters may come through
// as other characters; the patterns use "." for them. Shared: "HOSPEDAGEM A (DirectAdmin) R$ 10,90 / Mensal Pagamento Trimestral
// Dom.nios: 5 Espa.o em disco: 50GB Caixas Postais: Ilimitado ... Trans. Mensal: 500GB" (billed quarterly). Cloud: "SERVIDOR
// CLOUD A Sem Painel R$ 190,00 ... Servidor: 8 x vcores ... Espa.o em Disco: 150GB SSD Mem.ria: 6 GB". Dedicated: "DEDICADO A SSD
// SEM PAINEL (HP DL380 Gen8) R$ 990,00 ... Servidor: 2 x E5-2650v2 (32 vcores) ... Espa.o em Disco: 2 x 2TB SSD raid1 ... Mem.ria:
// 128 GB".
const SHARED_URL = "https://www.brs.com.br/hospedagem";
const CLOUD_URL = "https://www.brs.com.br/cloud-server-ssd-no-brasil";
const DEDICATED_URL = "https://www.brs.com.br/servidores-dedicados-ssd-e-nvme-no-brasil";
const BR = ["BR"];

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/HOSPEDAGEM ([A-Z]) \((DirectAdmin|CPANEL)\) R\$ ([\d,]+) \/ Mensal Pagamento Trimestral Dom.{1,3}nios: (\d+) Espa.{1,3}o em disco: (\d+)GB Caixas Postais: (\w+) .{0,40}?Trans\. Mensal: (\d+)GB/gi)) {
    plans.push({
      name: `Hospedagem ${m[1]} (${m[2] === "CPANEL" ? "cPanel" : m[2]})`,
      category: "shared",
      currency: "BRL",
      url: SHARED_URL,
      price: { ...termPrice({ total: brl(m[3]) * 3, months: 3 }), note: "Monthly rate, billed quarterly." },
      specs: { websites: num(m[4]), storageGB: num(m[5]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[7]), emailAccounts: /Ilimitado/i.test(m[6]) ? "unlimited" : num(m[6]) },
      features: ["email", m[2] === "CPANEL" ? "cpanel" : "directadmin"],
      locations: BR,
    });
  }
  const cloud = toText(await fetchPage(CLOUD_URL));
  for (const m of cloud.matchAll(/SERVIDOR CLOUD ([A-Z]) Sem Painel R\$ ([\d.,]+) .{0,60}?Servidor: (\d+) x vcores .{0,250}?Disco: (\d+)GB (SSD|NVMe) Mem.{1,3}ria: (\d+) GB/g)) {
    plans.push({
      name: `Cloud ${m[1]}`,
      category: "cloud",
      currency: "BRL",
      url: CLOUD_URL,
      price: { ...termPrice({ total: brl(m[2]), months: 1 }), note: "Monthly price, no control panel; daily backup included." },
      specs: { websites: null, storageGB: num(m[4]), storageType: m[5], ramGB: num(m[6]), vcpu: num(m[3]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access", "daily-backups"],
      locations: BR,
    });
  }
  const dedicated = toText(await fetchPage(DEDICATED_URL));
  for (const m of dedicated.matchAll(/DEDICADO ([A-Z]) (SSD|NVMe) SEM PAINEL \(([^)]+)\) R\$ ([\d.,]+) .{0,60}?Servidor: (2 x [\w -]+?) \((\d+) ?vcores\) .{0,250}?Disco: (\d+ x \d+ ?TB (?:SSD|NVMe))[^:]{0,30}Disco para Backup.{0,200}?Mem.{1,3}ria: (\d+) GB/gi)) {
    const { specs, features } = dedicatedSpecs({ model: m[5].replace("2 x ", "2x "), threads: Number(m[6]), ram: m[8], disks: m[7].replace(" x ", "x ").replace(" TB", "TB"), bandwidthGB: "unmetered" });
    plans.push({
      name: `Dedicado ${m[1]} ${m[3]}`,
      category: "dedicated",
      currency: "BRL",
      url: DEDICATED_URL,
      price: { ...termPrice({ total: brl(m[4]), months: 1 }), note: "Monthly price, no control panel; disks in RAID 1 with a separate backup disk." },
      specs,
      features,
      locations: BR,
    });
  }
  return plans;
}
