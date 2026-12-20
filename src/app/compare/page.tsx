import type { Metadata } from "next";
import { Suspense } from "react";
import { Compare } from "@/components/Compare";
import { getPlans, getProviders } from "@/lib/data";

export const metadata: Metadata = { title: "Compare plans", alternates: { canonical: "/compare" } };

/* ?plans=a,b,c makes a comparison shareable. */
async function WithPlans({ searchParams }: { searchParams: PageProps<"/compare">["searchParams"] }) {
  const { plans } = await searchParams;
  const ids = (Array.isArray(plans) ? plans.join(",") : (plans ?? "")).split(",").filter(Boolean);
  return <Compare plans={getPlans()} providers={getProviders()} initialIds={ids} />;
}

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-6 text-sm text-muted sm:px-6">Loading comparison…</div>}>
      <WithPlans searchParams={searchParams} />
    </Suspense>
  );
}
