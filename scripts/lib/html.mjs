// Shared helpers for the collectors: fetch a page, flatten it to text, and read
// schema.org offers. No dependencies, so the collector runs anywhere Node 20 does.

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export async function fetchPage(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Accept-Language": "en-US,en;q=0.9", Accept: "text/html" },
    redirect: "follow",
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

const ENTITIES = { "&amp;": "&", "&nbsp;": " ", "&#160;": " ", "&#x27;": "'", "&#39;": "'", "&quot;": '"', "&rsquo;": "'", "&bull;": "•" };

/** Visible text of a page on one line, scripts and styles removed. */
export function toText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[#\w]+;/g, (e) => ENTITIES[e] ?? " ")
    .replace(/\s+/g, " ");
}

/** Every Offer in the page's JSON-LD, with the name of the thing that holds it. */
export function ldOffers(html) {
  const offers = [];
  const walk = (node, context) => {
    if (Array.isArray(node)) return node.forEach((n) => walk(n, context));
    if (!node || typeof node !== "object") return;
    const types = [].concat(node["@type"] ?? []);
    if (types.includes("Offer")) {
      offers.push({ context, name: node.name ?? null, price: Number(node.price), currency: node.priceCurrency ?? null, description: node.description ?? null });
    }
    const next = node.name && !types.includes("Offer") ? node.name : context;
    for (const key of Object.keys(node)) walk(node[key], next);
  };
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      walk(JSON.parse(m[1]), null);
    } catch {
      /* a broken block on the page is not ours to fix */
    }
  }
  return offers;
}

export const num = (s) => (s == null ? null : Number(String(s).replace(/,/g, "")));

export const slug = (s) =>
  String(s)
    .toLowerCase()
    .replace(/\+/g, "-plus")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** GB from "512 MiB", "1 GiB", "2TB", "500 GB". */
export function toGB(value, unit) {
  const n = num(value);
  const u = String(unit).toUpperCase();
  if (u.startsWith("M")) return n / 1024;
  if (u.startsWith("T")) return n * 1000;
  return n;
}

/**
 * Specs and features from a plan card's text, for the many ways hosts word
 * them: "5 GB NVMe SSD Storage", "2GB NVMe Disk Space", "50 GB Traffic/month",
 * "RAM - 1 GB", "2 CPU Core Limit", "5 Addon Domains", "Single Domain Hosting".
 */
