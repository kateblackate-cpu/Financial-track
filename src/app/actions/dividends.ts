"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

function parseAmount(value: FormDataEntryValue | null): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export async function createDividend(formData: FormData) {
  const currency = String(formData.get("currency") ?? "EUR").trim().toUpperCase();
  const amount = parseAmount(formData.get("amount"));
  const dateRaw = String(formData.get("date") ?? "");
  const date = dateRaw ? new Date(dateRaw) : new Date();

  if (amount <= 0) return;

  await prisma.dividend.create({ data: { amount, currency, date } });
  revalidatePath("/", "layout");
}

export async function deleteDividend(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.dividend.delete({ where: { id } });
  revalidatePath("/", "layout");
}
