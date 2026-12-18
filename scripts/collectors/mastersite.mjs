import { brl, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL. Shared ("Hospedagem de Sites") and larger "Hospedagem Master" cards show the yearly price: "Bronze 40 % OFF R$ 16,67 /Mês R$
// 27,90 Equivalente a R$ 200,00 por ano Contratar Plano Dominíos: 1 ... Disco: 10GB vCores: 1 Memória RAM: 512MB ... Contas de
// E-mail: 10"; renewal isn't stated. VPS table, monthly: "Bronze Xeon E5 2680v4 1vCore 2GB Ram 35GB NVMe Ilimitado R$ 69,99 /mês".
const SHARED_URL = "https://mastersite.com.br/pt/hospedagem-de-sites";
const MASTER_URL = "https://mastersite.com.br/pt/hospedagem-master";
const VPS_URL = "https://mastersite.com.br/pt/vps-brasil";
const CARD = /(Bronze|Prata|Ouro|Diamante) \d+ % OFF R\$ [\d,]+ \/Mês R\$ ([\d,]+) Equivalente a R\$ ([\d.,]+) por ano Contratar Plano (?=(.{0,260}))/g;

export default async function collect() {
  const plans = [];
  for (const [url, label] of [[SHARED_URL, ""], [MASTER_URL, "Master "]]) {
    const text = toText(await fetchPage(url));
    const seen = new Set();
    for (const m of text.matchAll(CARD)) {
      const b = m[4];
      // The shared page also shows the first Master card; keep each page's own plans.
      if (label === "" && /^Sites Hospedados/.test(b)) continue;
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      const ram = b.match(/Memória RAM: (\d+)(MB|GB)/);
      plans.push({
        name: `${label}${m[1]}`,
        category: "shared",
        currency: "BRL",
        url,
        price: { ...termPrice({ total: brl(m[3]), months: 12, list: brl(m[2]) }), renewalMonthly: null, note: "Yearly price with 40% off; the page doesn't say what it renews at." },
        specs: {
          websites: num(b.match(/(?:Dominíos|Sites Hospedados): (\d+)/)?.[1]),
          storageGB: num(b.match(/Disco: (\d+)GB/)?.[1]),
          storageType: /Disco: \d+GB NVMe/.test(b) ? "NVMe" : null,
          ramGB: ram ? (ram[2] === "MB" ? num(ram[1]) / 1024 : num(ram[1])) : null,
          vcpu: num(b.match(/vCores: (\d+)/)?.[1]),
          bandwidthGB: /Transferência: Ili+mitado/.test(b) ? "unmetered" : null,
          emailAccounts: /Contas de E-mail: Ilimitado/.test(b) ? "unlimited" : num(b.match(/Contas de E-mail: (\d+)/)?.[1]),
        },
        features: ["free-ssl", "email", "cpanel", "weekly-backups"],
        locations: ["BR"],
      });
    }
  }
  const vps = toText(await fetchPage(VPS_URL));
  const table = vps.slice(vps.indexOf("Plano Processamento Memória"));
  for (const m of table.matchAll(/(Bronze|Prata|Ouro|Diamante|Business Enterprise \d) Xeon E5 2680v4 (\d+)vCore (\d+)GB Ram (\d+)GB NVMe Ilimitado R\$ ([\d.,]+) \/mês/g)) {
    plans.push({
      name: `VPS ${m[1]}`,
      category: "vps",
      currency: "BRL",
      url: VPS_URL,
      price: { ...termPrice({ total: brl(m[5]), months: 1 }), note: "Monthly price; Xeon E5-2680 v4." },
      specs: { websites: null, storageGB: num(m[4]), storageType: "NVMe", ramGB: num(m[3]), vcpu: num(m[2]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"],
      locations: ["BR"],
    });
  }
  return plans;
}
