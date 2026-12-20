import type { ReactNode } from "react";
import Link from "next/link";

/* Shared pieces of the written guides on the home page and the hosting type pages. */

export const GuideLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="font-medium text-accent-ink hover:underline">{children}</Link>
);

export interface Faq {
  q: string;
  a: ReactNode;
}

export function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="card mt-5 divide-y divide-line">
      {faqs.map((f) => (
        <details key={f.q} className="group px-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium hover:text-accent-ink [&::-webkit-details-marker]:hidden">
            <h3>{f.q}</h3>
            <span aria-hidden className="text-muted transition group-open:rotate-45">+</span>
          </summary>
          <p className="max-w-3xl pb-5 text-sm leading-relaxed text-pretty text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
