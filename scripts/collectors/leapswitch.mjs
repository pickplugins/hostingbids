import { fetchPage, toText, num, termPrice, dedicatedSpecs, uniqueNames } from "../lib/html.mjs";

// Bare-metal servers in INR, monthly, list price then sale price: "Single EPYC 9124 4th Gen · Genoa · 16C / 32T 128 GB
// DDR5 2×960 GB U.3 NVMe 25 TB /mo ₹60,618 ₹52,711.70 Buy Now". Leapswitch sells bare metal and GPU servers only.
// No renewal price is given.
const URL = "https://www.leapswitch.com/pricing";
const ROW = /((?:Single |Dual )?(?:EPYC|Intel Gold|Gold|Intel Xeon|Xeon|Ryzen|AMD Ryzen) [\w-]+) \d\w+ Gen · [\w ]+? · (\d+)C \/ (\d+)T (\d+) GB (?:DDR\d )?(.+?) (\d+) TB \/mo ₹([\d,]+) ₹([\d,.]+) Buy Now/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  const plans = [...text.matchAll(ROW)].map((m) => {
    const { specs, features } = dedicatedSpecs({ model: m[1], cores: m[2], threads: m[3], ram: m[4], disks: m[5], bandwidthGB: num(m[6]) * 1000 });
    return {
      name: m[1],
      category: "dedicated",
      currency: "INR",
      url: URL,
      price: { ...termPrice({ total: num(m[8]), months: 1, list: num(m[7]) }), renewalMonthly: null, note: "Monthly sale price; the page doesn't say what it renews at." },
      specs,
      features,
      locations: [],
    };
  });
  return uniqueNames(plans);
}
