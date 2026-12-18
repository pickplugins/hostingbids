#!/usr/bin/env node
// Collects hosting prices and writes data/hosting.json + data/history.json.
//
//   npm run collect                 every provider
//   npm run collect -- hostinger    only the named ones
//
// A provider whose collector fails, or returns nothing, keeps the plans from the
// previous run, marked stale, so one broken page never empties the archive.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { slug } from "./lib/html.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataFile = (name) => path.join(root, "data", name);

async function readJson(name, fallback) {
  try {
    return JSON.parse(await readFile(dataFile(name), "utf8"));
  } catch {
    return fallback;
  }
}

const providers = await readJson("providers.json", []);
const manual = await readJson("manual-plans.json", { plans: [] });
const previous = await readJson("hosting.json", { providers: [], plans: [] });
const history = await readJson("history.json", {});

const only = process.argv.slice(2);
const now = new Date().toISOString();
const plans = [];
const status = [];

for (const provider of providers) {
  const old = previous.plans.filter((p) => p.providerId === provider.id && p.source.method === "auto");
  const oldStatus = previous.providers.find((p) => p.id === provider.id)?.status;

  if (!provider.collector) {
    status.push({ id: provider.id, status: { method: "manual", ok: true, fetchedAt: null, error: null } });
    continue;
  }

  if (only.length && !only.includes(provider.id)) {
    plans.push(...old);
    status.push({ id: provider.id, status: oldStatus ?? { method: "auto", ok: false, fetchedAt: null, error: "not collected yet" } });
    continue;
  }

  try {
    const { default: collect } = await import(`./collectors/${provider.collector}.mjs`);
    const found = await collect();
    if (!found.length) throw new Error("page loaded but no plans were recognised (layout may have changed)");
    // A name this long means a pattern ran across several cards; its page route would also be too long a file name to build.
    const runaway = found.find((p) => String(p.name).length > 100);
    const nonNumeric = found.find((p) => ["storageGB", "ramGB", "vcpu"].some((k) => p.specs?.[k] != null && (typeof p.specs[k] !== "number" || Number.isNaN(p.specs[k]))));
    if (nonNumeric) throw new Error(`"${nonNumeric.name}" has a non-numeric storageGB/ramGB/vcpu; the pages format these as numbers (leave unlimited as null)`);
    const keys = found.map((p) => `${slug(p.category)}-${slug(p.name)}`);
    const dup = keys.find((k, i) => keys.indexOf(k) !== i);
    if (dup) throw new Error(`two plans share the id "${provider.id}-${dup}"; the page may list a card twice`);
    if (runaway) throw new Error(`plan name over 100 characters, a pattern likely ran across cards: "${String(runaway.name).slice(0, 80)}…"`);

    for (const plan of found) {
      plans.push({
        id: `${provider.id}-${slug(plan.category)}-${slug(plan.name)}`,
        providerId: provider.id,
        currency: "USD",
        ...plan,
        source: { method: "auto", collector: provider.collector, checkedAt: now, stale: false },
      });
    }
    status.push({ id: provider.id, status: { method: "auto", ok: true, fetchedAt: now, error: null } });
    console.log(`✓ ${provider.name}: ${found.length} plans`);
  } catch (err) {
    plans.push(...old.map((p) => ({ ...p, source: { ...p.source, stale: true } })));
    status.push({
      id: provider.id,
      status: { method: "auto", ok: false, fetchedAt: oldStatus?.fetchedAt ?? null, error: String(err.message ?? err) },
    });
    console.warn(`✗ ${provider.name}: ${err.message ?? err}${old.length ? ` (kept ${old.length} plans from the last run)` : ""}`);
  }
}

/* A provider collected fresh this run doesn't need its hand-entered copy. */
const freshProviders = new Set(status.filter((s) => s.status.ok && s.status.method === "auto").map((s) => s.id));
for (const plan of manual.plans ?? []) {
  if (!providers.some((p) => p.id === plan.providerId)) {
    console.warn(`! manual plan "${plan.name}" names unknown provider "${plan.providerId}", skipped`);
    continue;
  }
  const id = `${plan.providerId}-${slug(plan.category)}-${slug(plan.name)}`;
  if (freshProviders.has(plan.providerId) || plans.some((p) => p.id === id)) continue;
  plans.push({
    id,
    currency: "USD",
    ...plan,
    source: { method: "manual", collector: null, checkedAt: plan.checkedAt ?? null, stale: false },
  });
}

/* History: one point per plan per day, added only when the price moved. */
const today = now.slice(0, 10);
for (const plan of plans) {
  if (plan.source.stale) continue;
  const points = (history[plan.id] ??= []);
  const last = points.at(-1);
  const point = { date: today, intro: plan.price.introMonthly, renewal: plan.price.renewalMonthly };
  if (!last) points.push(point);
  else if (last.intro !== point.intro || last.renewal !== point.renewal) {
    if (last.date === today) points[points.length - 1] = point;
    else points.push(point);
  }
}

/*
 * Exchange rates, units per 1 USD, so plans priced in different currencies
 * can be compared. Kept from the last run if the rate service is down.
 */
const currencies = [...new Set(["USD", "BDT", ...plans.map((p) => p.currency)])];
let rates = previous.rates ?? null;
try {
  const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(20000) });
  const body = await res.json();
  if (body.result !== "success") throw new Error(body["error-type"] ?? "no rates");
  rates = { date: new Date(body.time_last_update_unix * 1000).toISOString().slice(0, 10), source: "open.er-api.com", perUSD: {} };
  for (const c of currencies) rates.perUSD[c] = body.rates[c];
  console.log(`✓ Exchange rates: 1 USD = ${rates.perUSD.BDT} BDT`);
} catch (err) {
  console.warn(`✗ Exchange rates: ${err.message}${rates ? ` (kept rates from ${rates.date})` : ""}`);
}
const missing = currencies.filter((c) => !rates?.perUSD?.[c]);
if (missing.length) throw new Error(`No exchange rate for ${missing.join(", ")}; nothing written.`);

const output = {
  generatedAt: now,
  rates,
  providers: providers.map((p) => ({ ...p, ...status.find((s) => s.id === p.id) })),
  plans,
};

await writeFile(dataFile("hosting.json"), JSON.stringify(output, null, 2) + "\n");
await writeFile(dataFile("history.json"), JSON.stringify(history, null, 2) + "\n");
console.log(`Wrote ${plans.length} plans from ${providers.length} providers.`);
