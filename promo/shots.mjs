// Takes 1920×1080 screenshots of the running site for the promo video.
// Usage: node shots.mjs [baseUrl]   (default http://localhost:3200)
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const base = process.argv[2] || "http://localhost:3200";
import { fileURLToPath } from "node:url";
const out = fileURLToPath(new URL("./shots/", import.meta.url));
fs.mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: ["--hide-scrollbars"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

async function shot(name, path, { full = false, before } = {}) {
  await page.goto(base + path, { waitUntil: "networkidle0" });
  if (before) await before();
  // hide the Next dev badge and the compare tray so screenshots are clean
  await page.addStyleTag({ content: "nextjs-portal{display:none!important} [data-promo-hide]{display:none!important}" });
  await new Promise((r) => setTimeout(r, 600));
  await page.screenshot({ path: out + name + ".png", fullPage: full });
  console.log("saved", name);
}

await page.goto(base + "/", { waitUntil: "networkidle0" });
await page.evaluate(() => { localStorage.removeItem("hostingpicker:compare"); localStorage.setItem("hostingpicker:currency", "USD"); });

await shot("home", "/");
await shot("home-full", "/", { full: true });
await shot("list", "/hosting?per=50", { full: true });
await shot("plan", "/plans/hostinger-shared-premium");
await shot("compare", "/compare?plans=" + process.env.COMPARE_IDS, { full: true });
await page.evaluate(() => localStorage.removeItem("hostingpicker:compare"));
await shot("bdix", "/hosting?type=bdix&per=50");
await page.evaluate(() => localStorage.setItem("hostingpicker:currency", "BDT"));
await shot("bdix-bdt", "/hosting?type=bdix&per=50");
await page.evaluate(() => localStorage.setItem("hostingpicker:currency", "USD"));
await browser.close();
