"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { importHash, parseStatement } from "@/lib/csv";

export interface PreviewRow {
  line: number;
  date: string | null;
  amountCents: number | null;
  description: string;
  error?: string;
  duplicate: boolean;
  hash: string;
  type: "INCOME" | "EXPENSE";
}

export type ImportState =
  | { step: "idle" }
  | { step: "preview"; rows: PreviewRow[]; error?: string }
  | { step: "done"; created: number; skipped: number }
  | { step: "error"; error: string };

export async function previewCsv(_: ImportState, form: FormData): Promise<ImportState> {
  await requireAuth();
  const file = form.get("file");
  let text = String(form.get("text") ?? "");
  if (file instanceof File && file.size > 0) text = await file.text();
  if (!text.trim()) return { step: "error", error: "Загрузите файл или вставьте CSV." };
  const { rows, error } = parseStatement(text);
  if (error) return { step: "error", error };
  const hashes = rows.map((r) => (r.date && r.amountCents != null ? importHash(r.date, r.amountCents, r.description) : ""));
  const existing = await prisma.transaction.findMany({ where: { archivedAt: null }, select: { date: true, amountCents: true, type: true, description: true, importHash: true } });
  const known = new Set<string>();
  for (const t of existing) {
    if (t.importHash) known.add(t.importHash);
    const signed = t.type === "INCOME" ? t.amountCents : -t.amountCents;
    known.add(importHash(t.date.toISOString().slice(0, 10), signed, t.description ?? ""));
  }
  const seen = new Set<string>();
  return {
    step: "preview",
    rows: rows.map((r, i) => {
      const h = hashes[i];
      const duplicate = !!h && (known.has(h) || seen.has(h));
      if (h) seen.add(h);
      return { ...r, duplicate, hash: h, type: (r.amountCents ?? 0) >= 0 ? "INCOME" : "EXPENSE" };
    }),
  };
}

export async function confirmCsv(_: ImportState, form: FormData): Promise<ImportState> {
  await requireAuth();
  const rows = JSON.parse(String(form.get("rows") ?? "[]")) as PreviewRow[];
  let created = 0;
  let skipped = 0;
  for (const r of rows) {
    if (form.get(`use_${r.line}`) !== "on" || !r.date || r.amountCents == null) {
      skipped++;
      continue;
    }
    const type = String(form.get(`type_${r.line}`) ?? r.type) as "INCOME" | "EXPENSE" | "TAX" | "TRANSFER";
    await prisma.transaction.create({
      data: {
        date: new Date(`${r.date}T00:00:00Z`),
        type,
        amountCents: Math.abs(r.amountCents),
        description: r.description || null,
        source: "csv",
        importHash: r.hash,
        reconciled: true,
        direction: type === "TRANSFER" ? "other" : null,
      },
    });
    created++;
  }
  revalidatePath("/", "layout");
  return { step: "done", created, skipped };
}
