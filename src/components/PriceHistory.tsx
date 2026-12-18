"use client";

import { useState, useSyncExternalStore } from "react";
import type { PricePoint } from "@/lib/types";
import { useMoney } from "./currency";

const W = 640;
const H = 200;
const PAD = { top: 16, right: 64, bottom: 28, left: 48 };

/* Today's date, read only in the browser: the prerender sees null and ends the
   line at the last recorded change; hydration then extends it to today. */
const noSubscribe = () => () => {};
const todayIso = () => new Date().toISOString().slice(0, 10);
const noToday = () => null;

const fmtDate = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * Intro price over time as a step line (prices hold until they change), with a
 * crosshair tooltip and a table view. With one recorded point it says so
 * rather than drawing a flat line from nothing.
 */
export function PriceHistory({ points, currency }: { points: PricePoint[]; currency: string }) {
  const { native } = useMoney();
  const usd = (n: number | null) => native(n, currency);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const today = useSyncExternalStore(noSubscribe, todayIso, noToday);

  if (points.length === 0) return <p className="text-sm text-muted">No price recorded yet.</p>;

  const table = (
    <table className="mt-3 w-full text-sm">
      <thead className="text-left text-xs text-muted">
        <tr>
          <th className="py-1 font-medium">Date</th>
          <th className="py-1 text-right font-medium">Intro /mo</th>
          <th className="py-1 text-right font-medium">Renewal /mo</th>
        </tr>
      </thead>
      <tbody>
        {points.map((p) => (
          <tr key={p.date} className="border-t border-line">
            <td className="py-1">{fmtDate(p.date)}</td>
            <td className="py-1 text-right tabular">{usd(p.intro)}</td>
            <td className="py-1 text-right tabular">{usd(p.renewal)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  if (points.length === 1) {
    return (
      <div className="text-sm">
        <p className="text-muted">
          First recorded on {fmtDate(points[0].date)} at {usd(points[0].intro)}/mo. A line appears here once the price changes on a later collection run.
        </p>
        {table}
      </div>
    );
  }

  /* Extend the last price to today so the step reads as "still current". */
  const series = [...points, { ...points.at(-1)!, date: today && today > points.at(-1)!.date ? today : points.at(-1)!.date }];
  const t = series.map((p) => Date.parse(p.date));
  const t0 = t[0];
  /* Room after the last change, so a change made today still shows as a step. */
  const span = Math.max(t.at(-1)! - t0, 86400000);
  t[t.length - 1] += span * 0.05;
  const t1 = t.at(-1)!;
  const values = points.map((p) => p.intro);
  const vMax = Math.max(...values) * 1.15;
  const step = vMax > 50 ? 25 : vMax > 20 ? 10 : vMax > 8 ? 2 : 1;
  const top = Math.ceil(vMax / step) * step;
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step).filter((_, i, a) => a.length <= 6 || i % 2 === 0);

  const x = (ms: number) => PAD.left + ((ms - t0) / (t1 - t0)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - v / top) * (H - PAD.top - PAD.bottom);

  let d = `M${x(t[0])},${y(series[0].intro)}`;
  for (let i = 1; i < series.length; i++) d += ` H${x(t[i])} V${y(series[i].intro)}`;

  const last = points.at(-1)!;
  const hp = hover != null ? points[hover] : null;

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Intro price history, ${points.length} changes, now ${usd(last.intro)} a month`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          /* The whole plot is the hit area: pick the price in force under the cursor. */
          const box = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          let i = 0;
          while (i + 1 < points.length && x(Date.parse(points[i + 1].date)) <= px) i++;
          setHover(px < PAD.left - 8 || px > W - PAD.right + 8 ? null : i);
        }}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--muted)">{({ BDT: "৳", INR: "₹", PKR: "Rs ", BRL: "R$ ", PHP: "₱", GBP: "£", CAD: "C$ " } as Record<string, string>)[currency] ?? "$"}{v}</text>
          </g>
        ))}
        <text x={PAD.left} y={H - 8} fontSize={11} fill="var(--muted)">{fmtDate(points[0].date)}</text>
        <text x={W - PAD.right} y={H - 8} fontSize={11} fill="var(--muted)" textAnchor="end">Today</text>
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(t.at(-1)!)} cy={y(last.intro)} r={4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
        <text x={x(t.at(-1)!) + 8} y={y(last.intro)} dy="0.32em" fontSize={12} fill="var(--text)">{usd(last.intro)}</text>
        {hp && (
          <g pointerEvents="none">
            <line x1={x(Date.parse(hp.date))} x2={x(Date.parse(hp.date))} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--muted)" strokeWidth={1} />
            <circle cx={x(Date.parse(hp.date))} cy={y(hp.intro)} r={4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
          </g>
        )}
      </svg>
      <div className="min-h-5 text-xs text-muted" aria-live="polite">
        {hp ? `${fmtDate(hp.date)}: ${usd(hp.intro)}/mo intro, ${usd(hp.renewal)}/mo renewal` : "Hover the chart for each change."}
      </div>
      <button type="button" onClick={() => setShowTable((s) => !s)} className="mt-1 text-xs text-accent-ink underline-offset-2 hover:underline">
        {showTable ? "Hide table" : "Show as table"}
      </button>
      {showTable && table}
    </div>
  );
}
