import { dedicatedSpecs, fetchPage, num, termPrice, toText } from "../lib/html.mjs";

// USD. Bare-metal cloud (formerly Maxihost, São Paulo) with servers in several countries; the pricing page lists Metal plans with
// an hourly and monthly "Starting At" price: "Plan m4.metal.small CPU AMD 4244P 6 Cores @ 3.8 GHz RAM 48 GB Storage 2 x 960 GB NVME
// Network 20 TB free out / ∞ in 2 x 10 Gbps Locations + 7 Starting At $0.41/hr $296/mo". Which sites each plan is in isn't in the
// HTML. GPU plans aren't collected.
const URL_ = "https://www.latitude.sh/pricing";

export default async function collect() {
  const text = toText(await fetchPage(URL_));
  return [...text.matchAll(/Plan ([a-z0-9]+\.metal\.[a-z]+) CPU (AMD [\w ]+?) (\d+) Cores @ [\d.]+ GHz RAM (\d+) GB Storage (.+?) Network (\d+) TB free out .{0,60}?Starting At \$[\d.]+\/hr \$([\d,]+)\/mo/g)].map((m) => {
    const disks = [...m[5].matchAll(/(\d+) x ([\d.]+) ?(GB|TB)? NVME/g)];
    const { specs, features } = dedicatedSpecs({ model: m[2], cores: Number(m[3]), ram: m[4], disks: "1x 1GB NVMe", bandwidthGB: num(m[6]) * 1000 });
    specs.storageGB = Math.round(disks.reduce((t, d) => t + Number(d[1]) * Number(d[2]) * (d[3] === "TB" ? 1000 : 1), 0));
    specs.storageType = "NVMe";
    return {
      name: m[1],
      category: "dedicated",
      currency: "USD",
      url: URL_,
      price: { ...termPrice({ total: num(m[7]), months: 1 }), note: `Starting monthly price (also billed hourly); storage ${m[5]}; 20 TB egress included.` },
      specs,
      features: [...features, "hourly-billing"],
      locations: [],
    };
  });
}
