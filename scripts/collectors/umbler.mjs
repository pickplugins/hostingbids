import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// BRL. Umbler's "Elástico" hosting is billed by use; the page shows "Valores estimados para um consumo mensal": "R$ 24 /mês
// Experimente RAM 512 MB Disco SSD 1 GB CPU 2 Cores". Its "Dedicado" tier shows R$ 0 in the HTML (filled in by script), so it's
// not collected. Servers are in Brazil.
const URL_ = "https://www.umbler.com/br/hospedagem-php";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const elastic = text.match(/Elástico.*?(?=Dedicado Um servidor)/)?.[0] ?? "";
  return [...elastic.matchAll(/R\$ (\d+) \/mês Experimente RAM (\d+) (MB|GB) Disco SSD (\d+) GB CPU (\d+) Cores/g)].map((m) => {
    const ram = m[3] === "MB" ? num(m[2]) / 1024 : num(m[2]);
    return {
      name: `Elástico ${m[3] === "MB" ? `${m[2]} MB` : `${m[2]} GB`}`,
      category: "managed-cloud",
      currency: "BRL",
      url: URL_,
      price: { ...termPrice({ total: num(m[1]), months: 1 }), note: "Estimated monthly cost; billed by use." },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: ram, vcpu: num(m[5]), bandwidthGB: null, emailAccounts: null },
      features: ["free-ssl", "ssh"],
      locations: ["BR"],
    };
  });
}
