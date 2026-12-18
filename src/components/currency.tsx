"use client";

import { createContext, useCallback, useContext, useSyncExternalStore } from "react";
import { defaultDigits, formatMoney } from "@/lib/money";
import type { Rates } from "@/lib/types";

// The display currency, kept in localStorage. All prices in the app are USD;
// they're converted here, at the rate saved with the collected data.
const KEY = "hostingpicker:currency";
export const CURRENCIES = [
  { code: "USD", label: "$ USD" },
  { code: "BDT", label: "৳ BDT" },
  { code: "INR", label: "₹ INR" },
  { code: "PKR", label: "Rs PKR" },
  { code: "BRL", label: "R$ BRL" },
  { code: "PHP", label: "₱ PHP" },
  { code: "GBP", label: "£ GBP" },
  { code: "CAD", label: "C$ CAD" },
] as const;
export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

const listeners = new Set<() => void>();
const read = (): CurrencyCode => {
  const saved = localStorage.getItem(KEY);
  return CURRENCIES.find((c) => c.code === saved)?.code ?? "USD";
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const RatesContext = createContext<Rates | null>(null);

export function CurrencyProvider({ rates, children }: { rates: Rates; children: React.ReactNode }) {
  return <RatesContext.Provider value={rates}>{children}</RatesContext.Provider>;
}

export function useCurrency() {
  const code = useSyncExternalStore(subscribe, read, () => "USD" as CurrencyCode);
  const set = useCallback((c: CurrencyCode) => {
    localStorage.setItem(KEY, c);
    listeners.forEach((l) => l());
  }, []);
  return { code, set };
}

/**
 * Formatters for the chosen currency.
 * money(usd)            a USD amount, shown in the display currency
 * native(amount, cur)   an amount in a plan's own currency, shown in the display currency
 */
export function useMoney() {
  const rates = useContext(RatesContext);
  const { code } = useCurrency();
  const rate = rates?.perUSD[code] ?? 1;

  const money = useCallback(
    (usd: number | null | undefined, digits?: number) => {
      if (usd == null || !Number.isFinite(usd)) return "—";
      const v = usd * rate;
      return formatMoney(v, code, digits ?? defaultDigits(v, code));
    },
     
    [rate, code],
  );

  const native = useCallback(
    (amount: number | null | undefined, currency: string, digits?: number) => {
      if (amount == null) return "—";
      const from = rates?.perUSD[currency] ?? 1;
      return money(amount / from, digits);
    },
    [money, rates],
  );

  return { money, native, code };
}

/** A USD amount shown in the display currency. For server components. */
export function Money({ usd, digits }: { usd: number | null | undefined; digits?: number }) {
  const { money } = useMoney();
  return <>{money(usd, digits)}</>;
}

export function CurrencySwitch() {
  const { code, set } = useCurrency();
  return (
    <select
      value={code}
      onChange={(e) => set(e.target.value as CurrencyCode)}
      aria-label="Currency"
      className="input select w-auto py-1.5 pl-2.5 text-xs font-medium"
    >
      {CURRENCIES.map((c) => (
        <option key={c.code} value={c.code}>
          {c.label}
        </option>
      ))}
    </select>
  );
}
