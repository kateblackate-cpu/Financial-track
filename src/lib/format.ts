const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
};

export function currencySymbol(code: string): string {
  return CURRENCY_SYMBOLS[code] ?? code;
}

export function formatMoney(amount: number, currency: string): string {
  const symbol = currencySymbol(currency);
  const sign = amount < 0 ? "-" : "";
  const value = Math.abs(round2(amount)).toLocaleString("ru-RU", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return `${sign}${value} ${symbol}`;
}

export function formatMoneyPrecise(amount: number, currency: string): string {
  const symbol = currencySymbol(currency);
  const sign = amount < 0 ? "-" : "";
  const value = Math.abs(round2(amount)).toLocaleString("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${value} ${symbol}`;
}

export function formatPercent(value: number): string {
  return `${value.toLocaleString("ru-RU", { maximumFractionDigits: 1 })}%`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, 1));
  return date.toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
