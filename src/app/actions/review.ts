"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { getSummary } from "@/lib/data";
import { addDays, fromISO, toISO } from "@/lib/calc";

const int = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

export async function closeWeek(form: FormData) {
  await requireAuth();
  const week = String(form.get("week"));
  const taskIds = form.getAll("taskIds").map(String).filter(Boolean);
  if (taskIds.length > 3) redirect(`/review?err=${encodeURIComponent("Не более трёх стратегических задач в неделю")}`);
  const s = await getSummary();
  const end = addDays(week, 6);
  const h90 = s.horizons[1];
  const snapshot = {
    takenAt: new Date().toISOString(),
    factMonthCents: s.factMonth.count ? s.factMonth.cents : null,
    factYearCents: s.factYear.count ? s.factYear.cents : null,
    signed90Cents: h90.w.signedCents,
    weighted90Cents: h90.w.weightedCents,
    reserveCents: s.reserve,
    recurringCents: s.recurring.cents,
    receivableCents: s.receivableCents,
    overdueInvoices: s.overdueInvoices.length,
    openDeals: s.openDeals.length,
    pipelineWeightedCents: s.dealPipeline.weightedCents,
    conversion: s.conversion.rate,
    tasksDone: s.tasks.filter((t) => t.completedAt && toISO(t.completedAt)! >= week && toISO(t.completedAt)! <= end).length,
    tasksOverdue: s.overdueTasks.length,
    plannedMinutes: s.capacity.plannedMinutes,
    availableMinutes: s.capacity.availableMinutes,
    monthTargetCents: s.forecast[0]?.targetCents ?? null,
    params: { social_rate: s.p.social_rate, personal_cost: s.p.personal_cost, business_cost: s.p.business_cost },
  };
  const data = {
    snapshot,
    inquiries: int(form.get("inquiries")),
    proposals: int(form.get("proposals")),
    sales: int(form.get("sales")),
    newContacts: int(form.get("newContacts")),
    digitalSales: int(form.get("digitalSales")),
    paidCollabs: int(form.get("paidCollabs")),
    hours: int(form.get("hours")),
    conclusions: String(form.get("conclusions") ?? "").trim() || null,
    blockers: String(form.get("blockers") ?? "").trim() || null,
    taskIds,
    approvedAt: new Date(),
  };
  const nextWeek = String(form.get("planWeek") ?? week);
  await prisma.$transaction([
    prisma.weeklyReview.upsert({ where: { weekStart: fromISO(week) }, create: { weekStart: fromISO(week), ...data }, update: data }),
    prisma.task.updateMany({ where: { focusWeek: fromISO(nextWeek), id: { notIn: taskIds } }, data: { focusWeek: null } }),
    prisma.task.updateMany({ where: { id: { in: taskIds } }, data: { focusWeek: fromISO(nextWeek) } }),
  ]);
  revalidatePath("/", "layout");
  redirect(`/review?ok=${encodeURIComponent("Неделя закрыта, snapshot сохранён, тройка задач утверждена")}`);
}
