import { brl, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL. Brazilian host. Cloud servers, monthly promotional price for new orders: "Cloud Server Blade 1 R$ 49 , 90 por mês 1.024 MB
// memória RAM 1 CPU core 25 GB espaço em discos SSD super rápidos em RAID Valor promocional para novos pedidos e upgrades". The regular
// price isn't stated. Its shared and reseller pages show only promotions. Location isn't stated.
const URL_ = "https://hostmach.com.br/cloud-computing";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  const seen = new Set();
  const plans = [];
  for (const m of text.matchAll(/Cloud Server Blade (\d+) R\$ ([\d.]+ ?, ?\d\d) por m.s ([\d.]+) (MB|GB) mem.ria RAM (\d+) CPU cores? (\d+) GB espa.o em discos SSD/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: `Cloud Server Blade ${m[1]}`, category: "vps", currency: "BRL", url: URL_,
      price: { ...termPrice({ total: brl(m[2]), months: 1 }), renewalMonthly: null, note: "Monthly promotional price for new orders; regular price not stated." },
      specs: { websites: null, storageGB: num(m[6]), storageType: "SSD", ramGB: m[4] === "MB" ? brl(m[3]) / 1024 : num(m[3]), vcpu: num(m[5]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  }
  return plans;
}
