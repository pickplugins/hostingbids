"use client";

import Link from "next/link";
import type { Plan, Provider } from "@/lib/types";
import { MAX_COMPARE, useCompare } from "./useCompare";

/** Sticky tray listing the plans picked for comparison. */
export function CompareBar({ plans, providers }: { plans: Plan[]; providers: Provider[] }) {
  const { ids, toggle, clear } = useCompare();
  const picked = ids.map((id) => plans.find((p) => p.id === id)).filter((p): p is Plan => !!p);
  if (!picked.length) return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-20 px-4">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface/90 px-4 py-3 shadow-2xl shadow-black/10 backdrop-blur-xl">
        <span className="flex items-center gap-2 text-sm font-medium">
          <span className="grid size-6 place-items-center rounded-full bg-accent text-xs text-white tabular">{picked.length}</span>
          of {MAX_COMPARE} to compare
        </span>
        {picked.map((p) => (
          <span key={p.id} className="flex items-center gap-1 rounded-full bg-surface-2 py-1 pl-3 pr-1 text-xs ring-1 ring-line ring-inset">
            {providers.find((x) => x.id === p.providerId)?.name} {p.name}
            <button
              type="button"
              onClick={() => toggle(p.id)}
              className="rounded-full px-1.5 text-muted hover:bg-line hover:text-text"
              aria-label={`Remove ${p.name}`}
            >
              ×
            </button>
          </span>
        ))}
        <button type="button" onClick={clear} className="text-xs text-muted underline-offset-2 hover:underline">
          Clear
        </button>
        <Link
          href={`/compare?plans=${picked.map((p) => p.id).join(",")}`}
          className={`btn btn-primary ml-auto py-2 ${picked.length < 2 ? "pointer-events-none opacity-50" : ""}`}
          aria-disabled={picked.length < 2}
        >
          {picked.length < 2 ? "Pick one more" : "Compare now"}
        </Link>
      </div>
    </div>
  );
}
