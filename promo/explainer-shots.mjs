// Screenshots for the explainer video, plus the position of the elements it highlights
// (written to shots/explainer-rects.js as window.RECTS, in screenshot pixels).
// Usage: node explainer-shots.mjs [baseUrl]   (default http://localhost:3200)
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const base = process.argv[2] || "http://localhost:3200";
const out = fileURLToPath(new URL("./shots/", import.meta.url));
fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--hide-scrollbars"] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
const rects = {};

// Competitor brands stay out of the video: every provider name becomes "Host A", "Host B", …
// (A, B and C match the price cards in explainer.html: the $2.99, $1.99 and ৳396 plans), and
// provider logos become plain tiles.
const hosting = JSON.parse(fs.readFileSync(fileURLToPath(new URL("../data/hosting.json", import.meta.url)), "utf8"));
const first = ["Hostinger", "DreamHost", "ExonHost"];
const names = [...first, ...hosting.providers.map((p) => p.name).filter((n) => !first.includes(n))];
const letter = (i) => (i < 26 ? "" : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
const ALIASES = Object.fromEntries(names.map((n, i) => [n, "Host " + letter(i)]));
async function anonymize() {
  const left = await page.evaluate((aliases) => {
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\const rects = {};");
    const keys = Object.keys(aliases).sort((a, b) => b.length - a.length);
    const re = new RegExp("(?<![\\w])(" + keys.map(esc).join("|") + ")(?![\\w])", "g");
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) if (re.test(n.textContent)) { re.lastIndex = 0; n.textContent = n.textContent.replace(re, (m) => aliases[m]); }
    // provider logos: favicon tiles (white, with an <img>) and letter tiles (one character)
    for (const el of document.querySelectorAll("span[aria-hidden]")) {
      const fav = el.classList.contains("bg-white") && el.querySelector("img");
      const tile = el.className.includes("from-accent") && el.textContent.trim().length === 1;
      if (fav || tile) { el.innerHTML = ""; el.className = el.className.replace(/bg-white|bg-gradient-to-br|from-accent|to-accent-2|ring-1|ring-line|ring-inset/g, ""); el.style.background = "#31384c"; }
    }
    // anything left that still names a provider (for the check below)
    const text = document.body.innerText;
    return keys.filter((k) => new RegExp("(?<![\\w])" + esc(k) + "(?![\\w])").test(text));
  }, ALIASES);
  if (left.length) throw new Error("provider names still on the page: " + left.join(", "));
}

// rect of the element containing `text`, walked up to the nearest ancestor matching `up`
// (a CSS selector) or, with a number, to the first ancestor at least that tall
async function rect(name, text, up) {
  rects[name] = await page.evaluate((text, up) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let el = null;
    while (walker.nextNode()) if (walker.currentNode.textContent.trim() === text) { el = walker.currentNode.parentElement; break; }
    if (!el) return null;
    if (typeof up === "string") el = el.closest(up) || el;
    else if (typeof up === "number") while (el.parentElement && el.getBoundingClientRect().height < up) el = el.parentElement;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  }, text, up);
  if (!rects[name]) throw new Error("not found: " + text);
}
async function go(path) {
  await page.goto(base + path, { waitUntil: "networkidle0" });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await new Promise((r) => setTimeout(r, 600));
  if (path !== "/") await anonymize();
}

await go("/");
await page.evaluate(() => { localStorage.removeItem("hostingpicker:compare"); localStorage.setItem("hostingpicker:currency", "USD"); });

await go("/hosting?type=shared&per=25");
await rect("filters", "Server location", 700);
await page.screenshot({ path: out + "e-list.png" });

await go("/plans/dreamhost-shared-web-hosting-launch");
await rect("prices", "Renews at", 0);
rects.prices = await page.evaluate(() => { // the row holding the three price cards
  const el = [...document.querySelectorAll("*")].find((e) => e.textContent.trim().startsWith("Intro price") && e.children.length === 0);
  let row = el; while (row && row.getBoundingClientRect().width < 900) row = row.parentElement;
  const r = row.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
});
await rect("cost", "Cost over time", ".card");
rects.visit = await page.evaluate(() => { // the "See this plan on …" button
  const r = document.querySelector("a.btn-primary[target=_blank]").getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
});
await page.screenshot({ path: out + "e-plan.png", fullPage: true });

await go("/compare?plans=hostinger-shared-premium,dreamhost-shared-web-hosting-launch,exonhost-shared-standard");
await rect("chart", "What you would pay", ".card");
await rect("total3", "Total over 3 years", "tr");
await page.screenshot({ path: out + "e-compare.png", fullPage: true });
await page.evaluate(() => localStorage.removeItem("hostingpicker:compare"));

fs.writeFileSync(out + "explainer-rects.js", "window.RECTS = " + JSON.stringify(rects, null, 1) + ";\n");
console.log(rects);
await browser.close();
