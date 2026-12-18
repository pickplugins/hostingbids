import { brl, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL. Brazilian Windows (ASP.NET) and PHP host. Each page is one comparison table: "COMPARATIVO DE PLANOS HTML START PERSONAL MASTER
// GOLD Espaço em disco 20 GB 50 GB ... Sites 1 1 2 5 10 ... Pagamento Mensal R$ 25,99 ... Pagamento Anual (12% de desconto) (R$
// 22,87) ..."; the yearly rate is used. The reseller table has the same shape (WREV I-V). Location isn't stated.
const BASE = "https://hostsys.com.br/";
const after = (text, label, len = 260) => {
  const i = text.indexOf(label);
  return i < 0 ? "" : text.slice(i + label.length, i + label.length + len);
};

export default async function collect() {
  const plans = [];
  for (const [path, category] of [["hospedagem-de-sites", "shared"], ["revenda-de-hospedagem", "reseller"]]) {
    const url = BASE + path;
    const text = toText(await fetchPage(url));
    const head = text.match(/COMPARATIVO DE PLANOS ((?:[A-Z]+(?: [IVX]+)? ){5})/)?.[1] ?? "";
    const names = category === "reseller" ? [...head.matchAll(/WREV [IVX]+/g)].map((m) => m[0]) : head.trim().split(" ");
    const disk = [...after(text, "em disco ").matchAll(/(\d+) GB/g)].map((m) => num(m[1]));
    const sites = (text.match(/Inclusos (?:\S+ ){5}Sites ((?:(?:\d+|Ilimitado) ){5})/)?.[1] ?? "").trim().split(" ");
    const monthly = [...after(text, "Pagamento Mensal ").matchAll(/R\$ ([\d,]+)/g)].map((m) => brl(m[1]));
    const yearly = [...after(text, "Pagamento Anual (12% de desconto) ").matchAll(/R\$ ([\d,]+)/g)].map((m) => brl(m[1]));
    names.forEach((name, i) => {
      if (!yearly[i]) return;
      plans.push({
        name: category === "reseller" ? `Revenda ${name}` : name[0] + name.slice(1).toLowerCase(), category, currency: "BRL", url,
        price: { ...termPrice({ total: Math.round(yearly[i] * 12 * 100) / 100, months: 12, list: monthly[i] ?? null }), renewalMonthly: null, note: `Yearly rate (R$ ${monthly[i]}/mo paying monthly); renewal not stated.` },
        specs: { websites: sites[i] === "Ilimitado" ? "unlimited" : num(sites[i]), ...(category === "reseller" ? { accounts: null } : {}), storageGB: disk[i] ?? null, storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
        features: ["email"], locations: [],
      });
    });
  }
  return plans;
}
