// Разбор CSV-выписки (Qonto и любые банки): автоопределение разделителя и колонок.

export function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === delim) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
}

const DATE_KEYS = ["date", "дата", "settlement date", "operation date", "value date", "date de l'opération", "date operation"];
const AMOUNT_KEYS = ["amount", "сумма", "montant", "amount (eur)", "amount (incl. vat)", "debit/credit"];
const DESC_KEYS = ["description", "описание", "label", "libellé", "libelle", "counterparty name", "counterparty", "reference", "note"];

function findCol(headers: string[], keys: string[]) {
  const h = headers.map((x) => x.toLowerCase().replace(/^﻿/, ""));
  for (const k of keys) {
    const i = h.indexOf(k);
    if (i >= 0) return i;
  }
  return h.findIndex((x) => keys.some((k) => x.includes(k)));
}

export function parseDate(s: string): string | null {
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

export function parseAmount(s: string): number | null {
  let t = s.replace(/[€\s ]/g, "");
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  const n = Number(t);
  return Number.isFinite(n) && t !== "" ? Math.round(n * 100) : null;
}

export interface ParsedRow {
  line: number;
  date: string | null;
  amountCents: number | null; // со знаком
  description: string;
  error?: string;
}

export function parseStatement(text: string): { rows: ParsedRow[]; error?: string } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return { rows: [], error: "Нужна строка заголовков и хотя бы одна строка данных." };
  const delim = (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? ";" : lines[0].includes("\t") ? "\t" : ",";
  const headers = splitCsvLine(lines[0], delim);
  const di = findCol(headers, DATE_KEYS);
  const ai = findCol(headers, AMOUNT_KEYS);
  const si = findCol(headers, DESC_KEYS);
  if (di < 0 || ai < 0) return { rows: [], error: `Не найдены колонки даты и суммы. Заголовки: ${headers.join(" | ")}` };
  const rows = lines.slice(1).map((l, idx) => {
    const cells = splitCsvLine(l, delim);
    const date = parseDate(cells[di] ?? "");
    const amountCents = parseAmount(cells[ai] ?? "");
    const r: ParsedRow = { line: idx + 2, date, amountCents, description: si >= 0 ? cells[si] ?? "" : "" };
    if (!date) r.error = "дата не распознана";
    else if (amountCents == null || amountCents === 0) r.error = "сумма не распознана";
    return r;
  });
  return { rows };
}

export function importHash(date: string, amountCents: number, description: string) {
  return `${date}|${amountCents}|${description.trim().toLowerCase()}`;
}
