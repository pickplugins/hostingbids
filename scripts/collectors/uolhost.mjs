import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL. Shared: "Plano P DESCONTO 42% R$ 19,90 /mês Total de R$ 238,80 /ano ... Armazenamento SSD 20 GB Sites hospedados 2 sites
// E-mail Profissional 5 caixas ... cPanel ... Transferência Ilimitada" (yearly; the renewal price isn't given). Cloud: "Cloud Server
// 1 GB R$ 65,90 /mês Configurar Servidor Memória RAM 1 GB Armazenamento SSD 50 GB Núcleos vCPU 1 Núcleo Velocidade de Banda 10
// Mb/s" (Linux tab, monthly). Servers are in Brazil.
const SHARED_URL = "https://uolhost.uol.com.br/hospedagem-de-sites";
const CLOUD_URL = "https://uolhost.uol.com.br/uol-cloud-computing";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(Plano [PMG]) DESCONTO \d+% R\$ [\d,]+ \/mês Total de R\$ ([\d.,]+) \/ano .{0,120}?Armazenamento SSD (\d+) GB Sites hospedados (\d+ sites?|Ilimitado) E-mail Profissional (\d+) caixas/g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "BRL",
      url: SHARED_URL,
      price: { ...termPrice({ total: brl(m[2]), months: 12 }), renewalMonthly: null, note: "Yearly price with a discount; the page doesn't say what it renews at." },
      specs: { websites: /Ilimitado/.test(m[4]) ? "unlimited" : num(m[4].match(/\d+/)[0]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: num(m[5]) },
      features: ["free-ssl", "free-domain", "email", "cpanel"],
      locations: ["BR"],
    });
  }
  const cloud = toText(await fetchPage(CLOUD_URL));
  const seen = new Set();
  for (const m of cloud.matchAll(/(Cloud Server \d+ GB) R\$ ([\d.,]+) \/mês Configurar Servidor Memória RAM (\d+) GB Armazenamento SSD (\d+) GB Núcleos vCPU (\d+) Núcleos? Velocidade de Banda (\d+) Mb\/s/g)) {
    if (seen.has(m[1])) continue; // the Linux tab comes first
    seen.add(m[1]);
    plans.push({
      name: `${m[1]} Linux`,
      category: "cloud",
      currency: "BRL",
      url: CLOUD_URL,
      price: { ...termPrice({ total: brl(m[2]), months: 1 }), note: `Monthly price; port speed ${m[6]} Mb/s, unmetered transfer.` },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[3]), vcpu: num(m[5]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access", "dedicated-ip"],
      locations: ["BR"],
    });
  }
  return plans;
}
