"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { Provider } from "@/lib/types";
import { CountryTag } from "./CountryTag";
import { ProviderLogo } from "./ProviderLogo";

/* How many providers the sidebar lists as checkboxes; the rest are found through the search box. */
const SHOWN = 6;
/* The dropdown lists at most this many matches; typing narrows it. */
const MAX_MATCHES = 50;

/*
  The sidebar's Provider filter. With 180+ providers a checkbox each made
  the sidebar scroll for screens. Now it lists the few with the most plans,
  plus every provider already picked, and a search box opens a dropdown of
  the rest (name or country). Arrow keys move, Enter picks, Escape closes.
*/
export function ProviderPicker({
  providers,
  counts,
  selected,
  onToggle,
}: {
  providers: Provider[];
  counts: Record<string, number>;
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const byPlans = useMemo(
    () => [...providers].sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || a.name.localeCompare(b.name)),
    [providers, counts],
  );

  /* The top few, then any picked provider that isn't among them, so a choice never disappears. */
  const shown = useMemo(() => {
    const top = byPlans.slice(0, SHOWN);
    const extra = byPlans.filter((p) => selected.includes(p.id) && !top.includes(p));
    return [...top, ...extra];
  }, [byPlans, selected]);

  const matches = useMemo(() => {
    const q = text.trim().toLowerCase();
    const list = q ? byPlans.filter((p) => `${p.name} ${p.country}`.toLowerCase().includes(q)) : byPlans;
    return list.slice(0, MAX_MATCHES);
  }, [byPlans, text]);

  const pick = (p: Provider) => {
    onToggle(p.id);
    setText("");
    setActive(0);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (open && matches[active]) {
        e.preventDefault();
        pick(matches[active]);
      }
    } else if (e.key === "Escape" && open) {
      /* Close the dropdown only, not the mobile filter drawer around it. */
      e.stopPropagation();
      setOpen(false);
    }
  };

  const row = (p: Provider) => (
    <>
      <ProviderLogo name={p.name} src={p.favicon} size="xs" />
      <span className="truncate">{p.name}</span> <CountryTag code={p.country} />
      <span className="ml-auto text-xs text-muted tabular">{counts[p.id] ?? 0}</span>
    </>
  );

  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-center justify-between text-xs font-semibold tracking-wide text-muted uppercase">
        Provider
        {selected.length > 0 && <span className="font-normal tracking-normal normal-case tabular">{selected.length} selected</span>}
      </legend>

      <div className="space-y-0.5">
        {shown.map((p) => (
          <label key={p.id} className="-mx-1.5 flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-surface-2">
            <input type="checkbox" checked={selected.includes(p.id)} onChange={() => onToggle(p.id)} className="accent-[var(--accent)]" />
            {row(p)}
          </label>
        ))}
      </div>

      {providers.length > shown.length && (
        <div className="relative mt-2">
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && matches[active] ? `${listId}-${matches[active].id}` : undefined}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setActive(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            placeholder={`Search all ${providers.length} providers`}
            className="input"
          />
          {open && (
            <ul
              id={listId}
              role="listbox"
              aria-multiselectable="true"
              className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-md)]"
            >
              {matches.length === 0 && <li className="px-2 py-1.5 text-sm text-muted">No provider matches “{text.trim()}”</li>}
              {matches.map((p, i) => (
                <li
                  key={p.id}
                  id={`${listId}-${p.id}`}
                  role="option"
                  aria-selected={selected.includes(p.id)}
                  /* mousedown, not click: picking must not blur the input first and close the list. */
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(p);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${i === active ? "bg-surface-2" : ""}`}
                >
                  <span aria-hidden className={`grid size-4 shrink-0 place-items-center rounded border text-[10px] ${selected.includes(p.id) ? "border-accent bg-accent text-white" : "border-line-strong"}`}>
                    {selected.includes(p.id) ? "✓" : ""}
                  </span>
                  {row(p)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </fieldset>
  );
}
