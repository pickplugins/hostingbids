import { fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL. Two plans, compared on the WordPress page: "Presença Web Hospedagem WordPress Preço R$ 39,90/mês R$ 49,90/mês ... Espaço em
// disco 2,5 GB 2,5 GB Transferência mensal 100 GB 100 GB E-mails 10 contas de 2 GB". The hosting page says payment is at least
// quarterly with 10% off yearly; the yearly rate is used. Own servers in São Paulo and Rio Grande do Sul.
const URL_ = "https://www.agilehost.com.br/hospedagem-wordpress/";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const m = text.match(/Presença Web Hospedagem WordPress Preço R\$ ([\d,]+)\/mês R\$ ([\d,]+)\/mês/);
  if (!m) return [];
  const off = 0.1;
  return [["Presença Web", "shared", m[1]], ["Hospedagem WordPress", "wordpress", m[2]]].map(([name, category, price]) => {
    const monthly = Number(price.replace(",", "."));
    return {
      name,
      category,
      currency: "BRL",
      url: URL_,
      price: { ...termPrice({ total: Math.round(monthly * 12 * (1 - off) * 100) / 100, months: 12, list: monthly }), note: `Yearly rate: R$ ${price}/mo less the 10% yearly discount the site gives; renews at the same rate.` },
      specs: { websites: 1, storageGB: 2.5, storageType: null, ramGB: category === "wordpress" ? 0.25 : 0.125, vcpu: null, bandwidthGB: num(text.match(/Transferência mensal (\d+) GB/)?.[1]), emailAccounts: 10 },
      features: ["free-ssl", "email", "free-migration", "daily-backups"],
      locations: ["BR"],
    };
  });
}
