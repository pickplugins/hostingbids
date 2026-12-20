import type { Metadata } from "next";
import Link from "next/link";
import { getPlans, getProviders } from "@/lib/data";
import { CATEGORIES, effectiveMonthly, renewal, renewalJump, termLabel } from "@/lib/pricing";
import { Money } from "@/components/currency";
import { countryLabel } from "@/lib/countries";
import { ProviderLogo } from "@/components/ProviderLogo";
import { ProviderCard } from "@/components/ProviderCard";
import { HomeGuide } from "@/components/HomeGuide";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  const plans = getPlans();
  const providers = getProviders();
  const providerName = (id: string) => providers.find((p) => p.id === id)?.name ?? id;

  const picks = CATEGORIES.map((c) => {
    const inCat = plans.filter((p) => p.category === c.id);
    if (!inCat.length) return null;
    const best = [...inCat].sort((a, b) => effectiveMonthly(a, 36) - effectiveMonthly(b, 36))[0];
    return { category: c, best, count: inCat.length };
  }).filter((x) => x !== null);

  const countries = [...new Set(providers.map((p) => p.country))]
    .map((code) => ({
      code,
      providerCount: providers.filter((p) => p.country === code).length,
      planCount: plans.filter((p) => p.country === code).length,
    }))
    .sort((a, b) => b.planCount - a.planCount);

  // The home page shows a few providers; /providers lists them all.
  const planCount = (id: string) => plans.filter((x) => x.providerId === id).length;
  const featured = [...providers].sort((a, b) => planCount(b.id) - planCount(a.id)).slice(0, 8);

  const jumps = plans.map(renewalJump).filter((j): j is number => j != null && j > 0);
  const avgJump = jumps.length ? Math.round(jumps.reduce((a, b) => a + b, 0) / jumps.length) : null;

  const stats = [
    { label: "Plans tracked", value: String(plans.length), note: `${picks.length} hosting types` },
    { label: "Providers", value: String(providers.length), note: `based in ${countries.length} countries` },
    { label: "Average price rise at renewal", value: avgJump != null ? `+${avgJump}%` : "—", note: `across the ${jumps.length} plans with an intro discount`, warn: true },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <section className="relative pb-6 pt-14 sm:pt-20">
        <div className="max-w-3xl">
          <Link href="/about" className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 py-1 pl-1 pr-3 text-xs text-muted backdrop-blur hover:text-text">
            <span className="badge">New</span>
            Dedicated servers and VPS from Bangladeshi hosts →
          </Link>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            Find hosting that stays cheap <span className="gradient-text">after year one.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-pretty text-muted">
            Intro prices hide the renewal. HostingBids compares {plans.length} plans from {providers.length} providers on what you actually pay over
            1 to 5 years, with prices read from each provider&apos;s own pricing page.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/hosting" className="btn btn-primary">Browse all plans <span aria-hidden>→</span></Link>
            <Link href="/compare" className="btn btn-ghost">Compare side by side</Link>
          </div>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="card p-5">
              <div className="text-sm text-muted">{s.label}</div>
              <div className={`mt-1 text-4xl font-semibold tracking-tight tabular ${s.warn ? "text-warn" : ""}`}>{s.value}</div>
              <div className="mt-1 text-xs text-muted">{s.note}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <div className="eyebrow">Best value</div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Lowest 3-year cost by hosting type</h2>
        <p className="mb-5 mt-1 text-sm text-muted">Average monthly cost over 36 months, intro term plus renewals.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {picks.map(({ category, best, count }) => (
            <div key={category.id} className="card card-hover group flex flex-col p-5">
              <div className="flex items-center justify-between">
                <span className="badge">{category.label}</span>
                <span className="text-xs text-muted tabular">{count} plans</span>
              </div>
              <p className="mt-3 text-sm text-muted">{category.blurb}</p>
              <div className="mt-4 rounded-xl bg-surface-2 p-3">
                <Link href={`/plans/${best.id}`} className="flex items-center gap-2 text-sm font-medium hover:text-accent-ink">
                  <ProviderLogo name={providerName(best.providerId)} src={providers.find((x) => x.id === best.providerId)?.favicon} size="xs" />
                  <span>{providerName(best.providerId)} {best.name}</span>
                </Link>
                <div className="mt-1 text-2xl font-semibold tracking-tight tabular">
                  <Money usd={effectiveMonthly(best, 36)} />
                  <span className="text-sm font-normal text-muted">/mo avg</span>
                </div>
                <div className="text-xs text-muted">
                  <Money usd={best.price.introMonthly} /> intro ({termLabel(best.price.termMonths).toLowerCase()}), then <Money usd={renewal(best)} />
                </div>
              </div>
              <Link href={`/hosting/${category.id}`} className="mt-auto pt-4 text-sm font-medium text-accent-ink">
                See all {/^[A-Z]+$/.test(category.label) ? category.label : category.label.toLowerCase()} plans <span aria-hidden className="inline-block transition group-hover:translate-x-0.5">→</span>
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <div className="eyebrow">Local hosts</div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Browse by country</h2>
        <p className="mb-5 mt-1 text-sm text-muted">Where the hosting company is based. Local hosts bill in local currency and often offer in-country servers.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {countries.map(({ code, providerCount, planCount }) => (
            <Link key={code} href={`/hosting?country=${code}`} className="card card-hover flex items-center gap-3 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft font-mono text-sm font-semibold text-accent-ink">{code}</span>
              <span>
                <span className="block font-medium">{countryLabel(code)}</span>
                <span className="block text-xs text-muted">{providerCount} {providerCount === 1 ? "provider" : "providers"} · {planCount} plans</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <div className="eyebrow">Directory</div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Providers</h2>
        <p className="mb-5 mt-1 text-sm text-muted">The {featured.length} with the most plans tracked, out of {providers.length}.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((p) => (
            <ProviderCard key={p.id} provider={p} planCount={planCount(p.id)} />
          ))}
        </div>
        <div className="mt-6 flex justify-center">
          <Link href="/providers" className="btn btn-ghost">
            See all {providers.length} providers <span aria-hidden>→</span>
          </Link>
        </div>
      </section>

      <HomeGuide plans={plans} avgJump={avgJump} />
    </div>
  );
}
