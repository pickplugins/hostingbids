import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL. Every product page uses one card: "Plano P Ideal para ... R$ 1.817,64 78 % OFF R$ 11,09 /mês* R$ 398,48 por 3 anos
// Economize ... Crie 1 site ... 100 GB de armazenamento NVMe" (shared/WordPress, 3 years), "VPS NVMe 2 R$ 2.177,64 61% OFF R$
// 23,09 /mês R$ 831,38 por 3 anos ... 1 vCPU 2 GB de RAM DDR5 50 GB de armazenamento NVMe", "Começando R$ 1.376,28 60% OFF R$ 44,89
// /mês* R$ 537,62 por 1 ano ... 60 GB de armazenamento NVMe Até 5 contas cPanel" (reseller, 1 year), "Dedicado NVMe 16 ... R$
// 5.939,91 por 3 anos ... 4 vCPU 16 GB de RAM DDR5 500 GB de armazenamento NVMe". The price page lists each hosting plan's regular
// price per billing cycle ("Plano P Preço regular ... Trienal ... Mensal ... R$ 1.245,24 R$ 940,09 ..."), which is what it renews
// at; other products' renewal isn't listed. Servers are in Brazil.
const PAGES = [
  { url: "https://www.hostgator.com.br/hospedagem-de-sites", category: "shared" },
  { url: "https://www.hostgator.com.br/hospedagem-wordpress", category: "wordpress" },
  { url: "https://www.hostgator.com.br/revenda-de-hospedagem", category: "reseller" },
  { url: "https://www.hostgator.com.br/servidor-vps", category: "vps" },
  { url: "https://www.hostgator.com.br/servidor-dedicado", category: "dedicated" },
];
const PRICES_URL = "https://www.hostgator.com.br/precos-hostgator";
const CARD = /(Plano \w+|VPS NVMe \d+|Dedicado NVMe \d+|Começando|Crescendo|Expandindo|Veterano)(?: [^R]*?)? R\$ ([\d.,]+) \d+ ?% OFF R\$ [\d.,]+ \/mês\*? R\$ ([\d.,]+) por (\d) anos? (.*?)(?=(?: (?:Recomendado |Mais popular |\+ \d domínios? grátis )?(?:Plano \w+ [A-Z]|VPS NVMe \d+ R|Dedicado NVMe \d+ |Começando |Crescendo |Expandindo |Veterano ))|\*|$)/g;
const CYCLE_MONTHS = { Trienal: 36, Bienal: 24, Anual: 12, Semestral: 6, Trimestral: 3, Mensal: 1 };

/** Regular (renewal) price of each hosting plan for each term, from the price page. */
function regularPrices(text) {
  const out = {};
  for (const m of text.matchAll(/(Plano \w+) Preço regular \(sem desconto aplicado\) Tipo de assinatura \(ciclo\) ((?:\w+ \([^)]*\) )+)Preço regular \(sem desconto aplicado\) ((?:R\$ [\d.,]+ ?)+)/g)) {
    const cycles = [...m[2].matchAll(/(\w+) \(/g)].map((c) => CYCLE_MONTHS[c[1]]);
    const prices = [...m[3].matchAll(/R\$ ([\d.,]+)/g)].map((p) => brl(p[1]));
    out[m[1]] = Object.fromEntries(cycles.map((c, i) => [c, prices[i]]));
  }
  return out;
}

export default async function collect() {
  const regular = regularPrices(toText(await fetchPage(PRICES_URL)));
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    const seen = new Set();
    for (const m of text.matchAll(CARD)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      const months = num(m[4]) * 12;
      const body = m[5];
      const renewTotal = regular[m[1]]?.[months];
      const price = {
        ...termPrice({ total: brl(m[3]), months, renewalTotal: renewTotal ?? null, renewalMonths: months }),
        ...(renewTotal == null ? { renewalMonthly: null } : {}),
        note: `Promotional price for ${months / 12 === 1 ? "1 year" : `${months / 12} years`}${renewTotal ? `; renews at R$ ${renewTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} for the same term` : "; the page doesn't say what it renews at"}.`,
      };
      const storage = num(body.match(/(\d+) (GB|TB) de armazenamento/)?.[1]) * (/TB de armazenamento/.test(body) ? 1000 : 1);
      const vcpu = num(body.match(/(\d+) vCPU/)?.[1]);
      const ram = num(body.match(/(\d+) GB de RAM/)?.[1]);
      let specs;
      let features;
      if (page.category === "vps" || page.category === "dedicated") {
        specs = { websites: null, storageGB: storage || null, storageType: "NVMe", ramGB: ram, vcpu, bandwidthGB: "unmetered", emailAccounts: null };
        features = ["ssh", "root-access", ...(/cPanel/.test(body) ? ["cpanel"] : [])];
      } else if (page.category === "reseller") {
        specs = { websites: null, accounts: num(body.match(/Até (\d+) contas cPanel/)?.[1]), storageGB: storage || null, storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: "unlimited" };
        features = ["email", "cpanel"];
      } else {
        const sites = body.match(/Crie \+?(\d+) sites?/)?.[1];
        specs = { websites: num(sites), storageGB: storage || null, storageType: "NVMe", ramGB: null, vcpu: null, bandwidthGB: null, emailAccounts: /e-mail ilimitadas/.test(body) ? "unlimited" : null };
        features = ["free-ssl", "free-domain", "email", "cpanel", ...(/Backup diário|Backups diários/.test(body) ? ["daily-backups"] : []), ...(/CDN/.test(body) ? ["cdn"] : [])];
      }
      plans.push({ name: m[1], category: page.category, currency: "BRL", url: page.url, price, specs, features, locations: ["BR"] });
    }
  }
  return plans;
}
