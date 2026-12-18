"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Plan, Provider } from "@/lib/types";
import {
  FEATURES,
  HORIZONS,
  amount,
  bandwidth,
  categoryLabel,
  costOver,
  cpuLabel,
  effectiveMonthly,
  gb,
  renewal,
  renewalJump,
  termLabel,
} from "@/lib/pricing";
import { countryLabel } from "@/lib/countries";
import { formatNative } from "@/lib/money";
import { useMoney } from "./currency";
import { CostBars } from "./CostBars";
import { SourceBadge } from "./SourceBadge";
import { MAX_COMPARE, useCompare } from "./useCompare";
import { ProviderLogo } from "./ProviderLogo";

type Row = {
  label: string;
  value: (p: Plan) => React.ReactNode;
  /** Number to rank on; "low" or "high" wins. Rows without it aren't ranked. */
  rank?: { score: (p: Plan) => number | null; better: "low" | "high" };
};

const asNumber = (v: number | string | null) => (v == null ? null : typeof v === "string" ? Infinity : v);

export function Compare({ plans, providers, initialIds }: { plans: Plan[]; providers: Provider[]; initialIds: string[] }) {
  const compare = useCompare();
  const { money: usd } = useMoney();
  const [horizon, setHorizon] = useState(36);

  /* A shared link (?plans=) becomes the current pick. */
  useEffect(() => {
    if (initialIds.length) compare.set(initialIds.filter((id) => plans.some((p) => p.id === id)));
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ids = compare.ids.length ? compare.ids : initialIds;
  const picked = ids.map((id) => plans.find((p) => p.id === id)).filter((p): p is Plan => !!p);
  const provider = (p: Plan) => providers.find((x) => x.id === p.providerId);
  const title = (p: Plan) => `${provider(p)?.name ?? p.providerId} ${p.name}`;

  /* Keep the address shareable as the pick changes. */
  const pickedKey = picked.map((p) => p.id).join(",");
  useEffect(() => {
    window.history.replaceState(null, "", pickedKey ? `/compare?plans=${pickedKey}` : "/compare");
  }, [pickedKey]);

  const featureList = useMemo(() => Object.keys(FEATURES).filter((f) => picked.some((p) => p.features.includes(f))), [picked]);

  const rows: { group: string; rows: Row[] }[] = [
    {
      group: "Price",
      rows: [
        { label: "Intro price", value: (p) => `${usd(p.price.introMonthly)}/mo`, rank: { score: (p) => p.price.introMonthly, better: "low" } },
        { label: "Renewal price", value: (p) => (p.price.renewalMonthly == null ? "Not stated" : `${usd(renewal(p))}/mo`), rank: { score: (p) => p.price.renewalMonthly, better: "low" } },
        { label: "Renewal increase", value: (p) => (renewalJump(p) ? `+${renewalJump(p)}%` : "None"), rank: { score: (p) => renewalJump(p) ?? 0, better: "low" } },
        { label: "Billing term for intro price", value: (p) => termLabel(p.price.termMonths) },
        { label: "Provider's own price", value: (p) => `${formatNative(p.original.introMonthly, p.original.currency)}/mo (${p.original.currency})` },
        { label: "Paid at checkout", value: (p) => usd(p.price.upfront), rank: { score: (p) => p.price.upfront, better: "low" } },
        ...HORIZONS.map((h) => ({
          label: `Total over ${h.label}`,
          value: (p: Plan) => usd(costOver(p, h.months), 0),
          rank: { score: (p: Plan) => costOver(p, h.months), better: "low" as const },
        })),
        { label: "Money-back guarantee", value: (p) => (provider(p)?.moneyBackDays ? `${provider(p)!.moneyBackDays} days` : "—"), rank: { score: (p) => provider(p)?.moneyBackDays ?? null, better: "high" } },
      ],
    },
    {
      group: "Resources",
      rows: [
        { label: "Type", value: (p) => categoryLabel(p.category) },
        { label: "Company based in", value: (p) => countryLabel(p.country) },
        { label: "Server locations", value: (p) => (p.locations.length ? p.locations.map(countryLabel).join(", ") : "Not stated") },
        ...(picked.some((p) => p.specs.accounts != null)
          ? [{ label: "Client accounts", value: (p: Plan) => amount(p.specs.accounts ?? null), rank: { score: (p: Plan) => asNumber(p.specs.accounts ?? null), better: "high" as const } }]
          : []),
        { label: "Websites", value: (p) => amount(p.specs.websites), rank: { score: (p) => asNumber(p.specs.websites), better: "high" } },
        { label: "Storage", value: (p) => `${gb(p.specs.storageGB)} ${p.specs.storageType ?? ""}`, rank: { score: (p) => p.specs.storageGB, better: "high" } },
        { label: "Renewal price per GB", value: (p) => (p.specs.storageGB ? usd(renewal(p) / p.specs.storageGB, 3) : "—"), rank: { score: (p) => (p.specs.storageGB ? renewal(p) / p.specs.storageGB : null), better: "low" } },
        { label: "Processor", value: (p) => p.specs.cpu?.model ?? "—" },
        { label: "CPU", value: (p) => cpuLabel(p.specs), rank: { score: (p) => p.specs.vcpu, better: "high" } },
        { label: "RAM", value: (p) => gb(p.specs.ramGB), rank: { score: (p) => p.specs.ramGB, better: "high" } },
        { label: "Bandwidth", value: (p) => bandwidth(p.specs.bandwidthGB), rank: { score: (p) => asNumber(p.specs.bandwidthGB), better: "high" } },
        { label: "Email accounts", value: (p) => amount(p.specs.emailAccounts), rank: { score: (p) => asNumber(p.specs.emailAccounts), better: "high" } },
      ],
    },
    {
      group: "Included",
      rows: featureList.map((f) => ({ label: FEATURES[f], value: (p: Plan) => (p.features.includes(f) ? "✓ Yes" : "—") })),
    },
  ];

  /** The ids that win a row, if the row ranks and the values differ. */
  const winners = (row: Row) => {
    if (!row.rank || picked.length < 2) return new Set<string>();
    const scored = picked.map((p) => ({ id: p.id, s: row.rank!.score(p) })).filter((x): x is { id: string; s: number } => x.s != null);
    if (scored.length < 2) return new Set<string>();
    const best = row.rank.better === "low" ? Math.min(...scored.map((x) => x.s)) : Math.max(...scored.map((x) => x.s));
    const win = scored.filter((x) => x.s === best);
    return win.length === scored.length ? new Set<string>() : new Set(win.map((x) => x.id));
  };

  const addable = plans.filter((p) => !picked.some((x) => x.id === p.id));
  const horizonLabel = HORIZONS.find((h) => h.months === horizon)!.label;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-32 pt-10 sm:px-6">
      <div className="eyebrow">Side by side</div>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Compare plans</h1>
      <p className="mb-5 text-sm text-muted">Up to {MAX_COMPARE} plans side by side. The best value in each row is marked.</p>

      {picked.length < MAX_COMPARE && (
        <label className="mb-6 flex max-w-md items-center gap-2 text-sm">
          <span className="shrink-0 text-muted">Add a plan</span>
          <select
            value=""
            onChange={(e) => e.target.value && compare.set([...picked.map((p) => p.id), e.target.value])}
            className="input select"
          >
            <option value="">Choose…</option>
            {providers.map((pr) => (
              <optgroup key={pr.id} label={pr.name}>
                {addable.filter((p) => p.providerId === pr.id).map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {categoryLabel(p.category)} · {usd(p.price.introMonthly)}/mo</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}

      {picked.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface/60 p-12 text-center text-muted">
          Nothing to compare yet. Tick plans in <Link href="/hosting" className="text-accent-ink underline">All plans</Link>, or add one above.
        </div>
      ) : (
        <>
          {picked.length >= 2 && (
            <section className="card mb-6 p-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold tracking-tight">What you would pay</h2>
                <div className="segmented" role="group" aria-label="Period">
                  {HORIZONS.map((h) => (
                    <button
                      key={h.months}
                      type="button"
                      onClick={() => setHorizon(h.months)}
                      aria-pressed={horizon === h.months}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>
              <CostBars
                caption={`Total cost over ${horizonLabel}, intro term plus renewals.`}
                bars={picked.map((p) => ({
                  id: p.id,
                  label: title(p),
                  value: costOver(p, horizon),
                  note:
                    p.price.termMonths > horizon
                      ? `The intro price needs a ${termLabel(p.price.termMonths).toLowerCase()}, paid upfront: ${p.price.termMonths - horizon} months beyond this period.`
                      : `${usd(effectiveMonthly(p, horizon))}/mo on average`,
                }))}
              />
            </section>
          )}

          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] table-fixed text-sm">
              <thead>
                <tr className="border-b border-line align-top">
                  <th className="w-52 p-3" />
                  {picked.map((p) => (
                    <th key={p.id} className="p-3 text-left font-normal">
                      <div className="flex items-center gap-1.5 text-xs text-muted"><ProviderLogo name={provider(p)?.name ?? ""} src={provider(p)?.favicon} size="xs" />{provider(p)?.name}</div>
                      <Link href={`/plans/${p.id}`} className="text-base font-semibold hover:text-accent-ink hover:underline">{p.name}</Link>
                      <div className="mt-1 flex items-center gap-2">
                        <SourceBadge plan={p} />
                        <button type="button" onClick={() => compare.toggle(p.id)} className="text-xs text-muted hover:text-text hover:underline">Remove</button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              {rows.filter((g) => g.rows.length).map((g) => (
                <tbody key={g.group}>
                  <tr>
                    <th colSpan={picked.length + 1} className="bg-surface-2 px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-muted">{g.group}</th>
                  </tr>
                  {g.rows.map((row) => {
                    const win = winners(row);
                    return (
                      <tr key={row.label} className="border-t border-line">
                        <th className="p-3 text-left font-normal text-muted">{row.label}</th>
                        {picked.map((p) => (
                          <td key={p.id} className={`p-3 tabular ${win.has(p.id) ? "bg-good-soft/70 font-medium" : ""}`}>
                            {row.value(p)}
                            {win.has(p.id) && <span className="ml-1.5 rounded-full bg-good px-1.5 py-0.5 text-[10px] font-semibold text-black">Best</span>}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
              <tbody>
                <tr className="border-t border-line">
                  <th className="p-3" />
                  {picked.map((p) => (
                    <td key={p.id} className="p-3">
                      <a href={`${p.url}?utm_source=hostingbids.com`} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-primary px-3 py-1.5">
                        View on {provider(p)?.name} ↗
                      </a>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
