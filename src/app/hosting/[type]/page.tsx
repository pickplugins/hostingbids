import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArchivePage, archiveMetadata } from "@/components/ArchivePage";
import { CATEGORIES, toCategory } from "@/lib/pricing";

type Props = PageProps<"/hosting/[type]">;

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ type: c.id }));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const category = toCategory((await params).type);
  return category ? archiveMetadata(searchParams, category) : {};
}

async function ForType({ params, searchParams }: Props) {
  const category = toCategory((await params).type);
  if (!category) notFound();
  return <ArchivePage searchParams={searchParams} category={category} />;
}

/* The type is read inside Suspense so that a link here opens at once; the known types are prerendered with their list. */
export default function HostingTypePage(props: Props) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 text-sm text-muted sm:px-6">Loading plans…</div>}>
      <ForType {...props} />
    </Suspense>
  );
}
