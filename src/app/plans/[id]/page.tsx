import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompareToggle } from "@/components/CompareToggle";
import { PriceHistory } from "@/components/PriceHistory";
import { SourceBadge } from "@/components/SourceBadge";
import { getHistory, getPlan, getPlans, getProvider } from "@/lib/data";
import {
  HORIZONS,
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
  termLabel,
} from "@/lib/pricing";
import { Money } from "@/components/currency";
import { formatNative } from "@/lib/money";
import { countryLabel } from "@/lib/countries";
import { ProviderLogo } from "@/components/ProviderLogo";

export function generateStaticParams() {
  return getPlans().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/plans/[id]">): Promise<Metadata> {
  const plan = getPlan((await params).id);
  if (!plan) return {};
  return { title: `${getProvider(plan.providerId)?.name} ${plan.name} pricing`, alternates: { canonical: `/plans/${plan.id}` } };
}

export default async function PlanPage({ params }: PageProps<"/plans/[id]">) {
  const plan = getPlan((await params).id);
  if (!plan) notFound();
  const provider = getProvider(plan.providerId)!;
  const jump = renewalJump(plan);

  /* Same type, closest average price over 3 years. */
  const similar = getPlans()
    .filter((p) => p.category === plan.category && p.id !== plan.id)
    .sort((a, b) => Math.abs(effectiveMonthly(a, 36) - effectiveMonthly(plan, 36)) - Math.abs(effectiveMonthly(b, 36) - effectiveMonthly(plan, 36)))
    .slice(0, 4);

  const specs: [string, string][] = [
    ...(plan.specs.accounts != null ? [["Client accounts", amount(plan.specs.accounts)] as [string, string]] : []),
    ...(plan.specs.accounts == null || plan.specs.websites != null ? [["Websites", amount(plan.specs.websites)] as [string, string]] : []),
    ["Storage", `${gb(plan.specs.storageGB)} ${plan.specs.storageType ?? ""}`],
    ...(plan.specs.cpu ? [["Processor", plan.specs.cpu.model] as [string, string]] : []),
    [plan.specs.cpu ? "CPU" : "vCPU", plan.specs.cpu ? cpuLabel(plan.specs) : amount(plan.specs.vcpu)],
    ["RAM", gb(plan.specs.ramGB)],
    ["Bandwidth", bandwidth(plan.specs.bandwidthGB)],
    ["Email accounts", amount(plan.specs.emailAccounts)],
    ["Money-back guarantee", provider.moneyBackDays ? `${provider.moneyBackDays} days` : "—"],
    ["Company based in", countryLabel(provider.country)],
    ["Server locations", plan.locations.length ? plan.locations.map(countryLabel).join(", ") : "Not stated"],
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted">
        <Link href="/hosting" className="hover:text-text">All plans</Link>
        <span aria-hidden>/</span>
        <Link href={`/providers/${provider.id}`} className="hover:text-text">{provider.name}</Link>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted"><span className="badge">{categoryLabel(plan.category)}</span><ProviderLogo name={provider.name} src={provider.favicon} size="xs" />{provider.name}</div>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">{plan.name}</h1>
          <div className="mt-2 flex items-center gap-2"><SourceBadge plan={plan} /></div>
        </div>
        <CompareToggle id={plan.id} />
      </div>

      <div className="mt-5 space-y-2 text-sm text-muted">
        <p>
          Priced by {provider.name} in {plan.original.currency}: {formatNative(plan.original.introMonthly, plan.original.currency)}/mo
          {plan.original.renewalMonthly != null && <>, renews at {formatNative(plan.original.renewalMonthly, plan.original.currency)}/mo</>}
          {plan.original.currency !== "USD" && <> (converted at the rate saved with the data)</>}.
        </p>
        {plan.original.note && <p className="rounded-xl border border-warn/20 bg-warn-soft px-3 py-2 text-warn">{plan.original.note}</p>}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="card relative overflow-hidden p-5">
          <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent to-accent-2" />
          <div className="text-sm text-muted">Intro price</div>
          <div className="mt-1 text-3xl font-semibold tracking-tight tabular"><Money usd={plan.price.introMonthly} /><span className="text-base font-normal text-muted">/mo</span></div>
          <div className="text-xs text-muted">{termLabel(plan.price.termMonths)}{plan.price.upfront && plan.price.termMonths > 1 ? <>, <Money usd={plan.price.upfront} /> upfront</> : null}</div>
        </div>
        <div className="card p-5">
          <div className="text-sm text-muted">Renews at</div>
          {plan.price.renewalMonthly == null ? (
            <>
              <div className="mt-1 text-3xl font-semibold tracking-tight text-muted">Not stated</div>
              <div className="text-xs text-muted">Costs below assume the intro price continues</div>
            </>
          ) : (
            <>
              <div className="mt-1 text-3xl font-semibold tracking-tight tabular"><Money usd={renewal(plan)} /><span className="text-base font-normal text-muted">/mo</span></div>
              <div className={`text-xs ${jump ? "text-warn" : "text-muted"}`}>{jump ? `+${jump}% after the first term` : "Same price every month"}</div>
            </>
          )}
        </div>
        <div className="card p-5">
          <div className="text-sm text-muted">Average over 3 years</div>
          <div className="mt-1 text-3xl font-semibold tracking-tight tabular"><Money usd={effectiveMonthly(plan, 36)} /><span className="text-base font-normal text-muted">/mo</span></div>
          <div className="text-xs text-muted"><Money usd={costOver(plan, 36)} digits={0} /> in total</div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_1.4fr]">
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Specs</h2>
          <dl className="grid grid-cols-2 text-sm">
            {specs.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="border-b border-line py-2 text-muted">{k}</dt>
                <dd className="border-b border-line py-2 text-right font-medium tabular">{v}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mb-2 mt-5 text-sm font-semibold">Included</h3>
          <div className="flex flex-wrap gap-1.5">
            {plan.features.map((f) => (
              <span key={f} className="inline-flex items-center gap-1 rounded-full bg-good-soft px-2.5 py-0.5 text-xs font-medium text-good"><span aria-hidden>✓</span>{featureLabel(f)}</span>
            ))}
          </div>
        </section>

        <section className="card p-6">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Cost over time</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr><th className="py-1 font-medium">Keep it for</th><th className="py-1 text-right font-medium">Total</th><th className="py-1 text-right font-medium">Avg/mo</th></tr>
            </thead>
            <tbody>
              {HORIZONS.map((h) => (
                <tr key={h.months} className="border-t border-line">
                  <td className="py-1.5">{h.label}</td>
                  <td className="py-1.5 text-right tabular"><Money usd={costOver(plan, h.months)} digits={0} /></td>
                  <td className="py-1.5 text-right tabular"><Money usd={effectiveMonthly(plan, h.months)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2 className="mb-2 mt-8 text-lg font-semibold tracking-tight">Price history</h2>
          <PriceHistory points={getHistory(plan.id)} currency={plan.original.currency} />
        </section>
      </div>

      {similar.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Similar {plan.category === "vps" ? "VPS" : categoryLabel(plan.category).toLowerCase()} plans</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((p) => (
              <Link key={p.id} href={`/plans/${p.id}`} className="card card-hover p-4">
                <div className="flex items-center gap-1.5 text-xs text-muted"><ProviderLogo name={getProvider(p.providerId)?.name ?? ""} src={getProvider(p.providerId)?.favicon} size="xs" />{getProvider(p.providerId)?.name}</div>
                <div className="font-medium">{p.name}</div>
                <div className="mt-2 text-sm tabular"><span className="text-lg font-semibold"><Money usd={effectiveMonthly(p, 36)} /></span>/mo <span className="text-muted">avg over 3 yrs</span></div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10">
        <a href={`${plan.url}?utm_source=hostingbids.com`} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-primary">
          See this plan on {provider.name} ↗
        </a>
      </div>
    </div>
  );
}
