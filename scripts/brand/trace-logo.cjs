// Traces the HostingBids logo PNG into an SVG: one potrace pass per colour layer.
// Usage: node trace.js <input.png> <out-logo.svg> <out-icon.svg>
const sharp = require("sharp");
const { Potrace } = require("potrace");
const fs = require("fs");

const [input, outLogo, outIcon] = process.argv.slice(2);

const ICON_MAX_X = 508; // the icon's blue ends at x=494 and the "h" starts at x=519
const SPARKS = { x0: 1380, x1: 1490, y0: 280, y1: 380 }; // the little yellow strokes by the gavel
const TAG = { x0: 335, x1: 530, y0: 400, y1: 605 };
const HOLE = { cx: 397, cy: 447, r: 13 }; // the tag's punch hole, a dark circle

function classify(r, g, b, x, y) {
  if (Math.min(r, g, b) > 215) return null; // background and white details (dots, $, separators)
  if (Math.hypot(x - HOLE.cx, y - HOLE.cy) <= HOLE.r) return "tagHole";
  const inTag = x >= TAG.x0 && x <= TAG.x1 && y >= TAG.y0 && y <= TAG.y1;
  if (r > 170 && b < 150 && r > g) {
    if (x >= SPARKS.x0 && x <= SPARKS.x1 && y >= SPARKS.y0 && y <= SPARKS.y1) return "sparks";
    return x < 560 ? "tag" : "bids";
  }
  if (g > 150 && r < 140 && g > b - 25) return "dots";
  if (b >= r) {
    if (x < ICON_MAX_X) {
      return g >= 105 ? "light" : "dark";
    }
    return "navy";
  }
  return null;
}

// Layers in paint order; `includes` widens a layer under the ones painted above it, so
// anti-aliased seams between neighbouring colours don't show the background.
const LAYERS = [
  { id: "dark", includes: ["dark", "light"], gradient: true },
  { id: "light", includes: ["light"], gradient: true },
  { id: "dots", includes: ["dots"] },
  { id: "tag", includes: ["tag"], gradient: true },
  { id: "tagHole", includes: ["tagHole"] },
  { id: "navy", includes: ["navy"] },
  { id: "bids", includes: ["bids"], gradient: true },
  { id: "sparks", includes: ["sparks"] },
];

function trace(buf) {
  return new Promise((resolve, reject) => {
    const p = new Potrace({ threshold: 128, turdSize: 12, optCurve: true, optTolerance: 0.25, alphaMax: 1 });
    p.loadImage(buf, (err) => {
      if (err) return reject(err);
      const tag = p.getPathTag("#000");
      resolve(tag.match(/ d="([^"]+)"/)[1]);
    });
  });
}

const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

(async () => {
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const cls = new Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      cls[y * W + x] = classify(data[i], data[i + 1], data[i + 2], x, y);
    }

  const out = [];
  for (const layer of LAYERS) {
    const mask = Buffer.alloc(W * H, 255);
    // colour statistics from the layer's own pixels (not the widened area)
    const px = [];
    for (let p = 0; p < W * H; p++) {
      if (layer.includes.includes(cls[p])) mask[p] = 0;
      if (cls[p] === layer.id) px.push(p);
    }
    if (!px.length) continue;
    // soften before tracing so potrace fits smooth curves instead of pixel steps
    const png = await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).blur(0.8).png().toBuffer();
    const d = await trace(png);

    const mean = (list) => {
      const s = [0, 0, 0];
      for (const p of list) for (let c = 0; c < 3; c++) s[c] += data[p * 3 + c];
      return s.map((v) => v / list.length);
    };
    // the hole is too small for a clean average (its edge pixels are orange); it is the lettering navy
    let fill = layer.id === "tagHole" ? "#081f65" : hex(mean(px));
    let def = "";
    if (layer.gradient) {
      // direction in which luminance changes most (least squares on x, y)
      let sx = 0, sy = 0, sl = 0;
      for (const p of px) { sx += p % W; sy += Math.floor(p / W); sl += data[p * 3] * 0.3 + data[p * 3 + 1] * 0.59 + data[p * 3 + 2] * 0.11; }
      const n = px.length, mx = sx / n, my = sy / n, ml = sl / n;
      let cxx = 0, cyy = 0, cxy = 0, cxl = 0, cyl = 0;
      for (const p of px) {
        const dx = (p % W) - mx, dy = Math.floor(p / W) - my;
        const l = data[p * 3] * 0.3 + data[p * 3 + 1] * 0.59 + data[p * 3 + 2] * 0.11 - ml;
        cxx += dx * dx; cyy += dy * dy; cxy += dx * dy; cxl += dx * l; cyl += dy * l;
      }
      const det = cxx * cyy - cxy * cxy;
      let gx = (cxl * cyy - cyl * cxy) / det, gy = (cyl * cxx - cxl * cxy) / det;
      const len = Math.hypot(gx, gy) || 1;
      gx /= len; gy /= len;
      const proj = px.map((p) => ({ p, t: ((p % W) - mx) * gx + (Math.floor(p / W) - my) * gy })).sort((a, b) => a.t - b.t);
      const k = Math.max(1, Math.floor(proj.length * 0.08));
      const lo = mean(proj.slice(0, k).map((o) => o.p)), hi = mean(proj.slice(-k).map((o) => o.p));
      const t0 = proj[0].t, t1 = proj[proj.length - 1].t;
      const id = `g-${layer.id}`;
      def = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${(mx + gx * t0).toFixed(1)}" y1="${(my + gy * t0).toFixed(1)}" x2="${(mx + gx * t1).toFixed(1)}" y2="${(my + gy * t1).toFixed(1)}"><stop offset="0" stop-color="${hex(lo)}"/><stop offset="1" stop-color="${hex(hi)}"/></linearGradient>`;
      fill = `url(#${id})`;
    }
    out.push({ id: layer.id, d, fill, def, icon: !["navy", "bids", "sparks"].includes(layer.id) });
    console.log(layer.id, px.length, "px", fill, d.length, "chars");
  }

  // bounds of everything drawn, with a little padding
  let x0 = W, y0 = H, x1 = 0, y1 = 0, ix1 = 0;
  for (let p = 0; p < W * H; p++) if (cls[p]) {
    const x = p % W, y = Math.floor(p / W);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    if (["dark", "light", "dots", "tag", "tagHole"].includes(cls[p])) ix1 = Math.max(ix1, x);
  }
  const pad = 6;
  const svg = (layers, vx0, vy0, vx1, vy1) => {
    const w = vx1 - vx0 + 2 * pad, h = vy1 - vy0 + 2 * pad;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx0 - pad} ${vy0 - pad} ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="HostingBids">` +
      `<defs>${layers.map((l) => l.def).join("")}</defs>` +
      layers.map((l) => `<path fill="${l.fill}" fill-rule="evenodd" d="${l.d}"/>`).join("") + "</svg>\n";
  };
  fs.writeFileSync(outLogo, svg(out, x0, y0, x1, y1));
  // icon: square around the server/tag mark
  const iw = ix1 - x0, ih = y1 - y0, side = Math.max(iw, ih);
  const icx0 = x0 - (side - iw) / 2, icy0 = y0 - (side - ih) / 2;
  fs.writeFileSync(outIcon, svg(out.filter((l) => l.icon), Math.round(icx0), Math.round(icy0), Math.round(icx0 + side), Math.round(icy0 + side)));
  console.log("logo", fs.statSync(outLogo).size, "bytes; icon", fs.statSync(outIcon).size, "bytes");
})();
