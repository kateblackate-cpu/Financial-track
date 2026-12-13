"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { ENTITIES, getFields, isEntity, parseField, type EntityName } from "@/lib/entities";
import { isOpenDeal, toISO, todayParis, validateTaskTransition, type TaskLite, type TaskStatus, type DealStage } from "@/lib/calc";
import { promoteReadyTasks, recomputeTaskMinutes } from "@/lib/tasks";

class UserError extends Error {}

function backUrl(form: FormData, key: "ok" | "err", message: string) {
  const back = String(form.get("_back") ?? "/today");
  const safe = back.startsWith("/") ? back : "/today";
  const url = new URL(safe, "http://x");
  url.searchParams.delete("ok");
  url.searchParams.delete("err");
  url.searchParams.set(key, message);
  return url.pathname + url.search + (form.get("_hash") ? `#${form.get("_hash")}` : "");
}

// Prisma-делегат по имени модели (реестр гарантирует допустимые имена).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function delegate(entity: EntityName): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (prisma as any)[ENTITIES[entity].model];
}

const TASK_ERRORS: Record<string, string> = {
  evidence_required: "Чтобы отметить задачу выполненной, укажите результат или ссылку.",
  reason_required: "Для статуса Blocked укажите причину.",
  deps_not_done: "Сначала завершите задачи, от которых зависит эта.",
};

export async function saveEntity(form: FormData) {
  await requireAuth();
  const entityName = String(form.get("_entity") ?? "");
  const id = String(form.get("_id") ?? "") || null;
  let message = "Сохранено";
  try {
    if (!isEntity(entityName)) throw new UserError("Неизвестный тип записи");
    const fields = getFields(entityName);
    const data: Record<string, unknown> = {};
    const virtual: Record<string, unknown> = {};
    for (const f of fields) {
      // Частичные формы (например, быстрая смена этапа) отправляют не все поля.
      if (!form.has(f.name) && f.type !== "bool" && f.type !== "refmulti") continue;
      if (f.type === "bool" && !form.has(`_has_${f.name}`)) continue;
      if (f.type === "refmulti" && !form.has(`_has_${f.name}`)) continue;
      const { value, error } = parseField(f, form);
      if (error) throw new UserError(error);
      if (f.virtual) virtual[f.name] = value;
      else data[f.name] = value;
    }

    if (entityName === "task") await taskHook(id, data, virtual);
    if (entityName === "deal") await dealHook(id, data);
    if (entityName === "transaction") transactionHook(data);
    if (entityName === "parameter" && !id) throw new UserError("Допущения можно только редактировать");

    if (entityName === "task" && Array.isArray(data.dependsOn)) {
      const ids = (data.dependsOn as string[]).filter((d) => d !== id);
      data.dependsOn = { set: ids.map((x) => ({ id: x })) };
      if (!id) data.dependsOn = { connect: ids.map((x) => ({ id: x })) };
    }

    if (id) await delegate(entityName).update({ where: { id }, data });
    else await delegate(entityName).create({ data });

    if (entityName === "task") {
      const promoted = await promoteReadyTasks();
      if (promoted.length) message = `Сохранено. Готовы к работе: ${promoted.join(", ")}`;
    }
    if (entityName === "timeLog" && data.taskId) await recomputeTaskMinutes(String(data.taskId));
  } catch (e) {
    if (e instanceof UserError) redirect(backUrl(form, "err", e.message));
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      redirect(backUrl(form, "err", "Такая запись уже существует (уникальное поле)."));
    }
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(backUrl(form, "ok", message));
}

