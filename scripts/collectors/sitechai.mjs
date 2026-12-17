import { fetchPage, toText, num, readSpecs, resellerSpecs, vpsSpecs } from "../lib/html.mjs";

// Cards in USD, monthly billing (the page's default): "10 GB Hosting For a Small Business Regular price: $3.99 Save 50 %
// $1.99 /mo Billed monthly . Renews at $1.99 / mo Choose 10 GB 2 Core CPU 2 GB RAM ... Locations: Bangladesh USA
// Germany". VPS cards are named "BDIX Gold KVM VPS"; reseller cards "100 GB Reseller Hosting".
const PAGES = [
  { url: "https://sitechai.com/web-hosting", category: "shared" },
  { url: "https://sitechai.com/bdix-hosting", category: "bdix" },
  { url: "https://sitechai.com/bdix-vps", category: "vps" },
  { url: "https://sitechai.com/reseller-hosting", category: "reseller" },
];
const NAME = String.raw`(\d+ GB (?:BDIX )?(?:Reseller )?Hosting|BDIX \w+ KVM VPS)`;
const CARD = new RegExp(String.raw`${NAME} For [^$]*?(?:Regular price: \$([\d.]+) Save \d+ % )?\$([\d.]+) \/mo Billed monthly \. Renews at \$([\d.]+) \/ mo Choose (.*?)(?= (?:Recommended )?${NAME} For |$)`, "g");
const COUNTRIES = { Bangladesh: "BD", USA: "US", Germany: "DE", Singapore: "SG" };

export default async function collect() {
  const plans = [];
  for (const page of PAGES) {
    const text = toText(await fetchPage(page.url));
    for (const m of text.matchAll(CARD)) {
      const [, name, regular, intro, renewal, raw] = m;
      const body = raw.split(/ (?:Frequently|FAQ|Why |Compare )/)[0]
        .replace(/(\d+) (?:vCPU )?Core(?: CPU)?/, "$1 CPU Core")
        .replace(/(\d+) ?GB RAM/, "$1 GB RAM")
        .replace(/(\d+) GB (NVMe )?SSD/, "$1 GB $2SSD Storage")
        .replace(/(\d+) GB NVMe KVM/, "$1 GB NVMe Storage KVM");
      const where = body.match(/Locations: ((?:Bangladesh|USA|Germany|Singapore)(?: (?:Bangladesh|USA|Germany|Singapore))*)/)?.[1];
      const spec = page.category === "vps" ? vpsSpecs({ body }) : page.category === "reseller" ? resellerSpecs(body) : readSpecs(body);
      plans.push({
        name: page.category === "bdix" && !/BDIX/.test(name) ? `BDIX ${name}` : name,
        category: page.category,
        currency: "USD",
        url: page.url,
        price: { introMonthly: num(intro), renewalMonthly: num(renewal), termMonths: 1, upfront: num(intro), listMonthly: regular ? num(regular) : null },
        specs: spec.specs,
        features: page.category === "vps" ? spec.features : [...new Set([...spec.features, "cpanel", "litespeed"])],
        locations: where ? where.split(" ").map((c) => COUNTRIES[c]) : page.category === "bdix" || page.category === "vps" ? ["BD"] : [],
      });
    }
  }
  return plans;
}
