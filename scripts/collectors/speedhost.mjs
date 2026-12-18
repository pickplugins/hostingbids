import { brl, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL. Its WHMCS store sells one hosting plan: "Flex Sites Hospedagem de Sites com alta performance e segurança. Sites e Domínios
// Ilimitados Banco de Dados Ilimitados 5 GB de armazenamento SSD NVMe 2 vCPU e 2 GB RAM R$ 19,90 Mensal".
const URL_ = "https://cp.speedhost.com.br/index.php?rp=/store/web-hosting";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/(Flex \w+) .{0,120}?(\d+) GB de armazenamento SSD NVMe (\d+) vCPU e (\d+) GB RAM R\$ ([\d,]+) Mensal/g)].map((m) => ({
    name: m[1],
    category: "shared",
    currency: "BRL",
    url: URL_,
    price: { ...termPrice({ total: brl(m[5]), months: 1 }), note: "Monthly price." },
    specs: { websites: "unlimited", storageGB: num(m[2]), storageType: "NVMe", ramGB: num(m[4]), vcpu: num(m[3]), bandwidthGB: null, emailAccounts: null },
    features: ["free-ssl"],
    locations: [],
  }));
}
