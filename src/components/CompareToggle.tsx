"use client";

import Link from "next/link";
import { useCompare } from "./useCompare";

export function CompareToggle({ id }: { id: string }) {
  const { ids, toggle, full } = useCompare();
  const on = ids.includes(id);

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => toggle(id)}
        disabled={!on && full}
        className={`btn py-2 disabled:opacity-50 ${on ? "border border-accent bg-accent-soft text-accent-ink" : "btn-ghost"}`}
      >
        {on ? "✓ Added to compare" : full ? "Compare list is full" : "Add to compare"}
      </button>
      {ids.length >= 2 && (
        <Link href={`/compare?plans=${ids.join(",")}`} className="text-sm text-accent-ink underline-offset-2 hover:underline">
          Compare {ids.length} plans →
        </Link>
      )}
    </div>
  );
}