async function taskHook(id: string | null, data: Record<string, unknown>, virtual: Record<string, unknown>) {
  const all = await prisma.task.findMany({
    where: { archivedAt: null },
    select: { id: true, status: true, trigger: true, dueDate: true, dependsOn: { select: { id: true } } },
  });
  const byId = new Map<string, TaskLite>(
    all.map((t) => [t.id, { id: t.id, status: t.status, trigger: t.trigger, dependsOn: t.dependsOn.map((d) => d.id) }]),
  );
  const existing = id ? byId.get(id) : undefined;
  const deps = Array.isArray(data.dependsOn) ? (data.dependsOn as string[]) : existing?.dependsOn ?? [];
  const current: TaskLite = { id: id ?? "new", status: existing?.status ?? "BACKLOG", dependsOn: deps };
  const status = (data.status as TaskStatus | undefined) ?? current.status;
  if (status !== current.status || !id) {
    const err = validateTaskTransition(current, status, byId, {
      evidence: (data.evidence as string) ?? (await prisma.task.findUnique({ where: { id: id ?? "" } }))?.evidence,
      reason: (data.blockedReason as string) ?? null,
    });
    if (err && !(err === "deps_not_done" && status === "BACKLOG")) throw new UserError(TASK_ERRORS[err]);
    if (status === "DONE") data.completedAt = new Date();
    else data.completedAt = null;
  }
  // Перенос срока позже требует причины и пишется в журнал.
  if (id && data.dueDate !== undefined) {
    const prev = all.find((t) => t.id === id)?.dueDate;
    const next = data.dueDate as Date | null;
    if (prev && next && next > prev) {
      const reason = String(virtual.postponeReason ?? "").trim();
      if (!reason) throw new UserError("Срок сдвигается позже — укажите причину переноса.");
      const row = await prisma.task.findUniqueOrThrow({ where: { id }, select: { postponeLog: true } });
      const log = Array.isArray(row.postponeLog) ? row.postponeLog : [];
      data.postponeLog = [...log, { from: toISO(prev), to: toISO(next), reason, at: todayParis() }];
    }
  }
}

async function dealHook(id: string | null, data: Record<string, unknown>) {
  const existing = id ? await prisma.deal.findUnique({ where: { id }, include: { contracts: true, payments: true } }) : null;
  const merged = { ...existing, ...data } as Record<string, unknown>;
  const stage = (merged.stage as DealStage) ?? "NEW";
  if (isOpenDeal({ stage }) && (!merged.nextAction || !merged.nextDate)) {
    throw new UserError("У открытой сделки должен быть следующий шаг и дата.");
  }
  if (stage === "WON") {
    const hasProof = (existing?.contracts.length ?? 0) > 0 || !!merged.wonConfirmation;
    const hasSchedule = (existing?.payments.filter((p) => p.status !== "CANCELLED").length ?? 0) > 0;
    if (!hasProof || !hasSchedule) {
      throw new UserError(
        "Won требует договора или подтверждения и графика оплаты: добавьте договор/подтверждение и хотя бы один платёж в графике (Finance → Pipeline).",
      );
    }
  }
  if (stage === "LOST" && !merged.lostReason) throw new UserError("Укажите причину проигрыша.");
}

function transactionHook(data: Record<string, unknown>) {
  if (data.type === "TRANSFER" && !data.direction) throw new UserError("Для перевода укажите направление (в резерв / из резерва / другое).");
  if (data.type !== "INCOME") {
    data.invoiceId = null;
    data.paymentId = null;
  }
  if ((data.amountCents as number) < 0) throw new UserError("Сумма должна быть положительной; тип операции задаёт направление.");
}

export async function archiveEntity(form: FormData) {
  await requireAuth();
  const entityName = String(form.get("_entity") ?? "");
  const id = String(form.get("_id") ?? "");
  if (!isEntity(entityName) || !id || entityName === "parameter") redirect(backUrl(form, "err", "Нельзя удалить эту запись"));
  const row = await delegate(entityName).update({ where: { id }, data: { archivedAt: new Date() } });
  if (entityName === "timeLog" && row.taskId) await recomputeTaskMinutes(row.taskId);
  if (entityName === "task") await promoteReadyTasks();
  revalidatePath("/", "layout");
  redirect(backUrl(form, "ok", "Перенесено в архив"));
}