export function readSpecs(body) {
  const storage =
    body.match(/(\d+(?:\.\d+)?)\s?(MB|GB|TB)\s?(?:NVMe\s?)?(?:SSD\s?)?(?:NVMe\s?)?(?:Disk\s?)?(?:Space|Storage)/i) ??
    body.match(/(\d+(?:\.\d+)?)\s?(?:NVMe\s)?(MB|GB|TB) (?:NVMe\s?)?SSD/i) ??
    body.match(/(?:NVMe|SSD) Storage (\d+(?:\.\d+)?)\s?(MB|GB|TB)/i);
  const unlimitedStorage = /Unlimited (?:NVMe |SSD )*(?:Storage|Disk)/i.test(body);

  const bw = body.match(/(Unlimited|Unmetered|(\d[\d,]*(?:\.\d+)?)\s?(GB|TB))(?:\s?\/\s?(?:month|m))?\s(?:Managed\s)?(?:Monthly\s)?(?:Bandwidth|Traffic)/i);
  const ram = body.match(/(\d+(?:\.\d+)?)\s?(GB|MB) (?:Dedicated |Hosting |Managed )?(?:RAM|Physical Memory)/i) ?? body.match(/RAM\s?-\s?(\d+(?:\.\d+)?)\s?(GB|MB)/i);
  const cpu =
    body.match(/(?<![\d.])(\d+(?:\.\d+)?)\s?(?:x\s)?(?:Intel |AMD )?(?:vCPU|CPU Core|Core CPU|Core Hosting CPU)/i) ??
    body.match(/CPU\s?-\s?(\d+(?:\.\d+)?)\s?Core/i) ??
    body.match(/(?<![\d.])(\d+(?:\.\d+)?)\s?Core(?: &| \d+% CPU)/i);
  const email = body.match(/(Unlimited|\d+) E-?mail (?:Accounts?|Account\(s\)|ID)/i);

  let websites = null;
  const sites = body.match(/(\d+|Unlimited) (?:Websites?|Domains? Hosted|Websites? Hosting|Usable Domains?|Domains? Usable)\b/i);
  const addon = body.match(/(\d+|Unlimited) Addon Domains?/i);
  if (sites) websites = /unlimited/i.test(sites[1]) ? "unlimited" : Number(sites[1]);
  else if (/Single Domain/i.test(body)) websites = 1;
  else if (addon) websites = /unlimited/i.test(addon[1]) ? "unlimited" : Number(addon[1]) + 1; // the main domain plus add-ons

  const features = [];
  if (/SSL/i.test(body)) features.push("free-ssl");
  if (/Free Domain/i.test(body) && !/No Free Domain/i.test(body)) features.push("free-domain");
  if (/Daily[^.]{0,25}Backup|Nightly Backup|Backup[^.]{0,10}Daily/i.test(body)) features.push("daily-backups");
  else if (/Weekly[^.]{0,15}Backup/i.test(body)) features.push("weekly-backups");
  if (email || /Email/i.test(body)) features.push("email");
  if (/\bSSH\b|Terminal Supported|Shell Access/i.test(body) && !/No Shell|No SSH/i.test(body)) features.push("ssh");
  if (/Staging/i.test(body)) features.push("staging");
  if (/cPanel/i.test(body)) features.push("cpanel");
  if (/LiteSpeed/i.test(body)) features.push("litespeed");
  if (/CDN/.test(body)) features.push("cdn");

  return {
    specs: {
      websites,
      storageGB: storage ? toGB(storage[1], storage[2]) : null,
      storageType: storage || unlimitedStorage ? (/NVMe/i.test(storage?.[0] ?? body) ? "NVMe" : "SSD") : null,
      ramGB: ram ? toGB(ram[1], ram[2]) : null,
      vcpu: cpu ? Number(cpu[1]) : null,
      bandwidthGB: bw ? (/unlimited|unmetered/i.test(bw[1]) ? "unmetered" : toGB(bw[2], bw[3])) : null,
      emailAccounts: email ? (/unlimited/i.test(email[1]) ? "unlimited" : Number(email[1])) : null,
    },
    features,
  };
}

/** A monthly price plan record from a price for a whole billing term. */
export function termPrice({ total, months, renewalTotal = null, renewalMonths = months, list = null, note = null }) {
  const round = (n) => Math.round(n * 100) / 100;
  return {
    introMonthly: round(total / months),
    renewalMonthly: renewalTotal == null ? round(total / months) : round(renewalTotal / renewalMonths),
    termMonths: months,
    upfront: round(total),
    listMonthly: list,
    ...(note ? { note } : {}),
  };
}

/**
 * Specs for a VPS card whose numbers the collector read itself (tables and
 * "2 Core / 4 GB / 50 GB SSD" cards that readSpecs can't parse reliably).
 * Anything left out falls back to what readSpecs finds in `body`.
 */
export function vpsSpecs({ body = "", cpu, ram, storage, storageType, bandwidth }) {
  const read = readSpecs(body);
  const n = (v) => (v == null || v === "" ? null : Number(String(v).replace(/,/g, "")));
  const specs = {
    ...read.specs,
    websites: null,
    vcpu: n(cpu) ?? read.specs.vcpu,
    ramGB: n(ram) ?? read.specs.ramGB,
    storageGB: n(storage) ?? read.specs.storageGB,
    storageType: storageType ?? read.specs.storageType ?? (/NVMe/i.test(body) ? "NVMe" : /SSD/i.test(body) ? "SSD" : null),
    bandwidthGB: bandwidth ?? read.specs.bandwidthGB,
    emailAccounts: null,
  };
  // On VPS cards only these are about the server itself; SSL/CDN/email mentions are page chrome.
  const features = read.features.filter((f) => ["ssh", "cpanel", "daily-backups", "weekly-backups"].includes(f));
  if (/root access|full root|SSH/i.test(body) && !features.includes("ssh")) features.push("ssh");
  return { specs, features };
}

