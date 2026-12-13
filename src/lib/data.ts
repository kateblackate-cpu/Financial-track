import { prisma } from "./prisma";
import { seedInitialData } from "./seed";
import {
  addDays,
  addMonths,
  cashProjection,
  dealConversion,
  dealMidCents,
  dealNeedsFollowUp,
  forecastWindow,
  freeRemainder,
  invoiceState,
  isOpenDeal,
  minRevenueCents,
  monthKey,
  monthRange,
  monthlyForecast,
  recurringMonthly,
  reserveBalance,
  revenueFact,
  toISO,
  todayParis,
  weekCapacity,
  weekStart,
  weighted,
  yearlyCapacityHours,
  type PaymentLite,
  type TaxParams,
  type TxLite,
} from "./calc";
import type { Option, RefName } from "./entities";

// ---------- Первый запуск ----------

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded() {
  const meta = await prisma.appMeta.findUnique({ where: { id: 1 } });
  if (meta?.seededAt) return;
  if (!seedPromise) {
    seedPromise = (async () => {
      const again = await prisma.appMeta.findUnique({ where: { id: 1 } });
      if (again?.seededAt) return;
      try {
        await seedInitialData(prisma);
      } catch (e) {
        seedPromise = null;
        throw e;
      }
    })();
  }
  await seedPromise;
}

// ---------- Допущения ----------

export type Params = Record<string, number | null>;

