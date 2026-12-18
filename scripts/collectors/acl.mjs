import { fetchPage, toText, brl, num, termPrice } from "../lib/html.mjs";

// BRL, monthly. Linux shared: "Linux I R$ 29,90 1 Site Domínios Ilimitados 1GB Espaço Disco 10 Contas E-mail ... Transferência
// Ilimitada /mês". VPS: "acl-vm-1vcpu-2gb a partir de R$ 89,90 1 vCPU 2GB RAM 30GB SSD*" (disk shared with the OS). Dedicated
// servers are quoted. Location isn't stated beyond Brazil.
const SHARED_URL = "https://www.acl.com.br/hospedagem-linux/";
const VPS_URL = "https://www.acl.com.br/vps-cloud/";

export default async function collect() {
  const plans = [];
  const shared = toText(await fetchPage(SHARED_URL));
  for (const m of shared.matchAll(/(Linux [IVX]+) R\$ ([\d,]+) (\d+) Sites? .{0,40}?(\d+)GB Espaço (?:em )?Disco (\d+) Contas (?:de )?E-mail/g)) {
    plans.push({
      name: m[1],
      category: "shared",
      currency: "BRL",
      url: SHARED_URL,
      price: { ...termPrice({ total: brl(m[2]), months: 1 }), note: "Monthly price." },
      specs: { websites: num(m[3]), storageGB: num(m[4]), storageType: null, ramGB: null, vcpu: null, bandwidthGB: "unmetered", emailAccounts: num(m[5]) },
      features: ["email"],
      locations: ["BR"],
    });
  }
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/acl-vm-(\d+)vcpu-(\d+)gb a partir de R\$ ([\d,]+) (?:\/mês )?\d+ vCPU \d+GB RAM (\d+)GB SSD/g)) {
    plans.push({
      name: `VM ${m[1]} vCPU ${m[2]} GB`,
      category: "vps",
      currency: "BRL",
      url: VPS_URL,
      price: { ...termPrice({ total: brl(m[3]), months: 1 }), note: "Monthly starting price; the disk is shared with the operating system." },
      specs: { websites: null, storageGB: num(m[4]), storageType: "SSD", ramGB: num(m[2]), vcpu: num(m[1]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access", "ddos-protection"],
      locations: ["BR"],
    });
  }
  return plans;
}
