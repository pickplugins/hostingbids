import { countryName } from "@/lib/countries";

/** A small country-code badge. Flag emoji don't render on Windows, so a code it is. */
export function CountryTag({ code, prefix = "Based in" }: { code: string; prefix?: string }) {
  if (!code) return null;
  return (
    <abbr
      title={`${prefix} ${countryName(code)}`}
      className="inline-block rounded-md bg-surface-2 px-1.5 align-middle font-mono text-[10px] font-medium leading-4 text-muted no-underline ring-1 ring-line ring-inset"
    >
      {code}
    </abbr>
  );
}
