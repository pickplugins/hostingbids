import type { Category, Plan } from "./types";

export const CATEGORIES: { id: Category; label: string; blurb: string }[] = [
  { id: "shared", label: "Shared", blurb: "Cheapest way to host a site; server resources are shared." },
  { id: "bdix", label: "BDIX", blurb: "Servers in Bangladesh on the BDIX exchange: fastest for visitors in Bangladesh, slower abroad." },
  { id: "wordpress", label: "WordPress", blurb: "Shared or managed hosting tuned for WordPress." },
  { id: "reseller", label: "Reseller", blurb: "Resell hosting to your own clients, each with their own cPanel account." },
  { id: "vps", label: "VPS", blurb: "A virtual server with reserved CPU and RAM and root access." },
  { id: "cloud", label: "Cloud server", blurb: "Unmanaged cloud machines billed by usage." },
  { id: "managed-cloud", label: "Managed cloud", blurb: "Cloud servers with the server management done for you." },
  { id: "dedicated", label: "Dedicated", blurb: "A whole physical server to yourself." },
];

/** Plans per page on the plans list; the first is the default. */
export const PAGE_SIZES = [25, 50, 100];

/** The hosting type with this id, or undefined if there is none. */
export const toCategory = (id: unknown): Category | undefined => CATEGORIES.find((c) => c.id === id)?.id;

export const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.id === c)?.label ?? c;

export const FEATURES: Record<string, string> = {
  "free-domain": "Free domain",
  "free-ssl": "Free SSL",
  "daily-backups": "Daily backups",
  "weekly-backups": "Weekly backups",
  cdn: "CDN",
  email: "Email included",
  ssh: "SSH access",
  "root-access": "Root access",
  staging: "Staging",
  managed: "Managed server",
  "hourly-billing": "Pay by usage",
  cpanel: "cPanel",
  directadmin: "DirectAdmin",
  plesk: "Plesk",
  windows: "Windows hosting",
  litespeed: "LiteSpeed",
};

export const featureLabel = (f: string) => FEATURES[f] ?? f;

/** The monthly price once the first term is over. */
export const renewal = (plan: Plan) => plan.price.renewalMonthly ?? plan.price.introMonthly;

/**
 * Cost of keeping a plan for `months`, taking the intro term at its price and
 * the rest at the renewal price. A prepaid term longer than the horizon still
 * costs the full term: that money is paid at checkout.
 */
export function costOver(plan: Plan, months: number) {
  const { introMonthly, termMonths } = plan.price;
  const introMonths = Math.max(termMonths, 1);
  if (months <= introMonths) return introMonthly * (termMonths > 1 ? termMonths : months);
  return introMonthly * introMonths + renewal(plan) * (months - introMonths);
}

/** Average per month over the horizon. */
export const effectiveMonthly = (plan: Plan, months: number) => costOver(plan, months) / Math.max(months, plan.price.termMonths);

/** The middle value; the list must not be empty. */
export const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** How much the price goes up at renewal, in percent. */
export function renewalJump(plan: Plan) {
  const r = plan.price.renewalMonthly;
  if (r == null || plan.price.introMonthly <= 0) return null;
  return Math.round(((r - plan.price.introMonthly) / plan.price.introMonthly) * 100);
}

/** "8 cores / 16 threads" for a dedicated CPU, "2 vCPU" otherwise; short = "8C/16T". */
export function cpuLabel(specs: Plan["specs"], short = false) {
  const c = specs.cpu;
  if (c && (c.cores || c.threads)) {
    if (short) return [c.cores && `${c.cores}C`, c.threads && `${c.threads}T`].filter(Boolean).join("/");
    return [c.cores && `${c.cores} cores`, c.threads && `${c.threads} threads`].filter(Boolean).join(" / ");
  }
  return specs.vcpu ? `${specs.vcpu} vCPU` : "—";
}

export function gb(n: number | null) {
  if (n == null) return "—";
  if (n < 1) return `${Math.round(n * 1024)} MB`;
  if (n >= 1000) return `${+(n / 1000).toFixed(1)} TB`;
  return `${+n.toFixed(1)} GB`;
}

export function amount(v: number | string | null, unit = "") {
  if (v == null) return "—";
  if (typeof v === "string") return v[0].toUpperCase() + v.slice(1);
  return `${v.toLocaleString("en-US")}${unit}`;
}

/** Reseller plans are sized by client accounts; everything else by websites. */
export function sitesLabel(specs: Plan["specs"]) {
  if (specs.accounts != null) return `${amount(specs.accounts)} accounts`;
  return amount(specs.websites);
}

export function bandwidth(v: Plan["specs"]["bandwidthGB"]) {
  if (v == null) return "—";
  if (typeof v === "string") return v[0].toUpperCase() + v.slice(1);
  return `${gb(v)}/mo`;
}

export const termLabel = (months: number) =>
  months <= 1 ? "Monthly" : months % 12 === 0 ? `${months / 12}-year term` : `${months}-month term`;

export const HORIZONS = [
  { months: 12, label: "1 year" },
  { months: 24, label: "2 years" },
  { months: 36, label: "3 years" },
  { months: 60, label: "5 years" },
];
