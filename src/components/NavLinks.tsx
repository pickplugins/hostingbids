"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/hosting", label: "All plans", match: ["/hosting", "/plans"] },
  { href: "/compare", label: "Compare", match: ["/compare"] },
  { href: "/about", label: "How it works", match: ["/about"] },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <div className="flex items-center gap-1 text-sm">
      {LINKS.map((l) => {
        const active = l.match.some((m) => path === m || path.startsWith(`${m}/`));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-3 py-1.5 transition ${active ? "bg-accent-soft font-medium text-accent-ink" : "text-muted hover:bg-surface-2 hover:text-text"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </div>
  );
}
