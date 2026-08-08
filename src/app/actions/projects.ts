"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { ProjectStatus } from "@prisma/client";

function parseAmount(value: FormDataEntryValue | null): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function parseHours(value: FormDataEntryValue | null): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function parseStatus(value: FormDataEntryValue | null): ProjectStatus {
  const s = String(value ?? "PENDING");
  return s === "PAID" || s === "OVERDUE" || s === "PENDING" ? s : "PENDING";
}

export async function createProject(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const clientId = String(formData.get("clientId") ?? "");
  const currency = String(formData.get("currency") ?? "EUR").trim().toUpperCase();
  const amount = parseAmount(formData.get("amount"));
  const hoursSpent = parseHours(formData.get("hoursSpent"));
  const status = parseStatus(formData.get("status"));
  const paymentDateRaw = String(formData.get("paymentDate") ?? "");
  const paymentDate = paymentDateRaw ? new Date(paymentDateRaw) : null;

  if (!name || !clientId) return;

  await prisma.project.create({
    data: { name, clientId, amount, currency, hoursSpent, status, paymentDate },
  });
  revalidatePath("/", "layout");
}

export async function updateProjectStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = parseStatus(formData.get("status"));
  if (!id) return;
  await prisma.project.update({ where: { id }, data: { status } });
  revalidatePath("/", "layout");
}

export async function deleteProject(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.project.delete({ where: { id } });
  revalidatePath("/", "layout");
}
