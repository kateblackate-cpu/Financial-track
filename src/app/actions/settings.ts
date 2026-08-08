"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSettingsRow } from "@/lib/data";

function parseNumber(value: FormDataEntryValue | null, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export async function updateSettings(formData: FormData) {
  // Каждое поле необязательно: экраны (Личные деньги, Настройки) отправляют
  // только те поля, которые редактируют сами, остальные остаются как в базе.
  const row = await getSettingsRow();

  const baseCurrency = formData.has("baseCurrency")
    ? String(formData.get("baseCurrency")).trim().toUpperCase()
    : row.baseCurrency;
  const taxRatePercent = formData.has("taxRatePercent")
    ? Math.min(Math.max(parseNumber(formData.get("taxRatePercent"), row.taxRatePercent), 0), 100)
    : row.taxRatePercent;
  const salaryAmount = formData.has("salaryAmount")
    ? Math.max(parseNumber(formData.get("salaryAmount"), row.salaryAmount), 0)
    : row.salaryAmount;
  const cushionGoalMonths = formData.has("cushionGoalMonths")
    ? Math.max(parseNumber(formData.get("cushionGoalMonths"), row.cushionGoalMonths), 0)
    : row.cushionGoalMonths;
  const basketLife = formData.has("basketLife")
    ? Math.max(parseNumber(formData.get("basketLife"), row.basketLife), 0)
    : row.basketLife;
  const basketCushion = formData.has("basketCushion")
    ? Math.max(parseNumber(formData.get("basketCushion"), row.basketCushion), 0)
    : row.basketCushion;
  const basketInvest = formData.has("basketInvest")
    ? Math.max(parseNumber(formData.get("basketInvest"), row.basketInvest), 0)
    : row.basketInvest;
  const basketDevelopment = formData.has("basketDevelopment")
    ? Math.max(parseNumber(formData.get("basketDevelopment"), row.basketDevelopment), 0)
    : row.basketDevelopment;
  const basketFree = formData.has("basketFree")
    ? Math.max(parseNumber(formData.get("basketFree"), row.basketFree), 0)
    : row.basketFree;

  const rates = { ...((row.exchangeRates as Record<string, number>) ?? {}) };
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("rate_")) {
      const code = key.slice("rate_".length).toUpperCase();
      const rate = Number(value);
      if (Number.isFinite(rate) && rate > 0) {
        rates[code] = rate;
      }
    }
  }
  rates[baseCurrency] = 1;

  await prisma.settings.update({
    where: { id: 1 },
    data: {
      baseCurrency,
      exchangeRates: rates,
      taxRatePercent,
      salaryAmount,
      cushionGoalMonths,
      basketLife,
      basketCushion,
      basketInvest,
      basketDevelopment,
      basketFree,
    },
  });
  revalidatePath("/", "layout");
}

export async function addCurrency(formData: FormData) {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const rate = Number(formData.get("rate"));
  if (!code || !Number.isFinite(rate) || rate <= 0) return;

  const row = await getSettingsRow();
  const rates = { ...((row.exchangeRates as Record<string, number>) ?? {}), [code]: rate };
  await prisma.settings.update({ where: { id: 1 }, data: { exchangeRates: rates } });
  revalidatePath("/", "layout");
}

export async function removeCurrency(formData: FormData) {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const row = await getSettingsRow();
  if (code === row.baseCurrency) return;
  const rates = { ...((row.exchangeRates as Record<string, number>) ?? {}) };
  delete rates[code];
  await prisma.settings.update({ where: { id: 1 }, data: { exchangeRates: rates } });
  revalidatePath("/", "layout");
}
