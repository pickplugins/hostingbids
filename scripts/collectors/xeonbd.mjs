import { fetchPage, toText, num, readSpecs, termPrice, vpsSpecs, dedicatedSpecs, uniqueNames, resellerSpecs } from "../lib/html.mjs";

// "Enterprise BASIC 1 Month - TK 720 3 Month - TK 1950 6 Month - TK 3740
//  12 Month - TK 6760 5 GB SSD Space 50 GB Traffic/month ... BD/SG/USA/EU Data Center ... ৳720 /mo"
const URL = "https://www.xeonbd.com/linux-shared/professional-web-hosting/";
const PLAN = /\b(Enterprise|Corporate) ([A-Z][A-Z+]+) 1 Month - TK ([\d,]+)[^৳]*?12 Month - TK ([\d,]+)([^৳]*)৳/g;

async function collectHosting() {
  const text = toText(await fetchPage(URL));
  const plans = [];

  for (const m of text.matchAll(PLAN)) {
    const { specs, features } = readSpecs(m[5]);
    const dc = m[5].match(/([A-Z/]+) Data Center/)?.[1] ?? "";
    const locations = [["BD", "BD"], ["SG", "SG"], ["USA", "US"]].filter(([k]) => dc.split("/").includes(k)).map(([, v]) => v);

    plans.push({
      name: `${m[1]} ${m[2][0]}${m[2].slice(1).toLowerCase()}`,
      category: "shared",
      currency: "BDT",
      url: URL,
      price: termPrice({ total: num(m[4]), months: 12, list: num(m[3]) }),
      specs,
      features,
      locations: locations.length ? locations : null,
    });
  }

  return plans;
}

// VPS: "U-VPS LITE 1 Month - TK 799 3 Month - TK 2,397 6 Month - TK 4,794 12 Month - TK 9,588
//  1 vCPU 15 GB SSD Space 1 GB RAM OpenVZ ... 1 TB Traffic/month ... Bangladesh Data Center ... ৳799 /mo"
const VPS_PAGES = ["https://xeonbd.com/bdix-vps", "https://www.xeonbd.com/vps/unmanaged-vps/"];
const VPS_PLAN = /([A-Za-z][\w-]*(?: [\w-]+){0,2}) 1 Month - TK ([\d,]+) 3 Month - TK [\d,]+ 6 Month - TK [\d,]+ 12 Month - TK ([\d,]+) ([^৳]*?)৳/g;

async function collectVps() {
  const plans = [];
  const seen = new Set();
  for (const url of VPS_PAGES) {
    const text = toText(await fetchPage(url));
    for (const v of text.matchAll(VPS_PLAN)) {
      const body = v[4];
      const name = v[1].replace(/^(?:(?:Servers|Server|mo|month|Plans|VPS Plans)\s+)+/, "");
      if (!/vCPU/.test(body) || seen.has(name)) continue;
      if (/Windows OS/i.test(body) && !/Linux/i.test(body)) continue; // Windows-only plans
      seen.add(name);
      const tb = body.match(/(\d+(?:\.\d+)?) ?TB Traffic/i);
      const { specs, features } = vpsSpecs({ body, bandwidth: tb ? Number(tb[1]) * 1000 : undefined });
      const usa = /Bangladesh\/USA Data Center/i.test(body);
      plans.push({
        name: /VPS|vps/.test(name) ? name : "VPS " + name,
        category: "vps",
        currency: "BDT",
        url,
        price: termPrice({ total: num(v[3]), months: 12, list: num(v[2]) }),
        specs,
        features,
        locations: usa ? ["BD", "US"] : ["BD"],
      });
    }
  }
  return plans;
}

// Dedicated: https://www.xeonbd.com/hosting-dedicated-server/ cards read
// "Single Xeon 16 Core @ 2.60 GHz E5-2650v2 1 x Intel Xeon E5-2650v2 1 x 1 TB SSD
//  16 GB DDR3 ECC RAM 10 TB Traffic/month ... Bangladesh Data Center ... ৳11,000 /mo".
// The page's "Core" counts are each CPU's thread count (E5-2650v2 "16 Core" = 8 cores / 16 threads), so they are stored as threads.
const DEDICATED_URL = "https://www.xeonbd.com/hosting-dedicated-server/";
const DEDICATED_CARD =
  /\b(Single|Dual) Xeon (\d+) Core (?:@ [\d.]+ GHz |- [\w -]+? )?(E\d-\d{4}v\d) \d x Intel Xeon \S+ (\d x [\d.]+ ?[GT]B \w+)[^৳]*? (\d+) GB DDR\d[^৳]*? (\d+) TB Traffic[^৳]*?৳([\d,]+) \/mo/g;

async function collectDedicated() {
  const text = toText(await fetchPage(DEDICATED_URL));
  const plans = [];
  for (const m of text.matchAll(DEDICATED_CARD)) {
    const model = `${m[1] === "Dual" ? "Dual " : ""}Intel Xeon ${m[3]}`;
    const { specs, features } = dedicatedSpecs({ model, threads: m[2], ram: m[5], disks: m[4], bandwidthGB: Number(m[6]) * 1000 });
    plans.push({
      name: model.replace("Intel ", ""),
      category: "dedicated",
      currency: "BDT",
      url: DEDICATED_URL,
      price: termPrice({ total: num(m[7]), months: 1, note: "Monthly price, self-managed. The page lists thread counts as cores." }),
      specs,
      features,
      locations: ["BD"],
    });
  }
  return uniqueNames(plans);
}

// Reseller: https://www.xeonbd.com/reseller-hosting/linux-reseller-hosting/ cards read
// "RESELLER BASIC 1 Month - TK 2,806 3 Month - TK 8,062 6 Month - TK 15,422 12 Month - TK 28,031
// 20 No. cPanel Account 20 GB SSD Space ... BD/USA Data Center ... ৳2,806 /mo" (also "DA RESSELER 3"
// DirectAdmin plans in a Bangladesh data centre). The 12-month price is recorded.
const RESELLER_URL = "https://www.xeonbd.com/reseller-hosting/linux-reseller-hosting/";
const RESELLER = /\b((?:DA RESSELER|RESELLER) [A-Z0-9+]+) 1 Month - TK ([\d,]+) .*? 12 Month - TK ([\d,]+) (.*?)৳/g;

async function collectReseller() {
  const text = toText(await fetchPage(RESELLER_URL));
  return [...text.matchAll(RESELLER)].map((m) => {
    const [, raw, monthly, yearly, body] = m;
    const name = raw.replace(/^DA RESSELER/, "DirectAdmin Reseller").replace(/^RESELLER/, "Reseller").replace(/\b([A-Z])([A-Z]+)\b/g, (_, a, b) => a + b.toLowerCase()).replace("Directadmin", "DirectAdmin");
    const { specs, features } = resellerSpecs(body);
    if (/^DirectAdmin/.test(name)) features.push("directadmin");
    return {
      name,
      category: "reseller",
      currency: "BDT",
      url: RESELLER_URL,
      price: termPrice({ total: num(yearly), months: 12, list: num(monthly) }),
      specs,
      features,
      locations: /BD\/USA Data Center/.test(body) ? ["BD", "US"] : /Bangladesh Data Center/.test(body) ? ["BD"] : [],
    };
  });
}

export default async function collect() {
  return [...(await collectHosting()), ...(await collectVps()), ...(await collectDedicated()), ...(await collectReseller())];
}
