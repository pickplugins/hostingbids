"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Category, Plan, Provider } from "@/lib/types";
import {
  CATEGORIES,
  FEATURES,
  HORIZONS,
  PAGE_SIZES,
  amount,
  bandwidth,
  categoryLabel,
  costOver,
  cpuLabel,
  effectiveMonthly,
  featureLabel,
  gb,
  renewal,
  renewalJump,
  sitesLabel,
  termLabel,
  toCategory,
} from "@/lib/pricing";
import { countryLabel } from "@/lib/countries";
import { archivePath, archiveTitle, countArchivePlans } from "@/lib/archiveTitle";
import { CountryTag } from "./CountryTag";
import { useMoney } from "./currency";
import { SourceBadge } from "./SourceBadge";
import { CompareBar } from "./CompareBar";
import { useCompare } from "./useCompare";
import { Pagination } from "./Pagination";
import { ProviderLogo } from "./ProviderLogo";
import { ProviderPicker } from "./ProviderPicker";
import { TypeGuide } from "./TypeGuide";

type SortKey = "effective" | "intro" | "renewal" | "total" | "storage" | "ram" | "jump" | "perGB";

const SORTS: { id: SortKey; label: string }[] = [
  { id: "effective", label: "Avg. monthly over period" },
  { id: "total", label: "Total cost over period" },
  { id: "intro", label: "Intro price" },
  { id: "renewal", label: "Renewal price" },
  { id: "jump", label: "Smallest renewal jump" },
  { id: "perGB", label: "Price per GB storage" },
  { id: "storage", label: "Most storage" },
  { id: "ram", label: "Most RAM" },
];

const WEBSITE_OPTIONS = [
  { value: 0, label: "Any" },
  { value: 1, label: "1+" },
  { value: 3, label: "3+" },
  { value: 10, label: "10+" },
  { value: Infinity, label: "Unlimited" },
];

// Reseller plans count client accounts: each one hosts at least one site.
const websitesOf = (p: Plan) => {
  const n = p.specs.accounts ?? p.specs.websites;
  return n === "unlimited" ? Infinity : (n ?? 0);
};

