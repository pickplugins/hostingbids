import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SourceBadge } from "@/components/SourceBadge";
import { getPlans, getProvider, getProviders } from "@/lib/data";
import { categoryLabel, effectiveMonthly, gb, renewal, termLabel } from "@/lib/pricing";
import { Money } from "@/components/currency";
import { countryLabel } from "@/lib/countries";
import { ProviderLogo } from "@/components/ProviderLogo";

export function generateStaticParams() {
  return getProviders().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/providers/[id]">): Promise<Metadata> {
  const provider = getProvider((await params).id);
  return provider ? { title: `${provider.name} hosting plans and prices`, alternates: { canonical: `/providers/${provider.id}` } } : {};
}

export default async function ProviderPage({ params }: PageProps<"/providers/[id]">) {
  const provider = getProvider((await params).id);
  if (!provider) notFound();
  const plans = getPlans().filter((p) => p.providerId === provider.id);
  const checked = provider.status.fetchedAt ? new Date(provider.status.fetchedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted"><Link href="/hosting" className="hover:text-text">All plans</Link><span aria-hidden>/</span><span className="text-text">{provider.name}</span></nav>
      <div className="flex items-center gap-4">
        <ProviderLogo name={provider.name} src={provider.favicon} size="lg" />
        <h1 className="text-4xl font-semibold tracking-tight">{provider.name}</h1>
      </div>
      <p className="mt-4 max-w-2xl text-lg text-muted">{provider.summary}</p>

      <div className="card mt-6 flex flex-wrap gap-x-8 gap-y-2 p-4 text-sm">
        <span><span className="text-muted">Website:</span> <a href={`${provider.website}?utm_source=hostingbids.com`} target="_blank" rel="noopener noreferrer nofollow" className="text-accent-ink hover:underline">{provider.website.replace(/^https:\/\/(www\.)?/, "")}</a></span>
        <span><span className="text-muted">Based in:</span> {countryLabel(provider.country)}</span>
        <span><span className="text-muted">Servers:</span> {provider.locations?.length ? provider.locations.map(countryLabel).join(", ") : "varies by plan"}</span>
        <span><span className="text-muted">Money-back:</span> {provider.moneyBackDays ? `${provider.moneyBackDays} days` : "—"}</span>
        <span>
          <span className="text-muted">Data:</span>{" "}
          {provider.status.method === "manual"
            ? "entered by hand"
            : provider.status.ok
              ? `collected automatically ${checked}`
              : `automatic collection failing (${provider.status.error})${plans.some((p) => p.source.method === "manual") ? ", showing hand-entered prices" : ""}`}
        </span>
      </div>

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-line bg-surface-2/80 text-left text-[11px] tracking-wide text-muted uppercase">
            <tr>
              <th className="px-3 py-3 font-medium">Plan</th>
              <th className="px-3 py-3 text-right font-medium">Intro</th>
              <th className="px-3 py-3 text-right font-medium">Renews at</th>
              <th className="px-3 py-3 text-right font-medium">Avg/mo, 3 yrs</th>
              <th className="px-3 py-3 font-medium">Storage</th>
              <th className="px-3 py-3 font-medium">Source</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="border-b border-line transition-colors last:border-0 hover:bg-surface-2/70">
                <td className="px-3 py-2.5">
                  <Link href={`/plans/${p.id}`} className="font-medium hover:text-accent-ink hover:underline">{p.name}</Link>
                  <div className="text-xs text-muted">{categoryLabel(p.category)} · {termLabel(p.price.termMonths)}</div>
                </td>
                <td className="px-3 py-2.5 text-right tabular"><Money usd={p.price.introMonthly} /></td>
                <td className="px-3 py-2.5 text-right tabular">{p.price.renewalMonthly == null ? <span className="text-xs text-muted">Not stated</span> : <Money usd={renewal(p)} />}</td>
                <td className="px-3 py-2.5 text-right font-medium tabular"><Money usd={effectiveMonthly(p, 36)} /></td>
                <td className="px-3 py-2.5 tabular">{gb(p.specs.storageGB)}</td>
                <td className="px-3 py-2.5"><SourceBadge plan={p} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
