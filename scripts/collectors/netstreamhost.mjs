import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL, monthly. Mostly a streaming company; it also sells Linux hosting ("Hospedagem 1 R$ 5,99 / mês Ilimitado Espaço em Disco
// Tráfego Ilimitado Ilimitado Conta de Email ... Hospeda até 2 dominios") and cPanel reseller plans ("Revenda Linux 1 R$ 14,90 / mês
// 100 Contas 500GB Espaço em Disco Ilimitado Tráfego Mensal cPanel/WHM Incluído"). Server location isn't stated.
const SHARED_URL = "https://netstreamhost.com/index.php?netstream=nav/hospedagem-linux";
const RESELLER_URL = "https://netstreamhost.com/index.php?netstream=nav/revenda-de-hospedagem";
const NOTE = "Monthly price.";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(Hospedagem \d) R\$ ([\d,]+) \/ mês (.{0,220}?)Assine Já/g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "BRL",
      url: SHARED_URL,
      price: { ...termPrice({ total: brl(m[2]), months: 1 }), note: /Ilimitado Espaço em Disco/.test(m[3]) ? `${NOTE} Disk space advertised as unlimited.` : NOTE },
      specs: { websites: num(m[3].match(/Hospeda até (\d+) dominios/)?.[1]) ?? 1, storageGB: null, storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "email"],
      locations: [],
    });
  }
  const reseller = toText(await fetchPage(RESELLER_URL));
  for (const m of reseller.matchAll(/(Revenda (?:Linux|Master) \d) R\$ ([\d,]+) \/ mês (\d+|Ilimitado) Contas (\d+GB|Ilimitado) Espaço em Disco/g)) {
    plans.push({
      name: m[1],
      category: "reseller",
      currency: "BRL",
      url: RESELLER_URL,
      price: { ...termPrice({ total: brl(m[2]), months: 1 }), note: m[4] === "Ilimitado" ? `${NOTE} Disk space advertised as unlimited.` : NOTE },
      specs: { websites: null, accounts: m[3] === "Ilimitado" ? "unlimited" : num(m[3]), storageGB: m[4] === "Ilimitado" ? null : num(m[4].replace("GB", "")), storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
      features: ["free-ssl", "email", "cpanel"],
      locations: [],
    });
  }
  return plans;
}