export function Archive({
  plans,
  providers,
  initialCategory,
  initialCountry,
  initialPage = 1,
  initialPageSize = PAGE_SIZES[0],
  placeholder = false,
}: {
  plans: Plan[];
  providers: Provider[];
  initialCategory?: Category;
  initialCountry?: string;
  initialPage?: number;
  initialPageSize?: number;
  /** Shown only until the real list loads: no <h1> or guide (they would appear twice in the HTML), and the URL is left alone. */
  placeholder?: boolean;
}) {
  const { money } = useMoney();
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<Category[]>(initialCategory ? [initialCategory] : []);
  const [providerIds, setProviderIds] = useState<string[]>([]);
  const [features, setFeatures] = useState<string[]>([]);
  const maxPrice = Math.ceil(Math.max(...plans.map((p) => p.price.introMonthly), 1));
  const [priceCap, setPriceCap] = useState(maxPrice);
  const [minStorage, setMinStorage] = useState(0);
  const [minRam, setMinRam] = useState(0);
  const [minSites, setMinSites] = useState(0);
  const [basedIn, setBasedIn] = useState(initialCountry ?? "");
  const [serverIn, setServerIn] = useState("");
  const [horizon, setHorizon] = useState(36);
  const [sort, setSort] = useState<SortKey>("effective");
  const [view, setView] = useState<"table" | "cards">("table");
  const compare = useCompare();
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const resultsTop = useRef<HTMLElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  /* Phones start on cards: the table needs ~860px and only scrolls sideways there. */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.matchMedia("(max-width: 767px)").matches) setView("cards");
  }, []);

  /* The mobile filter drawer: Escape closes it, the page behind doesn't scroll, and it shuts itself once the sidebar layout (lg) takes over. */
  useEffect(() => {
    if (!filtersOpen) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const close = () => setFiltersOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onWide = () => wide.matches && close();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [filtersOpen]);

  const providerName = (id: string) => providers.find((p) => p.id === id)?.name ?? id;
  const providerIcon = (id: string) => providers.find((p) => p.id === id)?.favicon;
  const presentCategories = CATEGORIES.filter((c) => plans.some((p) => p.category === c.id));
  const companyCountries = [...new Set(providers.map((p) => p.country))].sort();
  const planCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of plans) counts[p.providerId] = (counts[p.providerId] ?? 0) + 1;
    return counts;
  }, [plans]);
  const serverCountries = [...new Set(plans.flatMap((p) => p.locations))].sort();
  const presentFeatures = Object.keys(FEATURES).filter((f) => plans.some((p) => p.features.includes(f)));

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = plans.filter((p) => {
      if (categories.length && !categories.includes(p.category)) return false;
      if (providerIds.length && !providerIds.includes(p.providerId)) return false;
      if (basedIn && p.country !== basedIn) return false;
      if (serverIn && !p.locations.includes(serverIn)) return false;
      if (p.price.introMonthly > priceCap) return false;
      if (minStorage && (p.specs.storageGB ?? 0) < minStorage) return false;
      if (minRam && (p.specs.ramGB ?? 0) < minRam) return false;
      if (minSites && websitesOf(p) < minSites) return false;
      if (features.some((f) => !p.features.includes(f))) return false;
      if (q && !`${providerName(p.providerId)} ${p.name} ${categoryLabel(p.category)}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const key: Record<SortKey, (p: Plan) => number> = {
      effective: (p) => effectiveMonthly(p, horizon),
      total: (p) => costOver(p, horizon),
      intro: (p) => p.price.introMonthly,
      renewal: (p) => renewal(p),
      jump: (p) => renewalJump(p) ?? 0,
      perGB: (p) => (p.specs.storageGB ? renewal(p) / p.specs.storageGB : Infinity),
      storage: (p) => -(p.specs.storageGB ?? 0),
      ram: (p) => -(p.specs.ramGB ?? 0),
    };
    return [...list].sort((a, b) => key[sort](a) - key[sort](b));
    // providerName only reads props
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, query, categories, providerIds, priceCap, minStorage, minRam, minSites, features, basedIn, serverIn, horizon, sort]);

  /* Cheapest over the period in each category, among what's shown. */
  const bestIds = useMemo(() => {
    const best = new Map<Category, Plan>();
    for (const p of results) {
      const cur = best.get(p.category);
      if (!cur || effectiveMonthly(p, horizon) < effectiveMonthly(cur, horizon)) best.set(p.category, p);
    }
    return new Set([...best.values()].map((p) => p.id));
  }, [results, horizon]);

  /* Any change to the filters, sort, period or page size starts again at page 1. */
  const listKey = [query, categories, providerIds, features, priceCap, minStorage, minRam, minSites, basedIn, serverIn, horizon, sort, pageSize].join("|");
  const [seenKey, setSeenKey] = useState(listKey);
  if (seenKey !== listKey) {
    setSeenKey(listKey);
    setPage(1);
  }
  const pageCount = Math.max(1, Math.ceil(results.length / pageSize));
  const current = Math.min(page, pageCount);
  const shown = results.slice((current - 1) * pageSize, current * pageSize);

  /* Keep ?page= and ?per= in the address bar so a page can be linked; other params stay. */
  useEffect(() => {
    if (placeholder) return;
    const url = new URL(window.location.href);
    if (current > 1) url.searchParams.set("page", String(current));
    else url.searchParams.delete("page");
    if (pageSize !== PAGE_SIZES[0]) url.searchParams.set("per", String(pageSize));
    else url.searchParams.delete("per");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [placeholder, current, pageSize]);

  /* One type and/or a company country names the page ("20 best VPS plans") and sets the address (/hosting/vps?country=BD), as the server does on load. */
  const titleCategory = categories.length === 1 ? categories[0] : undefined;
  const pathname = usePathname();
  const writtenPath = useRef(pathname);

  /* A link can lead to an address this list already stands in for (say /hosting/vps after its type was changed here), which keeps this state: take the filters from the address then. */
  useEffect(() => {
    if (placeholder || pathname === writtenPath.current) return;
    writtenPath.current = pathname;
    const category = toCategory(pathname.split("/")[2]);
    const country = new URLSearchParams(window.location.search).get("country");
    setCategories(category ? [category] : []);
    setBasedIn(providers.find((p) => p.country === country)?.country ?? "");
  }, [placeholder, pathname, providers]);

  const title = archiveTitle(countArchivePlans(plans, titleCategory, basedIn || undefined), titleCategory, basedIn || undefined);
  useEffect(() => {
    if (placeholder) return;
    const url = new URL(window.location.href);
    url.pathname = archivePath(titleCategory);
    writtenPath.current = url.pathname;
    url.searchParams.delete("type");
    if (basedIn) url.searchParams.set("country", basedIn);
    else url.searchParams.delete("country");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
    document.title = `${title} · HostingBids`;
  }, [placeholder, title, titleCategory, basedIn]);

  const goToPage = (p: number) => {
    setPage(Math.min(Math.max(1, p), pageCount));
    const top = resultsTop.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const toggleIn = <T,>(list: T[], set: (v: T[]) => void, v: T) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const reset = () => {
    setQuery("");
    setCategories([]);
    setProviderIds([]);
    setFeatures([]);
    setPriceCap(maxPrice);
    setMinStorage(0);
    setMinRam(0);
    setMinSites(0);
    setBasedIn("");
    setServerIn("");
  };

  const Heading = placeholder ? "div" : "h1";
  const horizonLabel = HORIZONS.find((h) => h.months === horizon)?.label ?? `${horizon} months`;

  /* How many filters differ from their defaults, for the mobile Filters button. */
  const activeFilters =
    (query.trim() ? 1 : 0) + categories.length + providerIds.length + features.length +
    (priceCap < maxPrice ? 1 : 0) + (minStorage ? 1 : 0) + (minRam ? 1 : 0) + (minSites ? 1 : 0) + (basedIn ? 1 : 0) + (serverIn ? 1 : 0);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-32 pt-6 sm:px-6 sm:pt-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Browse</div>
          <Heading className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</Heading>
          <p className="mt-1 text-sm text-muted">
            <span className="font-semibold text-text tabular">{results.length}</span> of {plans.length} plans from {providers.length} providers. Costs over {horizonLabel} include the renewal price.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 items-center gap-2 text-sm sm:flex sm:w-auto sm:flex-wrap">
          <label className="flex min-w-0 items-center gap-2">
            <span className="hidden text-muted sm:inline">Period</span>
            <select value={horizon} onChange={(e) => setHorizon(Number(e.target.value))} className="input select w-full py-1.5 sm:w-auto" aria-label="Period">
              {HORIZONS.map((h) => (
                <option key={h.months} value={h.months}>{h.label}</option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 items-center gap-2">
            <span className="hidden text-muted sm:inline">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="input select w-full py-1.5 sm:w-auto" aria-label="Sort">
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            aria-expanded={filtersOpen}
            aria-controls="plan-filters"
            className="btn btn-ghost flex items-center justify-center gap-2 py-1.5 lg:hidden"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden>
              <path d="M3 5a1 1 0 0 1 1-1h12a1 1 0 1 1 0 2H4a1 1 0 0 1-1-1Zm2 5a1 1 0 0 1 1-1h8a1 1 0 1 1 0 2H6a1 1 0 0 1-1-1Zm3 4a1 1 0 0 1 1-1h2a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1Z" />
            </svg>
            Filters
            {activeFilters > 0 && (
              <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] font-semibold text-white tabular">{activeFilters}</span>
            )}
          </button>
          <div className="segmented justify-self-end" role="group" aria-label="View">
            {(["table", "cards"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className="capitalize"
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[264px_1fr]">
        {/* ---------- filters: a slide-in drawer below lg, a sticky sidebar from lg ---------- */}
        <div
          aria-hidden
          onClick={() => setFiltersOpen(false)}
          className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity lg:hidden ${filtersOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
        />
        <aside
          id="plan-filters"
          aria-label="Filters"
          className={`card fixed inset-y-0 left-0 z-50 flex w-[min(88vw,22rem)] flex-col rounded-none border-y-0 border-l-0 text-sm shadow-2xl transition-[transform,visibility] duration-300 ${
            filtersOpen ? "visible translate-x-0" : "invisible -translate-x-full"
          } lg:visible lg:sticky lg:top-20 lg:z-auto lg:block lg:max-h-[calc(100vh-6rem)] lg:w-auto lg:translate-x-0 lg:self-start lg:overflow-y-auto lg:rounded-2xl lg:border lg:shadow-[var(--shadow-sm)] lg:transition-none`}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
            <h2 className="text-base font-semibold">
              Filters
              {activeFilters > 0 && <span className="ml-2 text-sm font-normal text-muted tabular">{activeFilters} active</span>}
            </h2>
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className="grid size-9 place-items-center rounded-xl text-xl text-muted hover:bg-surface-2 hover:text-text"
              aria-label="Close filters"
            >
              ×
            </button>
          </div>
          <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 lg:overflow-visible">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search plans or providers"
            className="input"
          />

          <fieldset>
            <legend className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Type</legend>
            <div className="flex flex-wrap gap-1.5">
              {presentCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.blurb}
                  onClick={() => toggleIn(categories, setCategories, c.id)}
                  aria-pressed={categories.includes(c.id)}
                  className="chip"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold tracking-wide text-muted uppercase">Company based in</span>
              <select value={basedIn} onChange={(e) => setBasedIn(e.target.value)} className="input select">
                <option value="">Any country</option>
                {companyCountries.map((c) => (
                  <option key={c} value={c}>{countryLabel(c)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold tracking-wide text-muted uppercase">Server location</span>
              <select value={serverIn} onChange={(e) => setServerIn(e.target.value)} className="input select">
                <option value="">Anywhere</option>
                {serverCountries.map((c) => (
                  <option key={c} value={c}>{countryLabel(c)}</option>
                ))}
              </select>
              {serverIn && <span className="mt-1 block text-xs text-muted">Plans whose page doesn&apos;t state a location are hidden.</span>}
            </label>
          </div>

          <ProviderPicker
            providers={providers.filter((p) => !basedIn || p.country === basedIn)}
            counts={planCounts}
            selected={providerIds}
            onToggle={(id) => toggleIn(providerIds, setProviderIds, id)}
          />

          <label className="block">
            <span className="mb-1.5 flex justify-between text-xs font-semibold tracking-wide text-muted uppercase">
              Intro price up to <span className="font-medium tracking-normal text-text normal-case tabular">{money(priceCap, 0)}/mo</span>
            </span>
            <input type="range" min={1} max={maxPrice} value={priceCap} onChange={(e) => setPriceCap(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold tracking-wide text-muted uppercase">Storage</span>
              <select value={minStorage} onChange={(e) => setMinStorage(Number(e.target.value))} className="input select">
                {[0, 10, 25, 50, 100, 200].map((v) => (
                  <option key={v} value={v}>{v ? `${v} GB+` : "Any"}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold tracking-wide text-muted uppercase">RAM</span>
              <select value={minRam} onChange={(e) => setMinRam(Number(e.target.value))} className="input select">
                {[0, 1, 2, 4, 8, 16].map((v) => (
                  <option key={v} value={v}>{v ? `${v} GB+` : "Any"}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold tracking-wide text-muted uppercase">Websites</span>
            <select value={minSites} onChange={(e) => setMinSites(Number(e.target.value))} className="input select">
              {WEBSITE_OPTIONS.map((o) => (
                <option key={o.label} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>

          <fieldset>
            <legend className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Must include</legend>
            <div className="space-y-1">
              {presentFeatures.map((f) => (
                <label key={f} className="-mx-1.5 flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-surface-2">
                  <input type="checkbox" checked={features.includes(f)} onChange={() => toggleIn(features, setFeatures, f)} className="accent-[var(--accent)]" />
                  {featureLabel(f)}
                </label>
              ))}
            </div>
          </fieldset>

          <button type="button" onClick={reset} className="btn btn-ghost hidden w-full py-2 lg:flex lg:justify-center">
            Reset filters
          </button>
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-line p-4 lg:hidden">
            <button type="button" onClick={reset} className="btn btn-ghost justify-center py-2">
              Reset
            </button>
            <button type="button" onClick={() => setFiltersOpen(false)} className="btn btn-primary justify-center py-2">
              Show <span className="tabular">{results.length}</span> plans
            </button>
          </div>
        </aside>

        {/* ---------- results ---------- */}
        <section aria-live="polite" ref={resultsTop} className="scroll-mt-20">
          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-strong bg-surface/60 p-12 text-center text-muted">
              No plan matches these filters.{" "}
              <button type="button" onClick={reset} className="text-accent-ink underline">Reset filters</button>
            </div>
          ) : view === "table" ? (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="border-b border-line bg-surface-2/80 text-left text-[11px] tracking-wide text-muted uppercase backdrop-blur">
                  <tr>
                    <th className="w-10 px-3 py-3"><span className="sr-only">Compare</span></th>
                    <th className="px-3 py-3 font-medium">Plan</th>
                    <th className="px-3 py-3 text-right font-medium">Intro</th>
                    <th className="px-3 py-3 text-right font-medium">Renews at</th>
                    <th className="px-3 py-3 text-right font-medium">{horizonLabel} total</th>
                    <th className="px-3 py-3 text-right font-medium">Avg/mo</th>
                    <th className="px-3 py-3 font-medium">Storage</th>
                    <th className="px-3 py-3 font-medium">CPU / RAM</th>
                    <th className="px-3 py-3 font-medium">Sites</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p) => {
                    const checked = compare.ids.includes(p.id);
                    const jump = renewalJump(p);
                    return (
                      <tr key={p.id} className={`border-b border-line transition-colors last:border-0 ${checked ? "bg-accent-soft/70" : "hover:bg-surface-2/70"}`}>
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!checked && compare.full}
                            onChange={() => compare.toggle(p.id)}
                            aria-label={`Compare ${providerName(p.providerId)} ${p.name}`}
                            className="accent-[var(--accent)]"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-start gap-2.5">
                          <ProviderLogo name={providerName(p.providerId)} src={providerIcon(p.providerId)} size="sm" />
                          <div>
                          <Link href={`/plans/${p.id}`} className="font-medium hover:text-accent-ink hover:underline">
                            {providerName(p.providerId)} {p.name}
                          </Link>{" "}
                          <CountryTag code={p.country} />
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                            {categoryLabel(p.category)} · {termLabel(p.price.termMonths)}
                            {bestIds.has(p.id) && <span className="badge">★ Best value</span>}
                            <SourceBadge plan={p} />
                          </div>
                          </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular">{money(p.price.introMonthly)}</td>
                        <td className="px-3 py-2.5 text-right tabular">
                          {p.price.renewalMonthly == null ? <span className="text-xs text-muted">Not stated</span> : money(renewal(p))}
                          {jump ? <div><span className="rounded-full bg-warn-soft px-1.5 text-[11px] font-medium text-warn">+{jump}%</span></div> : null}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular">{money(costOver(p, horizon), 0)}</td>
                        <td className="px-3 py-2.5 text-right tabular"><span className="font-semibold">{money(effectiveMonthly(p, horizon))}</span></td>
                        <td className="px-3 py-2.5 tabular">
                          {gb(p.specs.storageGB)} {p.specs.storageType && <span className="text-xs text-muted">{p.specs.storageType}</span>}
                        </td>
                        <td className="px-3 py-2.5 tabular">
                          {p.specs.vcpu || p.specs.ramGB ? `${cpuLabel(p.specs, true)} / ${gb(p.specs.ramGB)}` : <span className="text-muted">Shared</span>}
                        </td>
                        <td className="px-3 py-2.5">{sitesLabel(p.specs)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((p) => {
                const checked = compare.ids.includes(p.id);
                const jump = renewalJump(p);
                return (
                  <article key={p.id} className={`card card-hover flex flex-col p-5 ${checked ? "border-accent ring-4 ring-accent/15" : ""}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs text-muted"><ProviderLogo name={providerName(p.providerId)} src={providerIcon(p.providerId)} size="xs" />{providerName(p.providerId)} · {categoryLabel(p.category)} <CountryTag code={p.country} /></div>
                        <Link href={`/plans/${p.id}`} className="text-lg font-semibold hover:text-accent-ink hover:underline">{p.name}</Link>
                      </div>
                      {bestIds.has(p.id) && <span className="badge">★ Best value</span>}
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-3xl font-semibold tracking-tight tabular">{money(p.price.introMonthly)}</span>
                      <span className="text-sm text-muted">/mo</span>
                      {p.price.listMonthly && <span className="text-sm text-muted line-through tabular">{money(p.price.listMonthly)}</span>}
                    </div>
                    <div className="text-xs text-muted">
                      {termLabel(p.price.termMonths)} · {p.price.renewalMonthly == null ? "renewal not stated" : <>renews at {money(renewal(p))}/mo</>}{jump ? <span className="text-warn"> (+{jump}%)</span> : null}
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-xl bg-surface-2 p-3 text-sm">
                      <dt className="text-muted">{horizonLabel}</dt>
                      <dd className="text-right font-medium tabular">{money(costOver(p, horizon), 0)}</dd>
                      <dt className="text-muted">Storage</dt>
                      <dd className="text-right tabular">{gb(p.specs.storageGB)} {p.specs.storageType}</dd>
                      {(p.specs.vcpu || p.specs.ramGB) && (
                        <>
                          <dt className="text-muted">CPU / RAM</dt>
                          <dd className="text-right tabular">{cpuLabel(p.specs, true)} / {gb(p.specs.ramGB)}</dd>
                        </>
                      )}
                      <dt className="text-muted">Bandwidth</dt>
                      <dd className="text-right tabular">{bandwidth(p.specs.bandwidthGB)}</dd>
                      <dt className="text-muted">{p.specs.accounts != null ? "Client accounts" : "Websites"}</dt>
                      <dd className="text-right">{p.specs.accounts != null ? amount(p.specs.accounts) : amount(p.specs.websites)}</dd>
                    </dl>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {p.features.map((f) => (
                        <span key={f} className="rounded-full px-2 py-0.5 text-[11px] text-muted ring-1 ring-line ring-inset">{featureLabel(f)}</span>
                      ))}
                    </div>
                    <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
                      <SourceBadge plan={p} />
                      <label className="flex items-center gap-1.5 text-sm">
                        <input type="checkbox" checked={checked} disabled={!checked && compare.full} onChange={() => compare.toggle(p.id)} className="accent-[var(--accent)]" />
                        Compare
                      </label>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {results.length > 0 && (
            <Pagination page={current} pageSize={pageSize} total={results.length} onPage={goToPage} onPageSize={setPageSize} />
          )}
        </section>
      </div>

      {/* Only on a type's main page: not repeated on its later pages or per-country lists. */}
      {!placeholder && titleCategory && !basedIn && current === 1 && <TypeGuide category={titleCategory} plans={plans} />}

      <CompareBar plans={plans} providers={providers} />
    </div>
  );
}
