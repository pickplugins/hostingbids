import { fetchPage, toText, num, termPrice } from "../lib/html.mjs";

// Yearly single-domain cPanel plans in INR: "SLH-1 PLAN ₹ 299 /Year --> $ 7 /Year $ 8/Yearly Save 20% Now 500MB Space
// 5,000MB Bandwidth Space cPanel Account ... Free Daily R1SOFT Backups ... Unlimited Email account ... Order Now".
// No renewal price is given.
const URL = "https://agmwebhosting.com/StartUp-Linux-Hosting.php";
const CARD = /(SLH-\d+) Plan ₹ ([\d,]+) \/Year .*? Now ([\d,]+)MB Space ([\d,]+)MB Bandwidth (.*?) Order Now/gi;

export default async function collect() {
  const text = toText(await fetchPage(URL));
  return [...text.matchAll(CARD)].map((m) => ({
    name: `Startup ${m[1].toUpperCase()}`,
    category: "shared",
    currency: "INR",
    url: URL,
    price: { ...termPrice({ total: num(m[2]), months: 12 }), renewalMonthly: null, note: "Yearly price; the page doesn't say what it renews at." },
    specs: { websites: 1, storageGB: num(m[3]) / 1000, storageType: null, ramGB: null, vcpu: null, bandwidthGB: num(m[4]) / 1000, emailAccounts: /Unlimited Email/i.test(m[5]) ? "unlimited" : null },
    features: ["email", "cpanel", "daily-backups"],
    locations: ["IN"],
  }));
}
