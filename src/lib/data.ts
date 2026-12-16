import hosting from "../../data/hosting.json";
import history from "../../data/history.json";
import providerList from "../../data/providers.json";
import type { HostingData, History, Plan, PlanPrice, Provider, RawPlan } from "./types";

// Read at build time (and on each change in dev). Run `npm run collect`, then
// rebuild or redeploy, to publish new prices.
const raw = hosting as unknown as HostingData;
// Favicons come straight from providers.json (`npm run favicons`), so they update without a price run.
const favicons = new Map((providerList as { id: string; favicon?: string | null }[]).map((p) => [p.id, p.favicon ?? null]));
const data: HostingData = { ...raw, providers: raw.providers.map((p) => ({ ...p, favicon: favicons.has(p.id) ? favicons.get(p.id) : (p.favicon ?? null) })) };
const priceHistory = history as unknown as History;

export const generatedAt = data.generatedAt;
export const rates = data.rates;

/** Converts a price in `currency` to USD at the collection-day rate. */
export function toUSD(amount: number, currency: string) {
  const rate = rates.perUSD[currency];
  if (!rate) throw new Error(`No exchange rate for ${currency}`);
  return amount / rate;
}

function priceInUSD(price: PlanPrice, currency: string): PlanPrice {
  const c = (n: number | null) => (n == null ? null : toUSD(n, currency));
  return {
    ...price,
    introMonthly: toUSD(price.introMonthly, currency),
    renewalMonthly: c(price.renewalMonthly),
    upfront: c(price.upfront),
    listMonthly: c(price.listMonthly),
  };
}

const providerById = new Map(data.providers.map((p) => [p.id, p]));

const plans: Plan[] = data.plans.map((raw: RawPlan) => {
  const provider = providerById.get(raw.providerId);
  return {
    ...raw,
    price: priceInUSD(raw.price, raw.currency),
    original: { ...raw.price, currency: raw.currency },
    locations: raw.locations ?? provider?.locations ?? [],
    country: provider?.country ?? "",
  };
});

export function getProviders(): Provider[] {
  return data.providers.filter((p) => plans.some((plan) => plan.providerId === p.id));
}

export function getProvider(id: string): Provider | undefined {
  return providerById.get(id);
}

export function getPlans(): Plan[] {
  return plans;
}

export function getPlan(id: string): Plan | undefined {
  return plans.find((p) => p.id === id);
}

/** Price history, in the plan's own currency. */
export function getHistory(planId: string) {
  return priceHistory[planId] ?? [];
}
