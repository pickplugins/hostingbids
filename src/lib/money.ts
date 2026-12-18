// Plain money formatting, usable from server and client components.

export function formatMoney(value: number, code: string, digits: number) {
  if (code === "BDT") return `৳${value.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
  if (code === "BRL") return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: digits, maximumFractionDigits: digits });
  if (code === "PHP") return `₱${value.toLocaleString("en-PH", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
  if (code === "PKR") return `Rs ${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
  if (code === "INR") return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
  return value.toLocaleString("en-US", { style: "currency", currency: code, minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Taka and rupee amounts read better without paisa once they're over a few hundred. */
export const defaultDigits = (value: number, code: string) => ((code === "BDT" || code === "INR" || code === "PKR" || code === "PHP") && value >= 100 ? 0 : 2);

/** An amount exactly as the provider prices it, without conversion. */
export function formatNative(amount: number | null | undefined, currency: string) {
  if (amount == null) return "—";
  return formatMoney(amount, currency, defaultDigits(amount, currency));
}