export async function getParams(): Promise<Params> {
  const rows = await prisma.parameter.findMany({ where: { archivedAt: null } });
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

const cents = (v: number | null | undefined) => (v == null ? null : Math.round(v * 100));

export function taxParams(p: Params): TaxParams {
  return {
    socialRate: p.social_rate ?? 0,
    incomeTaxRate: p.income_tax_rate ?? null,
    businessCostCents: cents(p.business_cost) ?? 0,
    personalCostCents: cents(p.personal_cost) ?? 0,
  };
}

// ---------- Загрузка финансов ----------

export async function loadFinance() {
  const [txRows, payRows, invRows, contracts, targets, planned] = await Promise.all([
    prisma.transaction.findMany({ where: { archivedAt: null }, orderBy: { date: "desc" }, include: { contact: true, invoice: true, payment: true } }),
    prisma.paymentSchedule.findMany({ where: { archivedAt: null }, orderBy: { date: "asc" }, include: { contract: true, deal: { include: { contact: true } } } }),
    prisma.invoice.findMany({ where: { archivedAt: null }, orderBy: { dueDate: "asc" }, include: { contact: true, contract: true } }),
    prisma.contract.findMany({ where: { archivedAt: null }, include: { contact: true, deal: true } }),
    prisma.monthlyTarget.findMany({ where: { archivedAt: null }, orderBy: { month: "asc" } }),
    prisma.plannedExpense.findMany({ where: { archivedAt: null } }),
  ]);
  const txs: TxLite[] = txRows.map((t) => ({
    id: t.id,
    date: toISO(t.date)!,
    type: t.type,
    amountCents: t.amountCents,
    direction: t.direction,
    invoiceId: t.invoiceId,
    paymentId: t.paymentId,
    contactId: t.contactId,
  }));
  const payments: PaymentLite[] = payRows.map((p) => ({
    id: p.id,
    date: toISO(p.date)!,
    amountCents: p.amountCents,
    probability: p.probability,
    status: p.status,
    contractActive: p.contract?.status === "ACTIVE",
  }));
  return { txRows, payRows, invRows, contracts, targets, planned, txs, payments };
}

export type Finance = Awaited<ReturnType<typeof loadFinance>>;

// ---------- Сводка (Dashboard, Today, Weekly snapshot) ----------

export async function getSummary(today = todayParis()) {
  await ensureSeeded();
  const p = await getParams();
  const tax = taxParams(p);
  const fin = await loadFinance();
  const [deals, tasks, partnerships, experiments, content, initiatives] = await Promise.all([
    prisma.deal.findMany({ where: { archivedAt: null }, include: { contact: true, service: true, contracts: true }, orderBy: { nextDate: "asc" } }),
    prisma.task.findMany({
      where: { archivedAt: null },
      include: { initiative: true, project: { include: { contact: true } }, dependsOn: { select: { id: true, code: true, status: true } }, dependents: { where: { archivedAt: null }, select: { id: true, code: true, status: true } } },
      orderBy: [{ dueDate: "asc" }, { sortOrder: "asc" }],
    }),
    prisma.partnership.findMany({ where: { archivedAt: null } }),
    prisma.experiment.findMany({ where: { archivedAt: null } }),
    prisma.content.findMany({ where: { archivedAt: null } }),
    prisma.initiative.findMany({ where: { archivedAt: null }, orderBy: { code: "asc" } }),
  ]);

  const month = monthKey(today);
  const mr = monthRange(month);
  const yearFrom = `${today.slice(0, 4)}-01-01`;

  const factMonth = revenueFact(fin.txs, mr.from, mr.to);
  const factYear = revenueFact(fin.txs, yearFrom, today);
  const factAll = revenueFact(fin.txs, "1900-01-01", "2999-12-31");

  const invoices = fin.invRows.map((inv) => ({
    row: inv,
    ...invoiceState({ id: inv.id, amountCents: inv.amountCents, dueDate: toISO(inv.dueDate), status: inv.status }, fin.txs, today),
  }));
  const overdueInvoices = invoices.filter((i) => i.overdue);
  const receivableCents = invoices.filter((i) => i.state !== "CANCELLED" && i.state !== "DRAFT").reduce((s, i) => s + i.remaining, 0);

  const horizons = [30, 90, 365].map((days) => {
    const w = forecastWindow(fin.payments, fin.txs, addDays(today, 1), addDays(today, days));
    const oneOff = fin.planned
      .filter((x) => !x.recurring && x.date && toISO(x.date)! > today && toISO(x.date)! <= addDays(today, days))
      .reduce((s, x) => s + x.amountCents, 0);
    const recurringExtra = fin.planned.filter((x) => x.recurring).reduce((s, x) => s + x.amountCents, 0);
    const cash = cashProjection(
      cents(p.bank_balance),
      fin.payments,
      fin.txs,
      today,
      days,
      { ...tax, businessCostCents: tax.businessCostCents + recurringExtra },
      oneOff,
    );
    const monthsCount = Math.round(days / 30.4375) || 1;
    const targetCents = Math.round((cents(p.revenue_target_min) ?? 0) * (days / 30.4375));
    return { days, monthsCount, w, cash, targetCents, targetMaxCents: Math.round((cents(p.revenue_target_max) ?? 0) * (days / 30.4375)) };
  });

  const cash30 = horizons[0].cash;
  const cashRisk: { level: "unknown" | "risk" | "ok"; text: string } = !cash30.balanceKnown
    ? { level: "unknown", text: "Остаток на счёте не внесён — кассовый разрыв нельзя оценить. Внесите остаток в Settings → допущения (задача A9)." }
    : cash30.balanceSignedCents! < 0
      ? {
          level: "risk",
          text: "При текущих подписанных поступлениях денег на 30 дней не хватает. Нужен альтернативный стабильный контракт/part-time и сокращение необязательных расходов.",
        }
      : { level: "ok", text: "На 30 дней хватает с учётом только подписанных поступлений." };

  const reserve = reserveBalance(fin.txs);
  const reserveTargets = [p.reserve_target_1, p.reserve_target_2, p.reserve_target_3].map(cents);

  // Pipeline по сделкам (CRM-представление; в помесячный прогноз идут строки графика).
  const openDeals = deals.filter((d) => isOpenDeal(d));
  const dealPipeline = openDeals.reduce(
    (acc, d) => {
      const mid = dealMidCents(d);
      const w = weighted(mid, d.probability);
      if (mid == null) acc.unknownAmount += 1;
      else if (w == null) acc.unestimated += 1;
      else acc.weightedCents += w;
      return acc;
    },
    { weightedCents: 0, unknownAmount: 0, unestimated: 0 },
  );
  const followUps = deals
    .map((d) => ({ deal: d, issue: dealNeedsFollowUp({ ...d, nextDate: toISO(d.nextDate) }, today) }))
    .filter((x) => x.issue);
  const conversion = dealConversion(deals);
  const recurring = recurringMonthly(fin.contracts);

  // Задачи
  // В воскресенье планируем следующую неделю.
  const ws = weekStart(today);
  const week = addDays(ws, 6) === today ? addDays(ws, 7) : ws;
  const taskLites = tasks.map((t) => ({
    id: t.id,
    status: t.status,
    dependsOn: t.dependsOn.map((d) => d.id),
    estimateMinutes: t.estimateMinutes,
    dueDate: toISO(t.dueDate),
  }));
  const capacity = weekCapacity(p.weekly_hours ?? 0, taskLites, week);
  const focus = tasks.filter((t) => t.focusWeek && toISO(t.focusWeek) === week && t.kind === "STRATEGIC");
  const openTasks = tasks.filter((t) => t.status !== "DONE" && t.status !== "CANCELLED");
  const overdueTasks = openTasks.filter((t) => t.dueDate && toISO(t.dueDate)! < today);
  const clientDeadlines = openTasks.filter((t) => t.kind === "CLIENT" || t.projectId);

  const initiativeProgress = initiatives.map((ini) => {
    const its = tasks.filter((t) => t.initiativeId === ini.id && t.status !== "CANCELLED");
    const done = its.filter((t) => t.status === "DONE").length;
    const next = its.find((t) => t.status === "IN_PROGRESS") ?? its.find((t) => t.status === "READY");
    return { ini, done, total: its.length, next };
  });

  // Помесячный прогноз: текущий месяц + 12 следующих.
  const months = Array.from({ length: 13 }, (_, i) => addMonths(month, i));
  const targetMap = Object.fromEntries(fin.targets.map((t) => [t.month, t.targetCents]));
  const forecast = monthlyForecast(months, targetMap, fin.payments, fin.txs, { ...tax, startingReserveCents: cents(p.starting_reserve) ?? 0 });

  const paidCollabs = partnerships.filter((x) => x.status === "paid" && (x.cashFeeCents ?? 0) > 0).length;
  const barterCount = partnerships.filter((x) => x.cashFeeCents == null || x.cashFeeCents === 0).length;

  return {
    today,
    week,
    month,
    p,
    tax,
    fin,
    deals,
    openDeals,
    tasks,
    focus,
    overdueTasks,
    clientDeadlines,
    partnerships,
    experiments,
    content,
    initiativeProgress,
    factMonth,
    factYear,
    factAll,
    invoices,
    overdueInvoices,
    receivableCents,
    horizons,
    cashRisk,
    reserve,
    reserveTargets,
    dealPipeline,
    followUps,
    conversion,
    recurring,
    capacity,
    forecast,
    minRevenue: minRevenueCents(tax),
    atTarget: freeRemainder(cents(p.revenue_target_max) ?? 0, tax),
    yearlyCapacity: yearlyCapacityHours(p.weekly_hours ?? 0, p.vacation_weeks ?? 0),
    paidCollabs,
    barterCount,
  };
}

export type Summary = Awaited<ReturnType<typeof getSummary>>;

// ---------- Опции для ссылочных полей ----------

export async function getRefOptions(): Promise<Record<RefName, Option[]>> {
  const [contacts, deals, contracts, invoices, payments, services, projects, goals, initiatives, tasks] = await Promise.all([
    prisma.contact.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" } }),
    prisma.deal.findMany({ where: { archivedAt: null }, orderBy: { title: "asc" } }),
    prisma.contract.findMany({ where: { archivedAt: null }, orderBy: { title: "asc" } }),
    prisma.invoice.findMany({ where: { archivedAt: null }, orderBy: { number: "asc" } }),
    prisma.paymentSchedule.findMany({ where: { archivedAt: null }, orderBy: { date: "asc" } }),
    prisma.service.findMany({ where: { archivedAt: null }, orderBy: { sortOrder: "asc" } }),
    prisma.project.findMany({ where: { archivedAt: null }, orderBy: { title: "asc" } }),
    prisma.goal.findMany({ where: { archivedAt: null }, orderBy: { sortOrder: "asc" } }),
    prisma.initiative.findMany({ where: { archivedAt: null }, orderBy: { code: "asc" } }),
    prisma.task.findMany({ where: { archivedAt: null }, include: { initiative: true }, orderBy: [{ initiativeId: "asc" }, { sortOrder: "asc" }] }),
  ]);
  return {
    contact: contacts.map((x) => ({ value: x.id, label: x.company && x.company !== x.name ? `${x.name} (${x.company})` : x.name })),
    deal: deals.map((x) => ({ value: x.id, label: x.title })),
    contract: contracts.map((x) => ({ value: x.id, label: x.title })),
    invoice: invoices.map((x) => ({ value: x.id, label: `№ ${x.number} — €${(x.amountCents / 100).toLocaleString("ru-RU")}` })),
    payment: payments.map((x) => ({ value: x.id, label: `${toISO(x.date)} · ${x.label}` })),
    service: services.map((x) => ({ value: x.id, label: x.name })),
    project: projects.map((x) => ({ value: x.id, label: x.title })),
    goal: goals.map((x) => ({ value: x.id, label: x.title })),
    initiative: initiatives.map((x) => ({ value: x.id, label: `${x.code}. ${x.title}` })),
    task: tasks.map((x) => ({ value: x.id, label: `${x.code ? x.code + " · " : ""}${x.title.slice(0, 70)}` })),
  };
}
