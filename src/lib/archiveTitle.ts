import type { Category, Plan } from "./types";
import { countryName } from "./countries";

/* What a page of one type's plans is called in a title: "VPS plans", "shared hosting plans". */
const PLAN_NOUN: Record<Category, string> = {
  shared: "shared hosting plans",
  bdix: "BDIX hosting plans",
  wordpress: "WordPress hosting plans",
  reseller: "reseller hosting plans",
  vps: "VPS plans",
  cloud: "cloud server plans",
  "managed-cloud": "managed cloud plans",
  dedicated: "dedicated server plans",
};

/** Plans of the given type from companies based in the given country (either may be unset). */
export function countArchivePlans(plans: Plan[], category?: Category, country?: string) {
  return plans.filter((p) => (!category || p.category === category) && (!country || p.country === country)).length;
}

/**
 * Title of the plans list for a type and/or company country, e.g. "20 best VPS plans",
 * "35 best hosting plans from companies in Bangladesh", "8 best VPS plans from companies in Bangladesh".
 * Without either filter it is the generic "All hosting plans".
 */
export function archiveTitle(count: number, category?: Category, country?: string) {
  if (!category && !country) return "All hosting plans";
  const noun = category ? PLAN_NOUN[category] : "hosting plans";
  const where = country ? ` from ${countryName(country)}` : "";
  const lead = count > 1 ? `${count} best ${noun}` : `Best ${noun}`;
  return `${lead}${where}`;
}

/**
 * Address of a plans list, as search engines should index it: type, company country and page
 * only. Page size is left out, since it shows the same plans cut differently.
 */
export function archivePath(category?: Category, country?: string, page = 1) {
  const params = new URLSearchParams();
  if (country) params.set("country", country);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  const path = category ? `/hosting/${category}` : "/hosting";
  return query ? `${path}?${query}` : path;
}

/** Meta description to match archiveTitle. */
export function archiveDescription(count: number, category?: Category, country?: string) {
  const noun = category ? PLAN_NOUN[category] : "hosting plans";
  const where = country ? ` from ${countryName(country)}` : "";
  return `Compare ${count} ${noun}${where} by real monthly cost: intro price, renewal price and total over 1–3 years, with specs and features side by side.`;
}
