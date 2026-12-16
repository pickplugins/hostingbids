import type { Metadata } from "next";
import { Suspense } from "react";
import { Archive } from "@/components/Archive";
import { getPlans, getProviders } from "@/lib/data";
import { CATEGORIES, PAGE_SIZES } from "@/lib/pricing";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "All hosting plans" };

/* ?type=vps preselects a type, ?country=BD a company country, ?page=2&per=50 a page of results. The page shell is static; only this part waits on the URL. */
async function WithType({ searchParams }: { searchParams: PageProps<"/hosting">["searchParams"] }) {
  const { type, country, page, per } = await searchParams;
  const initialPage = Math.max(1, Math.floor(Number(page)) || 1);
  const initialPageSize = PAGE_SIZES.includes(Number(per)) ? Number(per) : PAGE_SIZES[0];
  const initial = CATEGORIES.find((c) => c.id === type)?.id as Category | undefined;
  const providers = getProviders();
  const initialCountry = providers.some((p) => p.country === country) ? (country as string) : undefined;
  return (
    <Archive
      key={`${initial ?? "all"}-${initialCountry ?? "any"}`}
      plans={getPlans()}
      providers={providers}
      initialCategory={initial}
      initialCountry={initialCountry}
      initialPage={initialPage}
      initialPageSize={initialPageSize}
    />
  );
}

export default function HostingPage({ searchParams }: PageProps<"/hosting">) {
  return (
    <Suspense fallback={<Archive plans={getPlans()} providers={getProviders()} />}>
      <WithType searchParams={searchParams} />
    </Suspense>
  );
}
