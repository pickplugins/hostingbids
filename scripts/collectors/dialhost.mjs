import { brl, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL. Brazilian host with servers in Brazil. Shared cards list every term with its renewal: "Start R$ 21,90/mês ... Pagamento Anual:
// R$ 165,56 Renovação no valor de R$ 19,71/mês ... Assine Já 21GB de armazenamento Tráfego Ilimitado 10 contas de e-mail (2GB/cada) 1
// Site adicional"; the yearly price and its renewal are used. DialCloud+ cloud servers are monthly: "DialCloud + 1GB R$98,00/mês
// Equivalente a: R$0,14/hora Assine Já 1GB de memória RAM 2 vCPUS 40GB de espaço em disco 250GB de tráfego mensal".
const BASE = "https://www.dialhost.com.br/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(`${BASE}hospedagem-de-sites`));
  for (const m of shared.matchAll(/(Start|Pro|Business|Plus|Premium) R\$ ([\d,]+)\/m.s .{0,900}?Pagamento Anual: R\$ ([\d.,]+) Renova.{1,4}o no valor de R\$ ([\d,]+)\/m.s .{0,700}?Assine J. (\d+)GB de armazenamento Tr.fego Ilimitado (\d+) contas de e-mail \(\d+GB\/cada\) (\d+) Sites? adiciona/g)) {
    plans.push({
      name: m[1], category: "shared", currency: "BRL", url: `${BASE}hospedagem-de-sites`,
      price: { ...termPrice({ total: brl(m[3]), months: 12, renewalTotal: brl(m[4]), renewalMonths: 1, list: brl(m[2]) }), note: `Yearly price, renews at R$ ${m[4]}/mo (R$ ${m[2]}/mo paying monthly).` },
      specs: { websites: num(m[7]) + 1, storageGB: num(m[5]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: num(m[6]) },
      features: ["email"], locations: ["BR"],
    });
  }
  const cloud = toText(await fetchPage(`${BASE}dialcloud-plus`));
  for (const m of cloud.matchAll(/DialCloud \+ (\d+GB) R\$([\d.,]+)\/m.s Equivalente a: R\$[\d,]+\/hora Assine J. (\d+)GB de mem.ria RAM (\d+) vCPUS (\d+)GB de espa.o em disco (\d+)GB de tr.fego mensal/g)) {
    plans.push({
      name: `DialCloud+ ${m[1]}`, category: "vps", currency: "BRL", url: `${BASE}dialcloud-plus`,
      price: { ...termPrice({ total: brl(m[2]), months: 1 }), note: "Monthly price (also billed hourly)." },
      specs: { websites: null, storageGB: num(m[5]), storageType: null, ramGB: num(m[3]), vcpu: num(m[4]), bandwidthGB: num(m[6]), emailAccounts: null },
      features: ["ssh", "root-access"], locations: ["BR"],
    });
  }
  return plans;
}
