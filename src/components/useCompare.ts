"use client";

import { useCallback, useSyncExternalStore } from "react";

// The plans picked for comparison, kept in localStorage so the pick survives
// moving between the archive, plan pages and the compare page.
const KEY = "hostingpicker:compare";
export const MAX_COMPARE = 4;

const listeners = new Set<() => void>();
const EMPTY: string[] = [];
let cache: { raw: string | null; ids: string[] } = { raw: null, ids: EMPTY };

function read(): string[] {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    let ids: string[] = EMPTY;
    try {
      const parsed = JSON.parse(raw ?? "[]");
      if (Array.isArray(parsed)) ids = parsed.filter((x) => typeof x === "string").slice(0, MAX_COMPARE);
    } catch {
      /* ignore a corrupted value */
    }
    cache = { raw, ids };
  }
  return cache.ids;
}

function write(ids: string[]) {
  localStorage.setItem(KEY, JSON.stringify(ids));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCompare() {
  const ids = useSyncExternalStore(subscribe, read, () => EMPTY);

  const toggle = useCallback((id: string) => {
    const current = read();
    if (current.includes(id)) write(current.filter((x) => x !== id));
    else if (current.length < MAX_COMPARE) write([...current, id]);
  }, []);

  const set = useCallback((next: string[]) => write(next.slice(0, MAX_COMPARE)), []);
  const clear = useCallback(() => write([]), []);

  return { ids, toggle, set, clear, full: ids.length >= MAX_COMPARE };
}
