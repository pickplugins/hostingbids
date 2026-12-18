import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// BRL. Belo Horizonte host since 2002. Two plans; the cards show the monthly price ("Profissional R$ 36 ,00 por mês • cobrado
// mensalmente 💾 10 GB SSD 📧 20 contas de e-mail 🌐 2 domínios inclusos") and the page script holds every cycle's total:
// [{"mensal":36,"trimestral":...,"anual":346,"bienal":648}, ...]. The yearly total is used.
const URL_ = "https://bhsite.com.br/hospedagem.php";

export default async function collect() {
  const html = await fetchPage(URL_);
  const text = toText(html);
  const prices = JSON.parse(html.match(/\[\{"mensal":[^\]]+\]/)?.[0] ?? "[]");
  return [...text.matchAll(/(Profissional|Empresarial) R\$ (\d+) ,\d+ por mês • cobrado mensalmente 💾 (\d+) GB SSD 📧 (\d+ contas|E-mails ilimitados)[^🌐]*🌐 (\d+) domínios/g)].map((m, i) => ({
    name: m[1],
    category: "shared",
    currency: "BRL",
    url: URL_,
    price: prices[i]?.anual
      ? { ...termPrice({ total: prices[i].anual, months: 12, list: num(m[2]) }), note: `Yearly price (R$ ${m[2]}/mo paying monthly); renews at the same rate.` }
      : { ...termPrice({ total: num(m[2]), months: 1 }), note: "Monthly price." },
    specs: { websites: num(m[5]), storageGB: num(m[3]), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: /ilimitados/.test(m[4]) ? "unlimited" : num(m[4].match(/\d+/)[0]) },
    features: ["free-ssl", "email", "free-migration"],
    locations: ["BR"],
  }));
}
