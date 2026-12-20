import type { Metadata } from "next";
import Link from "next/link";
import { getPlans, getProviders } from "@/lib/data";
import { countryLabel } from "@/lib/countries";
import { ProviderCard } from "@/components/ProviderCard";

export const metadata: Metadata = {
  title: "All hosting providers",
  alternates: { canonical: "/providers" },
  description: "Every hosting company HostingBids tracks, grouped by the country it is based in, with the number of plans collected from each.",
};

export default function ProvidersPage() {
  const plans = getPlans();
  const providers = getProviders();
  const planCount = (id: string) => plans.filter((x) => x.providerId === id).length;

  // Countries with the most plans first; within a country, providers with the most plans first.
  const groups = [...new Set(providers.map((p) => p.country))]
    .map((code) => ({
      code,
      providers: providers.filter((p) => p.country === code).sort((a, b) => planCount(b.id) - planCount(a.id) || a.name.localeCompare(b.name)),
      plans: plans.filter((p) => p.country === code).length,
    }))
    .sort((a, b) => b.plans - a.plans);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6">
      <div className="eyebrow">Directory</div>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">All providers</h1>
      <p className="mt-2 max-w-2xl text-muted">
        {providers.length} hosting companies in {groups.length} countries, grouped by where each company is based.
      </p>

      <nav aria-label="Countries" className="mt-6 flex flex-wrap gap-2">
        {groups.map((g) => (
          <a key={g.code} href={`#${g.code}`} className="badge hover:text-text">
            {countryLabel(g.code)} · {g.providers.length}
          </a>
        ))}
      </nav>

      {groups.map((g) => (
        <section key={g.code} id={g.code} className="mt-12 scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold tracking-tight">{countryLabel(g.code)}</h2>
            <Link href={`/hosting?country=${g.code}`} className="text-sm font-medium text-accent-ink">
              See {g.plans} plans from {countryLabel(g.code)} <span aria-hidden>→</span>
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {g.providers.map((p) => (
              <ProviderCard key={p.id} provider={p} planCount={planCount(p.id)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
