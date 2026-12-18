import Link from "next/link";
import type { Provider } from "@/lib/types";
import { CountryTag } from "@/components/CountryTag";
import { ProviderLogo } from "@/components/ProviderLogo";

/** A provider in the directory grids (home page and /providers). */
export function ProviderCard({ provider: p, planCount }: { provider: Provider; planCount: number }) {
  return (
    <Link href={`/providers/${p.id}`} className="card card-hover flex flex-col p-4">
      <div className="flex items-center gap-2.5">
        <ProviderLogo name={p.name} src={p.favicon} />
        <span className="font-medium">{p.name}</span>
        <CountryTag code={p.country} />
      </div>
      <div className="mt-3 text-sm text-muted">{p.summary}</div>
      <div className="mt-auto pt-3 text-xs font-medium text-muted">{planCount} plans</div>
    </Link>
  );
}
