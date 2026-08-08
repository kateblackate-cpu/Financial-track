"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

function parseAmount(value: FormDataEntryValue | null): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export async function createExpense(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const currency = String(formData.get("currency") ?? "EUR").trim().toUpperCase();
  const amount = parseAmount(formData.get("amount"));
  const recurring = formData.get("recurring") === "on";
  const dateRaw = String(formData.get("date") ?? "");
  const date = dateRaw ? new Date(dateRaw) : new Date();

  if (!name) return;

  await prisma.expense.create({ data: { name, amount, currency, recurring, date } });
  revalidatePath("/", "layout");
}

export async function deleteExpense(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.expense.delete({ where: { id } });
  revalidatePath("/", "layout");
}
