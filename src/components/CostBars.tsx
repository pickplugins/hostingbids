"use client";

import { useState } from "react";
import { useMoney } from "./currency";

export interface CostBar {
  id: string;
  label: string;
  value: number;
  note?: string;
}

/**
 * Horizontal bars, one series: thin rounded bars from a shared zero baseline,
 * value at the tip, row label at the left, a tooltip on hover or focus.
 */
export function CostBars({ bars, caption }: { bars: CostBar[]; caption: string }) {
  const [active, setActive] = useState<string | null>(null);
  const { money } = useMoney();
  const max = Math.max(...bars.map((b) => b.value), 1);
  const min = Math.min(...bars.map((b) => b.value));

  return (
    <figure>
      <figcaption className="mb-3 text-sm text-muted">{caption}</figcaption>
      <div className="space-y-2">
        {bars.map((b) => (
          <div
            key={b.id}
            className="group relative grid grid-cols-[minmax(110px,180px)_1fr] items-center gap-3 rounded py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            tabIndex={0}
            onMouseEnter={() => setActive(b.id)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(b.id)}
            onBlur={() => setActive(null)}
          >
            <span className="truncate text-sm" title={b.label}>{b.label}</span>
            <div className="flex items-center gap-2">
              <div
                className="h-3 rounded-r-[4px] bg-gradient-to-r from-accent to-accent-2 transition-opacity"
                style={{ width: `${Math.max((b.value / max) * 82, 1)}%`, opacity: active && active !== b.id ? 0.45 : 1 }}
              />
              <span className="text-sm tabular">
                {money(b.value, 0)}
                {b.value === min && bars.length > 1 && <span className="ml-1.5 text-xs font-medium text-good">Lowest</span>}
              </span>
            </div>
            {active === b.id && (
              <div role="tooltip" className="pointer-events-none absolute left-[190px] top-full z-10 mt-1 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-xl">
                <div className="font-medium">{b.label}</div>
                <div className="tabular">{money(b.value)}{b.value > min ? ` · ${money(b.value - min, 0)} more than the lowest` : ""}</div>
                {b.note && <div className="text-muted">{b.note}</div>}
              </div>
            )}
          </div>
        ))}
      </div>
    </figure>
  );
}