// Disks as dedicated-server pages write them: "2x500 GB SSD", "2 × 1.92 TB NVMe",
// "1 TB NVMe/SSD", "8x480GB SSD", "1720GB SAS3 SSD". Returns the total size.
export function readDisks(text) {
  const m = String(text ?? "").match(/(?:(\d+)\s*[x×]\s*)?(\d[\d.,]*)\s*(GB|TB)\b(.*)/i);
  if (!m) return { storageGB: null, storageType: null };
  const rest = m[4] ?? "";
  return {
    storageGB: Math.round((m[1] ? Number(m[1]) : 1) * toGB(m[2], m[3])),
    storageType: /NVMe/i.test(rest) ? "NVMe" : /SSD/i.test(rest) ? "SSD" : /HDD|SATA/i.test(rest) ? "HDD" : null,
  };
}

// A dedicated server's specs. `vcpu` holds threads when the page gives them,
// else cores, so it sorts alongside VPS vCPUs; `cpu` keeps what the page said.
export function dedicatedSpecs({ model, cores = null, threads = null, ram, disks, bandwidthGB = null }) {
  const n = (v) => (v == null || v === "" ? null : Number(String(v).replace(/,/g, "")));
  const c = n(cores);
  const t = n(threads);
  return {
    specs: {
      websites: null,
      ...readDisks(disks),
      ramGB: n(ram),
      vcpu: t ?? c,
      bandwidthGB,
      emailAccounts: null,
      cpu: { model: String(model).replace(/\s+/g, " ").replace(/^Intel Dual /, "Dual Intel ").trim(), cores: c, threads: t },
    },
    features: ["root-access"],
  };
}

// Dedicated plan names are CPU models, and a page can list one CPU with
// different RAM or disks: add the RAM (then the disk) to repeated names.
export function uniqueNames(plans) {
  const key = (p) => `${p.category}|${p.name}`;
  const counts = () => {
    const seen = new Map();
    for (const p of plans) seen.set(key(p), (seen.get(key(p)) ?? 0) + 1);
    return seen;
  };
  let seen = counts();
  for (const p of plans) if (seen.get(key(p)) > 1 && p.specs.ramGB) p.name += ` (${p.specs.ramGB} GB RAM)`;
  seen = counts();
  for (const p of plans) if (seen.get(key(p)) > 1 && p.specs.storageGB) p.name = p.name.replace(/\)$/, `, ${p.specs.storageGB} GB disk)`);
  return plans;
}

/**
 * Specs for a reseller plan. On these cards "Unlimited Domains" is about each client account, so
 * `websites` stays null; the number that matters is `accounts`, the client (cPanel, DirectAdmin...)
 * accounts the reseller can create. RAM and CPU are the per-account limits when the card gives them.
 */
export function resellerSpecs(body, accounts) {
  const { specs, features } = readSpecs(body);
  const m =
    body.match(/(\d+|Unlimited) (?:No\.\s)?(?:cPanel|DirectAdmin|Client|WHM)?\s?Accounts?(?:\(s\))?\b/i) ??
    body.match(/(\d+) (?:cPanel|cP)\b/i) ??
    body.match(/(?:cPanel|Client) accounts?: (\d+|Unlimited)/i);
  const found = accounts ?? m?.[1];
  if (/WHM|cPanel/i.test(body) && !features.includes("cpanel")) features.push("cpanel");
  return {
    specs: {
      ...specs,
      websites: null,
      accounts: found == null ? null : /unlimited/i.test(String(found)) ? "unlimited" : Number(found),
    },
    features,
  };
}

/** A Brazilian-format amount: "1.817,64" or "R$ 11,09" -> 1817.64, 11.09. */
export const brl = (s) => (s == null ? null : Number(String(s).replace(/[^\d,]/g, "").replace(",", ".")));

/** The first number in a string ("15 GB" → 15, "1,500 MB" → 1500), or null. */
export const firstNum = (s) => {
  const m = s == null ? null : String(s).match(/\d[\d,]*(?:\.\d+)?/);
  return m ? Number(m[0].replace(/,/g, "")) : null;
};
