import type { Metadata } from "next";
import { generatedAt, getProviders } from "@/lib/data";

export const metadata: Metadata = { title: "How it works", alternates: { canonical: "/about" } };

export default function AboutPage() {
  const providers = getProviders();

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="eyebrow">Method</div>
      <h1 className="mt-1 text-4xl font-semibold tracking-tight">How HostingBids works</h1>

      <section className="card mt-8 space-y-3 p-6 text-muted">
        <h2 className="text-lg font-semibold text-text">Where prices come from</h2>
        <p>
          A collector script visits each provider&apos;s public pricing page and reads the plans from it: the page&apos;s structured data where it has
          some, otherwise the plan cards&apos; text. The result is saved to <code className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em] text-text">data/hosting.json</code>, and
          every price change is added to <code className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em] text-text">data/history.json</code>.
        </p>
        <p>
          Some providers block automated requests. Their plans are entered by hand and marked <strong className="text-text">Manual</strong> with the
          date they were read. If a page stops loading or changes layout, the last good prices stay and are marked <strong className="text-text">Stale</strong>.
        </p>
      </section>

      <section className="card mt-4 space-y-3 p-6 text-muted">
        <h2 className="text-lg font-semibold text-text">How cost is worked out</h2>
        <p>
          Most shared and VPS hosts sell a low intro price that needs a long prepaid term, then renew at a much higher monthly rate. The total over a
          period is the intro price for the whole term, then the renewal price for every month after it. If the term is longer than the period you
          picked, the whole term still counts, because it is paid at checkout.
        </p>
        <p>Cloud servers bill monthly at one price, so their total is that price times the months.</p>
      </section>

      <section className="mt-10">
        <h2 className="mb-1 text-lg font-semibold">Collection status</h2>
        <p className="mb-3 text-sm text-muted">Last run {new Date(generatedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.</p>
        <ul className="card divide-y divide-line overflow-hidden text-sm">
          {providers.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span className="font-medium">{p.name}</span>
              <span className={p.status.method === "manual" ? "text-muted" : p.status.ok ? "text-good" : "text-warn"}>
                {p.status.method === "manual" ? "Manual entry" : p.status.ok ? "✓ Collected automatically" : `⚠ Collection failed: ${p.status.error}`}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
