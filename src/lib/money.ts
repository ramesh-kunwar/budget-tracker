export type Currency = "NPR" | "USD";

const SYMBOLS: Record<Currency, string> = {
  NPR: "Rs.",
  USD: "$",
};

// Some symbols read better with a space before the amount ("Rs. 1,030"),
// others sit flush against it ("$1,030").
const SYMBOL_SEPARATOR: Record<Currency, string> = {
  NPR: " ",
  USD: "",
};

// NPR uses lakh/crore digit grouping, USD uses thousands.
const GROUPING_LOCALE: Record<Currency, string> = {
  NPR: "en-IN",
  USD: "en-US",
};

/** The bare symbol, e.g. for a standalone prefix next to an input field. */
export function currencySymbol(currency: Currency): string {
  return SYMBOLS[currency];
}

/**
 * All amounts are integers in minor units (paise/cents). Parsing and
 * formatting are the only places a decimal representation exists —
 * arithmetic never touches a float.
 */
export function parseAmountToMinor(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, fraction = ""] = trimmed.split(".");
  const minor =
    parseInt(whole, 10) * 100 + parseInt(fraction.padEnd(2, "0") || "0", 10);
  if (!Number.isSafeInteger(minor) || minor <= 0) return null;
  return minor;
}

export function formatMoney(amountMinor: number, currency: Currency): string {
  const negative = amountMinor < 0;
  const abs = Math.abs(amountMinor);
  const major = Math.trunc(abs / 100);
  const minor = abs % 100;
  const grouped = major.toLocaleString(GROUPING_LOCALE[currency]);
  const decimals = minor === 0 ? "" : `.${String(minor).padStart(2, "0")}`;
  return `${negative ? "−" : ""}${SYMBOLS[currency]}${SYMBOL_SEPARATOR[currency]}${grouped}${decimals}`;
}
