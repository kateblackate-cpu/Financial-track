"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { restoreAll } from "@/lib/backup";
import { seedInitialData, wipeAllData } from "@/lib/seed";

const go = (key: "ok" | "err", msg: string): never => redirect(`/settings?${key}=${encodeURIComponent(msg)}#data`);

export async function restoreBackup(form: FormData) {
  await requireAuth();
  if (form.get("confirm") !== "on") go("err", "Подтвердите замену всех данных галочкой.");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) go("err", "Выберите файл экспорта (.json).");
  let ok = true;
  let msg = "";
  try {
    await restoreAll(JSON.parse(await (file as File).text()));
  } catch (e) {
    ok = false;
    msg = e instanceof Error ? e.message : "Не удалось прочитать файл";
  }
  revalidatePath("/", "layout");
  if (!ok) go("err", `Восстановление не удалось: ${msg}`);
  go("ok", "Данные восстановлены из резервной копии.");
}

export async function resetToSeed(form: FormData) {
  await requireAuth();
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "СБРОС") go("err", "Введите слово СБРОС для подтверждения.");
  await wipeAllData(prisma);
  await seedInitialData(prisma);
  revalidatePath("/", "layout");
  go("ok", "Все данные заменены начальными данными из ТЗ и Excel.");
}
