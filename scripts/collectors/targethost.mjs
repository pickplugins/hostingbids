import { brl, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL. Brazilian host. Shared (Plesk) is billed yearly: "Lite+ Ideal para landing pages ... R$ 16,99 por mês · cobrado R$ 203,88/ano
// economize 40% Espaço em disco Ilimitado Tráfego mensal Ilimitado Contas de e-mail 10"; disk space is advertised as unlimited. KVM
// cloud servers: "Business Cloud ... R$ 89,99 por mês, com 40% OFF Ou pague 1 ano à vista por R$ 899,94 ... CPU garantido 4 vCPU RAM
// garantido 8 GB Disco rígido 100 GB SSD NVMe"; the yearly price is used. Location isn't stated.
const BASE = "https://targethost.com.br/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}produtos/hospedagem-de-sites/`));
  for (const m of shared.matchAll(/(Lite\+|Select\+|Premium\+) [A-Z].{0,100}? R\$ ([\d,]+) por m.s · cobrado R\$ ([\d.,]+)\/ano .{0,60}?Espa.o em disco Ilimitado Tr.fego mensal Ilimitado Contas de e-mail (\d+)/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "BRL", url: `${BASE}produtos/hospedagem-de-sites/`,
      price: { ...termPrice({ total: brl(m[3]), months: 12 }), renewalMonthly: null, note: "Yearly price; disk space advertised as unlimited; renewal not stated." },
      specs: { websites: m[1] === "Premium+" ? 3 : 1, storageGB: null, storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: num(m[4]) },
      features: ["free-ssl", "email"], locations: [],
    });
  }
  const cloud = toText(await fetchPage(`${BASE}solucoes/cloud-computing/`));
  const seen = new Set();
  for (const m of cloud.matchAll(/(Business|Enterprise|Corporate) Cloud .{0,200}?R\$ ([\d.,]+) por m.s, com \d+% OFF Ou pague 1 ano . vista por R\$ ([\d.,]+) .{0,200}?CPU garantido (\d+) vCPU RAM garantido (\d+) GB Disco r.gido (\d+) GB SSD NVMe/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    plans.push({
      name: `${m[1]} Cloud`, category: "vps", currency: "BRL", url: `${BASE}solucoes/cloud-computing/`,
      price: { ...termPrice({ total: brl(m[3]), months: 12, list: brl(m[2]) }), renewalMonthly: null, note: `Yearly price (R$ ${m[2]}/mo paying monthly); renewal not stated.` },
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: "unmetered", emailAccounts: null },
      features: ["ssh", "root-access"], locations: [],
    });
  }
  return plans;
}
