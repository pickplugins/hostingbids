import { brl, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL, Brazilian data centres. Shared cards give the yearly rate: "Plano Turbo P ... R$ 17 /mês ou com descontos: 16,50 trimestral
// - 16,00 semestral - 14,95 anual 1 Conta cPanel +1 Domínio Adicional 20 GB de armazenamento SSD NVMe 2 vCPUs & 2 GB RAM". Reseller
// cards give only the monthly price ("Plano Pró 5 ... R$ 36,60 /mês 5 Contas cPanel 50 GB de armazenamento SSD NVMe 4 vCPUs & 4 GB
// RAM"), and the page says paying yearly takes 12% off; that yearly rate is used.
const SHARED_URL = "https://www.grupomeb.com.br/hospedagem-de-sites-turbo";
const RESELLER_URL = "https://www.grupomeb.com.br/revenda-de-hospedagem-pro";

export default async function collect() {
  const plans = [];
  const card = /(Plano (?:Turbo|Pró) \w+) [^R]{0,160}R\$ ([\d,]+) \/mês( ou com descontos: [^-]*- [^-]*- ([\d,]+) anual)? (.{0,60}?)(\d+) GB de armazenamento SSD NVMe (\d+) vCPUs & (\d+) GB RAM/g;
  for (const [url, category] of [[SHARED_URL, "shared"], [RESELLER_URL, "reseller"]]) {
    const text = toText(await fetchPage(url));
    const off = Number(text.match(/descontos de \d+%, \d+% ou (\d+)%/)?.[1] ?? 0) / 100;
    for (const m of text.matchAll(card)) {
      const monthly = brl(m[2]);
      const yearlyMonthly = m[4] ? brl(m[4]) : Math.round(monthly * (1 - off) * 100) / 100;
      const extra = num(m[5].match(/\+(\d+) Domínios? Adiciona/)?.[1]);
      plans.push({
        name: m[1],
        category,
        currency: "BRL",
        url,
        price: { ...termPrice({ total: yearlyMonthly * 12, months: 12, list: monthly }), note: `Yearly rate (R$ ${m[2]}/mo paying monthly${m[4] ? "" : `, less the ${off * 100}% yearly discount the page gives`}); renews at the same rate.` },
        specs: {
          websites: category === "shared" && extra != null ? extra + 1 : null,
          ...(category === "reseller" ? { accounts: num(m[5].match(/(\d+) Contas cPanel/)?.[1]) } : {}),
          storageGB: num(m[6]),
          storageType: "NVMe",
          ramGB: num(m[8]),
          vcpu: num(m[7]),
          bandwidthGB: null,
          emailAccounts: null,
        },
        features: ["free-ssl", "cpanel", "free-migration"],
        locations: ["BR"],
      });
    }
  }
  return plans;
}
