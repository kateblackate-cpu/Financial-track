"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { promoteReadyTasks, recomputeTaskMinutes } from "@/lib/tasks";
import { addDays, fromISO, toISO, todayParis, validateTaskTransition, weekStart, type TaskLite, type TaskStatus } from "@/lib/calc";

function back(form: FormData, key: "ok" | "err", msg: string): never {
  const raw = String(form.get("_back") ?? "/today");
  const url = new URL(raw.startsWith("/") ? raw : "/today", "http://x");
  url.searchParams.delete("ok");
  url.searchParams.delete("err");
  url.searchParams.set(key, msg);
  redirect(url.pathname + url.search);
}

async function loadGraph() {
  const all = await prisma.task.findMany({
    where: { archivedAt: null },
    select: { id: true, status: true, trigger: true, dependsOn: { select: { id: true } } },
  });
  return new Map<string, TaskLite>(all.map((t) => [t.id, { id: t.id, status: t.status, trigger: t.trigger, dependsOn: t.dependsOn.map((d) => d.id) }]));
}

const ERR: Record<string, string> = {
  evidence_required: "Укажите результат или ссылку — без этого задача не закрывается.",
  reason_required: "Укажите причину блокировки.",
  deps_not_done: "Сначала завершите задачи, от которых зависит эта.",
};

/** Смена статуса с проверкой правил: done → результат, blocked → причина, зависимости. */
export async function setTaskStatus(form: FormData) {
  await requireAuth();
  const id = String(form.get("id"));
  const status = String(form.get("status")) as TaskStatus;
  const evidence = String(form.get("evidence") ?? "").trim() || null;
  const reason = String(form.get("reason") ?? "").trim() || null;
  const minutes = Number(form.get("minutes") ?? 0);
  const graph = await loadGraph();
  const task = graph.get(id);
  if (!task) back(form, "err", "Задача не найдена");
  const err = validateTaskTransition(task, status, graph, { evidence, reason });
  if (err) back(form, "err", ERR[err]);

  await prisma.task.update({
    where: { id },
    data: {
      status,
      ...(evidence ? { evidence } : {}),
      ...(status === "BLOCKED" ? { blockedReason: reason } : {}),
      ...(status === "DONE" ? { completedAt: new Date() } : { completedAt: null }),
      ...(form.has("nextAction") ? { nextAction: String(form.get("nextAction")).trim() || null } : {}),
    },
  });
  if (Number.isFinite(minutes) && minutes > 0) {
    await prisma.timeLog.create({ data: { taskId: id, date: fromISO(todayParis()), minutes: Math.round(minutes) } });
    await recomputeTaskMinutes(id);
  }
  const promoted = await promoteReadyTasks();
  revalidatePath("/", "layout");
  back(form, "ok", status === "DONE" ? `Готово.${promoted.length ? ` Открыты следующие шаги: ${promoted.join(", ")}` : ""}` : "Статус обновлён");
}

/** Перенос срока — только с причиной; пишется в журнал. */
export async function postponeTask(form: FormData) {
  await requireAuth();
  const id = String(form.get("id"));
  const newDate = String(form.get("dueDate") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) back(form, "err", "Укажите новую дату");
  if (!reason) back(form, "err", "Перенос требует причины");
  const t = await prisma.task.findUniqueOrThrow({ where: { id } });
  const log = Array.isArray(t.postponeLog) ? t.postponeLog : [];
  await prisma.task.update({
    where: { id },
    data: {
      dueDate: fromISO(newDate),
      postponeLog: [...log, { from: toISO(t.dueDate), to: newDate, reason, at: todayParis() }],
      // если задача была в тройке недели, а новая дата за пределами недели — снимаем фокус
      ...(t.focusWeek && weekStart(newDate) !== toISO(t.focusWeek) ? { focusWeek: null } : {}),
    },
  });
  revalidatePath("/", "layout");
  back(form, "ok", "Срок перенесён");
}

export async function logTime(form: FormData) {
  await requireAuth();
  const id = String(form.get("id"));
  const minutes = Math.round(Number(form.get("minutes") ?? 0));
  if (!Number.isFinite(minutes) || minutes <= 0) back(form, "err", "Введите минуты");
  const date = String(form.get("date") ?? "") || todayParis();
  await prisma.timeLog.create({
    data: { taskId: id, date: fromISO(date), minutes, billable: form.get("billable") === "on", category: String(form.get("category") ?? "") || null },
  });
  await recomputeTaskMinutes(id);
  revalidatePath("/", "layout");
  back(form, "ok", `Записано ${minutes} мин`);
}

/** Тройка недели: не более трёх стратегических задач. */
export async function toggleFocus(form: FormData) {
  await requireAuth();
  const id = String(form.get("id"));
  const week = String(form.get("week") ?? weekStart(todayParis()));
  const t = await prisma.task.findUniqueOrThrow({ where: { id } });
  if (t.focusWeek && toISO(t.focusWeek) === week) {
    await prisma.task.update({ where: { id }, data: { focusWeek: null } });
  } else {
    const count = await prisma.task.count({ where: { focusWeek: fromISO(week), archivedAt: null, kind: "STRATEGIC" } });
    if (count >= 3) back(form, "err", "В неделе уже три стратегические задачи. Сначала уберите одну.");
    await prisma.task.update({ where: { id }, data: { focusWeek: fromISO(week) } });
  }
  revalidatePath("/", "layout");
  back(form, "ok", "Фокус недели обновлён");
}

/** Повторяющийся цикл (например, Visibility): копия задачи через неделю. */
export async function repeatTask(form: FormData) {
  await requireAuth();
  const id = String(form.get("id"));
  const t = await prisma.task.findUniqueOrThrow({ where: { id } });
  const base = toISO(t.dueDate) ?? todayParis();
  await prisma.task.create({
    data: {
      title: t.title,
      result: t.result,
      initiativeId: t.initiativeId,
      projectId: t.projectId,
      kind: t.kind,
      estimateMinutes: t.estimateMinutes,
      dueDate: fromISO(addDays(base, 7)),
      status: "READY",
      sortOrder: t.sortOrder,
    },
  });
  revalidatePath("/", "layout");
  back(form, "ok", "Копия создана через неделю");
}
