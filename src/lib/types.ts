export type Category = "shared" | "bdix" | "wordpress" | "reseller" | "vps" | "cloud" | "managed-cloud" | "dedicated";

export type Unlimited = "unlimited" | "unmetered";

export interface PlanPrice {
  /** What a month costs during the first term. */
  introMonthly: number;
  /** What a month costs after the first term; null if the page doesn't say. */
  renewalMonthly: number | null;
  /** Length of the term the intro price needs, in months (1 = monthly billing). */
  termMonths: number;
  /** Paid at checkout for the whole first term. */
  upfront: number | null;
  /** The crossed-out "regular" price, when the page shows one. */
  listMonthly: number | null;
  /** Anything the reader should know about how the price was read. */
  note?: string;
}

/** A plan as stored in data/hosting.json, priced in its own currency. */
export interface RawPlan {
  id: string;
  providerId: string;
  name: string;
  category: Category;
  currency: string;
  url: string;
  price: PlanPrice;
  specs: {
    websites: number | "unlimited" | null;
    storageGB: number | null;
    storageType: "SSD" | "NVMe" | "HDD" | null;
    ramGB: number | null;
    vcpu: number | null;
    bandwidthGB: number | Unlimited | null;
    emailAccounts: number | "unlimited" | null;
    /** Reseller plans: client accounts (cPanel, DirectAdmin...) you can create. */
    accounts?: number | "unlimited" | null;
    /** Dedicated servers: the processor as the page names it. `vcpu` holds threads when known, else cores. */
    cpu?: { model: string; cores: number | null; threads: number | null } | null;
  };
  features: string[];
  /** Server countries; null or missing = the provider's, [] = not stated. */
  locations?: string[] | null;
  source: {
    method: "auto" | "manual";
    collector: string | null;
    checkedAt: string | null;
    stale: boolean;
  };
}

/** A plan as the app uses it: prices in USD, so every plan compares directly. */
export interface Plan extends Omit<RawPlan, "locations"> {
  /** The price as the provider shows it, in its own currency. */
  original: PlanPrice & { currency: string };
  /** Server countries (ISO codes, or "EU"); empty when not stated. */
  locations: string[];
  /** Where the provider is based. */
  country: string;
}

export interface Provider {
  id: string;
  name: string;
  website: string;
  collector: string | null;
  /** ISO country code of where the company is based. */
  country: string;
  /** Server countries for its plans, when known. */
  locations: string[] | null;
  moneyBackDays: number | null;
  /** URL of the company's own favicon, from its homepage. */
  favicon?: string | null;
  summary: string;
  status: {
    method: "auto" | "manual";
    ok: boolean;
    fetchedAt: string | null;
    error: string | null;
  };
}

export interface Rates {
  date: string;
  source: string;
  /** Units of each currency per 1 USD. */
  perUSD: Record<string, number>;
}

export interface HostingData {
  generatedAt: string;
  rates: Rates;
  providers: Provider[];
  plans: RawPlan[];
}

export interface PricePoint {
  date: string;
  intro: number;
  renewal: number | null;
}

export type History = Record<string, PricePoint[]>;
