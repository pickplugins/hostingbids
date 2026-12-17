// Renders a video page to an MP4: seeks every frame, screenshots it and pipes the frames to ffmpeg,
// then mixes in the soundtrack if there is one.
// Usage: node render.mjs [page.html] [out.mp4] [music.wav]
//   defaults: promo.html → hostingbids-promo.mp4 with music.wav
//   node render.mjs explainer.html hostingbids-explainer.mp4 explainer-music.wav
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const pageFile = process.argv[2] || "promo.html";
const out = process.argv[3] || here + "hostingbids-promo.mp4";
const musicFile = process.argv[4] || "music.wav";
const fps = 30;
const only = process.env.FRAMES?.split(",").map(Number); // e.g. FRAMES=2,6,20 writes stills instead

const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--allow-file-access-from-files", "--hide-scrollbars"] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(here + pageFile).href, { waitUntil: "load" });
await page.evaluate(() => window.ready);
const duration = await page.evaluate(() => window.DURATION);

if (only) {
  for (const t of only) { await page.evaluate((t) => window.seek(t), t); await page.screenshot({ path: `${here}still-${pageFile.replace(/\.html$/, "")}-${t}.jpg`, quality: 85, type: "jpeg" }); }
  await browser.close(); process.exit(0);
}

const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-",
  "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
const total = Math.round(duration * fps);
for (let f = 0; f < total; f++) {
  await page.evaluate((t) => window.seek(t), f / fps);
  const buf = await page.screenshot({ type: "png", optimizeForSpeed: true });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  if (f % 150 === 0) console.log(`frame ${f}/${total}`);
}
ff.stdin.end();
await new Promise((r) => ff.on("close", r));
await browser.close();
console.log("wrote", out);

// add the soundtrack (node music.mjs makes it), levelled to -16 LUFS
import fs from "node:fs";
const music = musicFile.includes(":") || musicFile.startsWith("/") ? musicFile : here + musicFile;
if (fs.existsSync(music)) {
  const tmp = out.replace(/\.mp4$/, ".video.mp4");
  fs.renameSync(out, tmp);
  const mux = spawn("ffmpeg", ["-y", "-loglevel", "error", "-i", tmp, "-i", music, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], { stdio: "inherit" });
  await new Promise((r) => mux.on("close", r));
  fs.unlinkSync(tmp);
  console.log("added music");
}
