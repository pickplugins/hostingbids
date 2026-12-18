import { fetchPage, brl, num, termPrice } from "../lib/html.mjs";

// BRL. Each hosting card carries its price per billing cycle in data-price, ordered 3 years, 2 years, 1 year, 6 months, 3 months,
// 1 month ("-1" where a cycle isn't sold): data-price='["-1","R$ 503,82 ","R$ 287,04 ","R$ 161,46 ","R$ 85,22 ","R$ 29,99 "]'.
// The yearly price is used and renews at the same rate. The name sits before the card's "Economize" line; the specs after it:
// "Perfeito para pequenos negócios 1GB de Espaço de Disco 10GB de Largura de Banda 2 Domínios inclusos ... 5 E-mails
// profissionais". Each card appears twice (two price layouts). The VPS page has no prices in its HTML; WordPress plans are a
// managed service with support hours, not hosting plans.
const URL_ = "https://gk2.cloud/hospedagem";
const T = (s) => s.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const gb = (v, unit) => (unit === "MB" ? num(v) / 1000 : num(v));

export default async function collect() {
  const html = await fetchPage(URL_);
  const plans = [];
  const seen = new Set();
  for (const m of html.matchAll(/data-price='(\[[^']*\])'/g)) {
    const before = T(html.slice(Math.max(0, m.index - 12000), m.index));
    const name = [...before.matchAll(/([A-Z]\w+)(?: Destaque)?(?: R\$ [\d.,]+)? Economize/g)].pop()?.[1];
    const prices = JSON.parse(m[1]).map((p) => (p === "-1" ? null : brl(T(p))));
    const yearly = prices[2];
    if (!name || !yearly || seen.has(name)) continue;
    seen.add(name);
    const after = T(`<x ${html.slice(m.index, m.index + 12000)}`).replace(/^.*?Não disponível/, "");
    const disk = after.match(/(\d+)(MB|GB) de Espaço de Disco/);
    const bw = after.match(/(\d+)(MB|GB) de Largura de Banda/);
    plans.push({
      name,
      category: "shared",
      currency: "BRL",
      url: URL_,
      price: { ...termPrice({ total: yearly, months: 12, list: prices[5] }), note: `Yearly price${prices[5] ? ` (R$ ${prices[5].toFixed(2).replace(".", ",")}/mo paying monthly)` : ""}; renews at the same rate.` },
      specs: {
        websites: num(after.match(/(\d+) Domínios? inclusos?/)?.[1]),
        storageGB: disk ? gb(disk[1], disk[2]) : null,
        storageType: null,
        ramGB: null,
        vcpu: null,
        bandwidthGB: bw ? gb(bw[1], bw[2]) : null,
        emailAccounts: num(after.match(/(\d+) E.mails? profission/)?.[1]),
      },
      features: ["email"],
      locations: ["BR"],
    });
  }
  return plans;
}
