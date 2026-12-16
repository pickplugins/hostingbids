import type { Plan } from "@/lib/types";

/** Where a price came from and how fresh it is. Never color alone: always a word. */
export function SourceBadge({ plan }: { plan: Plan }) {
  const date = plan.source.checkedAt ? new Date(plan.source.checkedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : null;

  if (plan.source.stale) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-warn-soft px-1.5 py-0.5 text-[11px] font-medium text-warn" title="The last collection failed; this price is from an earlier run.">
        Stale{date ? ` · ${date}` : ""}
      </span>
    );
  }
  if (plan.source.method === "manual") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-muted" title="Entered by hand from the provider's pricing page.">
        Manual{date ? ` · ${date}` : ""}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-good-soft px-1.5 py-0.5 text-[11px] font-medium text-good" title="Collected automatically from the provider's pricing page.">
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      Auto{date ? ` · ${date}` : ""}
    </span>
  );
}
