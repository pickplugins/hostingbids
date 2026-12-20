import type { Metadata } from "next";
import { Suspense } from "react";
import { Archive } from "@/components/Archive";
import { archiveDescription, archivePath, archiveTitle, countArchivePlans } from "@/lib/archiveTitle";
import { getPlans, getProviders } from "@/lib/data";
import { PAGE_SIZES } from "@/lib/pricing";
import type { Category } from "@/lib/types";

/* The plans list, shared by /hosting (every type) and /hosting/[type]. */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const companyCountry = (country: unknown) => getProviders().find((p) => p.country === country)?.country;

/* Type and ?country= name the page: "20 best VPS plans", "35 best hosting plans from Bangladesh". */
export async function archiveMetadata(searchParams: SearchParams, category?: Category): Promise<Metadata> {
  const { country, page, per } = await searchParams;
  const basedIn = companyCountry(country);
  const count = countArchivePlans(getPlans(), category, basedIn);
  const title = archiveTitle(count, category, basedIn);
  // Page numbers only match the canonical list at the default page size; past the end, the last page shows.
  const defaultSize = !PAGE_SIZES.includes(Number(per)) || Number(per) === PAGE_SIZES[0];
  const lastPage = Math.max(1, Math.ceil(count / PAGE_SIZES[0]));
  const pageNumber = defaultSize ? Math.min(lastPage, Math.max(1, Math.floor(Number(page)) || 1)) : 1;
  return {
    title,
    description: archiveDescription(count, category, basedIn),
    alternates: { canonical: archivePath(category, basedIn, pageNumber) },
    openGraph: { title },
  };
}

/* ?country=BD preselects a company country, ?page=2&per=50 a page of results. */
async function FromUrl({ searchParams, category }: { searchParams: SearchParams; category?: Category }) {
  const { country, page, per } = await searchParams;
  const initialCountry = companyCountry(country);
  return (
    <Archive
      key={`${category ?? "all"}-${initialCountry ?? "any"}`}
      plans={getPlans()}
      providers={getProviders()}
      initialCategory={category}
      initialCountry={initialCountry}
      initialPage={Math.max(1, Math.floor(Number(page)) || 1)}
      initialPageSize={PAGE_SIZES.includes(Number(per)) ? Number(per) : PAGE_SIZES[0]}
    />
  );
}

/** The page shell is static; only the list itself waits on the URL. */
export function ArchivePage({ searchParams, category }: { searchParams: SearchParams; category?: Category }) {
  return (
    <Suspense fallback={<Archive plans={getPlans()} providers={getProviders()} initialCategory={category} placeholder />}>
      <FromUrl searchParams={searchParams} category={category} />
    </Suspense>
  );
}
