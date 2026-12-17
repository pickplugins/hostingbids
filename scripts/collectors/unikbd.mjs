import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// The homepage has the hosting plans: "Premium Hosting Get powerful speedy hosting 20 GB SSD Storage cPanel Admin Panel
// 5 Email Accounts Secured & Powerful Server Starting at ৳10000 /year Activate". Yearly "starting at" prices.
const URL = "https://unikbd.com/";
const CARD = /(\w+ Hosting) Get [^৳]*?(\d+) GB SSD Storage ([^৳]*?)Starting at ৳([\d,]+) \/year/g;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(CARD)].map((m) => {
    const [, name, disk, body, yearly] = m;
    return {
      name,
      category: "shared",
      currency: "BDT",
      url: URL,
      price: { ...termPrice({ total: num(yearly), months: 12 }), renewalMonthly: null, note: '"Starting at" yearly price; the page doesn\'t say what it renews at.' },
      specs: {
        websites: null,
        storageGB: Number(disk),
        storageType: "SSD",
        ramGB: null,
        vcpu: null,
        bandwidthGB: null,
        emailAccounts: Number(body.match(/(\d+) Email Accounts/)?.[1]) || null,
      },
      features: ["free-ssl", ...(/cPanel/.test(body) ? ["cpanel"] : []), ...(/Email/.test(body) ? ["email"] : [])],
      locations: [],
    };
  });
}
