import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// PKR (Host Pakistan). The shared hosting table is yearly: "Bronze Silver Gold Price Rs.4499 Rs.5499 Rs.7499 Disk Space 1 GB 5 GB
// Unlimited Bandwidth 8 GB 40 GB Unlimited Free Domain Yes Yes Yes Hosted Domains 1 1 Unlimited ...". The site's VPS and dedicated
// tables (128 MB RAM VPS, 2012-era Xeons) look long out of date, so they aren't collected.
const URL = "https://www.host.com.pk/hosting";
const val = (v) => (/unlimited/i.test(v) ? "unlimited" : num(v));

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const m = text.match(/Bronze Silver Gold Price Rs\.(\d+) Rs\.(\d+) Rs\.(\d+) Disk Space (\S+(?: GB)?) (\S+(?: GB)?) (\S+(?: GB)?) Bandwidth (\S+(?: GB)?) (\S+(?: GB)?) (\S+(?: GB)?) Free Domain \w+ \w+ \w+ Hosted Domains (\w+) (\w+) (\w+)/);
  if (!m) return [];
  return ["Bronze", "Silver", "Gold"].map((name, i) => {
    const disk = val(m[4 + i].replace(" GB", ""));
    const bw = val(m[7 + i].replace(" GB", ""));
    return {
      name,
      category: "shared",
      currency: "PKR",
      url: URL,
      price: { ...termPrice({ total: num(m[1 + i]), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
      specs: { websites: val(m[10 + i]), storageGB: disk === "unlimited" ? null : disk, storageType: null, ramGB: null, vcpu: null, bandwidthGB: bw === "unlimited" ? "unmetered" : bw, emailAccounts: "unlimited" },
      features: ["free-domain", "email"],
      locations: ["US"],
    };
  });
}
