import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL, monthly. Only the reseller page has prices in its HTML (the hosting pages fill them in by script): "Plano de hospedagem
// whm Espaço em disco: 200 GB SSD Largura de banda: Ilimitado ... Contas cPanel: 1000 R$199,90 /mês"; Alpha and Master are master
// reseller plans ("Contas WHM: 1000").
const URL_ = "https://mehost.com.br/revenda-cpanel.php";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/Plano de hospedagem (\w+) Espaço em disco: (\d+) (GB|TB) SSD .{0,300}?Contas cPanel: (\d+)( Contas WHM: (\d+))? R\$([\d.,]+) \/mês/g)].map((m) => ({
    name: m[1] === "whm" ? "Revenda WHM" : `Revenda ${m[1]}`,
    category: "reseller",
    currency: "BRL",
    url: URL_,
    price: { ...termPrice({ total: brl(m[7]), months: 1 }), note: `Monthly price.${m[6] ? ` Master reseller: up to ${m[6]} WHM accounts.` : ""}` },
    specs: { websites: "unlimited", accounts: num(m[4]), storageGB: num(m[2]) * (m[3] === "TB" ? 1000 : 1), storageType: "SSD", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" },
    features: ["email", "cpanel"],
    locations: [],
  }));
}
