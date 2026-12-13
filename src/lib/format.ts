// Форматирование для интерфейса. null → «неизвестно», никогда не «0».

export const UNKNOWN = "—";

export function eur(cents: number | null | undefined, opts: { precise?: boolean; sign?: boolean } = {}): string {
  if (cents == null) return UNKNOWN;
  const v = cents / 100;
  const s = Math.abs(v).toLocaleString("ru-RU", {
    minimumFractionDigits: opts.precise ? 2 : 0,
    maximumFractionDigits: opts.precise ? 2 : 0,
  });
  const sign = v < 0 ? "−" : opts.sign && v > 0 ? "+" : "";
  return `${sign}€${s}`;
}

export function eurRange(min: number | null, max: number | null): string {
  if (min == null && max == null) return "сумма неизвестна";
  if (min == null || max == null || min === max) return eur(min ?? max);
  return `${eur(min)}–${eur(max).replace("€", "")}`;
}

export function pct(r: number | null | undefined, digits = 0): string {
  if (r == null) return "N/A";
  return `${(r * 100).toLocaleString("ru-RU", { maximumFractionDigits: digits })}%`;
}

export function hours(minutes: number | null | undefined): string {
  if (minutes == null) return UNKNOWN;
  const h = minutes / 60;
  return `${h.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} ч`;
}

const MONTHS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const MONTHS_NOM = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

export function dateShort(iso: string | null | undefined): string {
  if (!iso) return UNKNOWN;
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${y !== 2026 && y !== 2027 ? ` ${y}` : ""}`;
}

export function dateFull(iso: string | null | undefined): string {
  if (!iso) return UNKNOWN;
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS_NOM[m - 1]} ${y}`;
}

export function monthShort(month: string): string {
  const [, m] = month.split("-").map(Number);
  return MONTHS[m - 1];
}
