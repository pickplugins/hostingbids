import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// BRL, monthly, São Paulo. VPS: "VPS Value R$ 69 ,90/mês 2 vCPUs 6 GB memória RAM 50 GB SSD NVMe Data Center SP/BR". Dedicated:
// "Servidor Dedicado A1 ... Processador (Dual) 2x Xeon E5-2650v2 CPU 16 Cores, 32 Threads, 2.6GHz Memória RAM 64GB DDR3 Disco /
// Storage 1x 400GB SSD ... R$ 1190 ,00/mês Sem fidelidade".
const VPS_URL = "https://qnax.com.br/servidor-vps";
const DEDICATED_URL = "https://qnax.com.br/servidor-dedicado";

export default async function collect() {
  const plans = [];
  const vps = toText(await fetchPage(VPS_URL));
  for (const m of vps.matchAll(/(VPS [A-Z][a-z]+) R\$ (\d+) ,(\d+)\/mês (\d+) vCPUs (\d+) GB memória RAM (\d+) GB SSD NVMe/g)) {
    plans.push({
      name: m[1],
      category: "vps",
      currency: "BRL",
      url: VPS_URL,
      price: { ...termPrice({ total: Number(`${m[2]}.${m[3]}`), months: 1 }), note: "Monthly price; up to 1 Gbps." },
      specs: { websites: null, storageGB: num(m[6]), storageType: "NVMe", ramGB: num(m[5]), vcpu: num(m[4]), bandwidthGB: null, emailAccounts: null },
      features: ["ssh", "root-access", "ddos-protection"],
      locations: ["BR"],
    });
  }
  const dedicated = toText(await fetchPage(DEDICATED_URL));
  for (const m of dedicated.matchAll(/Servidor Dedicado ([A-Z]\d) .{0,120}?Processador \(Dual\) (2x Xeon [\w -]+?) CPU (\d+) Cores, (\d+) Threads, [\d.]+GHz Memória RAM (\d+)GB DDR\d Disco \/ Storage (.{0,80}?) Acesso Root.{0,120}?R\$ (\d+) ,00\/mês/g)) {
    const disks = [...m[6].matchAll(/(\d+)x (\d+)(GB|TB) (SSD|NVMe)/g)];
    const { specs, features } = dedicatedSpecs({ model: m[2], cores: Number(m[3]), threads: Number(m[4]), ram: m[5], disks: disks[0] ? `${disks[0][1]}x ${disks[0][2]}${disks[0][3]} ${disks[0][4]}` : "", bandwidthGB: "unmetered" });
    specs.storageGB = disks.reduce((t, d) => t + Number(d[1]) * Number(d[2]) * (d[3] === "TB" ? 1000 : 1), 0) || specs.storageGB;
    if (disks.some((d) => d[4] === "NVMe")) specs.storageType = "NVMe";
    plans.push({
      name: `${m[1]} ${m[2]}`,
      category: "dedicated",
      currency: "BRL",
      url: DEDICATED_URL,
      price: { ...termPrice({ total: num(m[7]), months: 1 }), note: `Monthly price, no contract; disks: ${m[6].replace(/·/g, "").trim()}.` },
      specs,
      features,
      locations: ["BR"],
    });
  }
  return plans;
}
