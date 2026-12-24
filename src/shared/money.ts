export interface Money {
  amountMinor: number;
  currency: string;
}

export function normalizeCurrency(currency: string): string {
  return currency.trim().toUpperCase();
}

export function isValidCurrency(currency: string): boolean {
  try {
    new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(0);
    return true;
  } catch {
    return false;
  }
}

export function currencyDecimals(currency: string): number {
  const normalized = normalizeCurrency(currency);
  if (!isValidCurrency(normalized)) throw new Error(`Unknown currency: ${currency}`);
  return (
    new Intl.NumberFormat("en-GB", { style: "currency", currency: normalized }).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}

/**
 * Parses a user-entered decimal amount into minor units without floating-point
 * arithmetic. A comma may be used as the single decimal separator.
 */
export function parseMoneyInput(amount: string, currency: string): Money | null {
  const normalizedCurrency = normalizeCurrency(currency);
  if (!isValidCurrency(normalizedCurrency)) return null;

  let value = amount.trim();
  if (!value) return null;
  if (value.includes(",") && value.includes(".")) return null;
  value = value.replace(",", ".");

  const decimalPlaces = currencyDecimals(normalizedCurrency);
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(value);
  if (!match) return null;
  const negative = match[1] === "-";
  const whole = match[2] as string;
  const fraction = match[3] ?? "";
  if (fraction.length > decimalPlaces) return null;

  const minorString = `${whole}${fraction.padEnd(decimalPlaces, "0")}`;
  const amountMinor = Number(minorString);
  if (!Number.isSafeInteger(amountMinor)) return null;
  return { amountMinor: negative ? -amountMinor : amountMinor, currency: normalizedCurrency };
}

export function moneyToInput(money: Money): string {
  const decimals = currencyDecimals(money.currency);
  const sign = money.amountMinor < 0 ? "-" : "";
  const digits = Math.abs(money.amountMinor).toString().padStart(decimals + 1, "0");
  if (decimals === 0) return `${sign}${digits}`;
  return `${sign}${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
}

export function formatMoney(money: Money, locale = "en-GB"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: normalizeCurrency(money.currency),
  }).format(money.amountMinor / 10 ** currencyDecimals(money.currency));
}

export function moneyFromParts(
  amountMinor: number | null,
  currency: string | null,
): Money | null {
  if (amountMinor === null || !currency) return null;
  return { amountMinor, currency: normalizeCurrency(currency) };
}
