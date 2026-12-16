"use client";

import { PAGE_SIZES } from "@/lib/pricing";

/** Page numbers to show: first, last, and two either side of the current page, with gaps as null. */
function pageList(current: number, total: number): (number | null)[] {
  const pages = new Set([1, total, current - 2, current - 1, current, current + 1, current + 2]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);
  const arrow = "grid h-9 min-w-9 place-items-center rounded-xl px-2.5 text-sm transition disabled:pointer-events-none disabled:opacity-40";

  return (
    <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted">
        Showing <span className="font-medium text-text tabular">{from}–{to}</span> of <span className="font-medium text-text tabular">{total}</span>
      </p>

      {pages > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} className={`${arrow} btn-ghost`} aria-label="Previous page">
            ←
          </button>
          {pageList(page, pages).map((p, i) =>
            p == null ? (
              <span key={`gap-${i}`} className="px-1 text-muted" aria-hidden>…</span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPage(p)}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`}
                className={`${arrow} tabular ${p === page ? "bg-accent font-semibold text-white" : "text-muted hover:bg-surface-2 hover:text-text"}`}
              >
                {p}
              </button>
            ),
          )}
          <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages} className={`${arrow} btn-ghost`} aria-label="Next page">
            →
          </button>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm">
        <span className="text-muted">Per page</span>
        <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} className="input select w-auto py-1.5">
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </label>
    </nav>
  );
}
