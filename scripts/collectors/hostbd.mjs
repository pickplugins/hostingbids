import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// "2GB cPanel Hosting ৳ 1,895 /Year Disk Space: 2GB NVMe Backup: Free Daily Backup Bandwidth: 50GB/mo Park Domain: 1
// Addon Domain: 5 Sub Domain: 10 Email Account: 50 ... SSH Access: Not Supported ... Order Now". Yearly prices; the page
// doesn't give a renewal price. The plain cPanel page (/Hosting/cPanel.html) lists the same plans at the same prices, so
// only the BDIX page is read.
const PAGES = [{ url: "https://host.bd/Hosting/BDIX_cPanel_Hosting.html", category: "bdix", prefix: "BDIX ", locations: ["BD"] }];
const CARD = /(\d+GB) cPanel Hosting ৳ ([\d,]+) \/Year (Disk Space: .*?) Order Now/g;

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const [, size, yearly, body] = m;
      const get = (label) => body.match(new RegExp(`${label}: (\\d+)`))?.[1];
      const features = ["free-ssl", "cpanel", "email"];
      if (/Free Daily Backup/.test(body)) features.push("daily-backups");
      if (/SSH Access: Supported/.test(body)) features.push("ssh");
      plans.push({
        name: `${page.prefix}cPanel ${size.replace("GB", " GB")}`,
        category: page.category,
        currency: "BDT",
        url: page.url,
        price: { ...termPrice({ total: num(yearly), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
        specs: {
          websites: get("Addon Domain") ? Number(get("Addon Domain")) + 1 : null,
          storageGB: Number(body.match(/Disk Space: (\d+)GB/)?.[1]) || null,
          storageType: /NVMe/.test(body) ? "NVMe" : "SSD",
          ramGB: null,
          vcpu: null,
          bandwidthGB: Number(body.match(/Bandwidth: (\d+)GB/)?.[1]) || null,
          emailAccounts: get("Email Account") ? Number(get("Email Account")) : null,
        },
        features,
        locations: page.locations,
      });
    }
  }
  return plans;
}
