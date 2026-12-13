// Все формулы K+ Business OS — чистые функции без обращения к базе.
// Суммы — в евроцентах, даты — строки "YYYY-MM-DD".
// null означает «неизвестно» и никогда не подменяется нулём молча:
// функции возвращают флаги, чтобы интерфейс мог это показать.

export type ISODate = string;

// ---------- Даты ----------

export function todayParis(now: Date = new Date()): ISODate {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function toISO(d: Date | null | undefined): ISODate | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export function fromISO(s: ISODate): Date {
  return new Date(`${s}T00:00:00Z`);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = fromISO(date);
  d.setUTCDate(d.getUTCDate() + days);
  return toISO(d)!;
}

export function weekStart(date: ISODate): ISODate {
  const d = fromISO(date);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = понедельник
  return addDays(date, -dow);
}

export function monthKey(date: ISODate): string {
  return date.slice(0, 7);
}

export function monthRange(month: string): { from: ISODate; to: ISODate } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function inRange(date: ISODate, from: ISODate, to: ISODate): boolean {
  return date >= from && date <= to;
}

// ---------- Типы ----------

export type TxType = "INCOME" | "EXPENSE" | "TAX" | "TRANSFER";

export interface TxLite {
  id: string;
  date: ISODate;
  type: TxType;
  amountCents: number;
  direction?: string | null;
  invoiceId?: string | null;
  paymentId?: string | null;
  contactId?: string | null;
}

export interface InvoiceLite {
  id: string;
  amountCents: number;
  dueDate: ISODate | null;
  status: "DRAFT" | "SENT" | "CANCELLED";
}

export type PaymentStatus = "EXPECTED" | "CONFIRMED" | "PAID" | "CANCELLED";

export interface PaymentLite {
  id: string;
  date: ISODate;
  amountCents: number;
  probability: number | null;
  status: PaymentStatus;
  contractActive: boolean;
}

export type DealStage = "NEW" | "QUALIFIED" | "CALL" | "PROPOSAL" | "NEGOTIATION" | "WON" | "LOST";

export interface DealLite {
  id: string;
  stage: DealStage;
  amountMinCents: number | null;
  amountMaxCents: number | null;
  probability: number | null;
  nextAction: string | null;
  nextDate: ISODate | null;
}

// ---------- Деньги: факт ----------

/** Факт выручки = денежные поступления от клиентов за период, без VAT. */
export function revenueFact(txs: TxLite[], from: ISODate, to: ISODate): { cents: number; count: number } {
  let cents = 0;
  let count = 0;
  for (const t of txs) {
    if (t.type === "INCOME" && inRange(t.date, from, to)) {
      cents += t.amountCents;
      count += 1;
    }
  }
  return { cents, count };
}

export function expensesFact(txs: TxLite[], from: ISODate, to: ISODate, types: TxType[] = ["EXPENSE", "TAX"]) {
  return txs
    .filter((t) => types.includes(t.type) && inRange(t.date, from, to))
    .reduce((s, t) => s + t.amountCents, 0);
}

/** Резерв считается только по фактическим переводам. */
export function reserveBalance(txs: TxLite[]): number {
  let total = 0;
  for (const t of txs) {
    if (t.type !== "TRANSFER") continue;
    if (t.direction === "to_reserve") total += t.amountCents;
    if (t.direction === "from_reserve") total -= t.amountCents;
  }
  return total;
}

// ---------- Счета ----------

export type InvoiceState = "DRAFT" | "OPEN" | "PARTIAL" | "PAID" | "OVERDUE" | "CANCELLED";

export function invoicePaidCents(invoiceId: string, txs: TxLite[]): number {
  return txs
    .filter((t) => t.type === "INCOME" && t.invoiceId === invoiceId)
    .reduce((s, t) => s + t.amountCents, 0);
}

export function invoiceState(inv: InvoiceLite, txs: TxLite[], today: ISODate) {
  const paid = invoicePaidCents(inv.id, txs);
  const remaining = Math.max(0, inv.amountCents - paid);
  let state: InvoiceState;
  if (inv.status === "CANCELLED") state = "CANCELLED";
  else if (inv.status === "DRAFT") state = "DRAFT";
  else if (remaining === 0) state = "PAID";
  else if (inv.dueDate && inv.dueDate < today) state = "OVERDUE";
  else if (paid > 0) state = "PARTIAL";
  else state = "OPEN";
  return { paid, remaining, state, overdue: state === "OVERDUE" };
}

// ---------- Pipeline / график платежей ----------

export function weighted(amountCents: number | null, probability: number | null): number | null {
  if (amountCents == null || probability == null) return null;
  return Math.round(amountCents * probability);
}

export function dealMidCents(d: Pick<DealLite, "amountMinCents" | "amountMaxCents">): number | null {
  const { amountMinCents: a, amountMaxCents: b } = d;
  if (a == null && b == null) return null;
  if (a == null) return b;
  if (b == null) return a;
  return Math.round((a + b) / 2);
}

export type PaymentClass = "paid" | "cancelled" | "signed" | "unsigned";

export function paymentRemaining(p: PaymentLite, txs: TxLite[]): number {
  const paid = txs
    .filter((t) => t.type === "INCOME" && t.paymentId === p.id)
    .reduce((s, t) => s + t.amountCents, 0);
  return Math.max(0, p.amountCents - paid);
}

export function paymentClass(p: PaymentLite, txs: TxLite[]): PaymentClass {
  if (p.status === "CANCELLED") return "cancelled";
  if (p.status === "PAID" || paymentRemaining(p, txs) === 0) return "paid";
  if (p.status === "CONFIRMED" || p.contractActive) return "signed";
  return "unsigned";
}

export interface WindowForecast {
  signedCents: number; // подписано, не оплачено
  weightedCents: number; // неподписанное × вероятность
  unweightedCents: number; // неподписанное без учёта вероятности (для справки)
  unestimatedCount: number; // вероятность не оценена
  unestimatedCents: number;
}

/** Ожидаемые поступления по дате оплаты в окне [from, to]. Договор и сделка не дублируются:
 *  каждый платёж — одна строка графика, класс определяется её статусом. */
export function forecastWindow(payments: PaymentLite[], txs: TxLite[], from: ISODate, to: ISODate): WindowForecast {
  const r: WindowForecast = { signedCents: 0, weightedCents: 0, unweightedCents: 0, unestimatedCount: 0, unestimatedCents: 0 };
  for (const p of payments) {
    if (!inRange(p.date, from, to)) continue;
    const cls = paymentClass(p, txs);
    const remaining = paymentRemaining(p, txs);
    if (cls === "signed") r.signedCents += remaining;
    if (cls === "unsigned") {
      r.unweightedCents += remaining;
      const w = weighted(remaining, p.probability);
      if (w == null) {
        r.unestimatedCount += 1;
        r.unestimatedCents += remaining;
      } else r.weightedCents += w;
    }
  }
  return r;
}

// ---------- Налоги и остатки ----------

export interface TaxParams {
  socialRate: number; // 0.26 — допущение
  incomeTaxRate: number | null; // null = не рассчитан
  businessCostCents: number;
  personalCostCents: number;
}

/** Остаток до подоходного налога = выручка × (1 − ставка) − бизнес-расходы. */
export function afterSocialCents(revenueCents: number, p: Pick<TaxParams, "socialRate" | "businessCostCents">): number {
  return Math.round(revenueCents * (1 - p.socialRate)) - p.businessCostCents;
}

/** Свободный остаток = предыдущая величина − личные расходы − подоходный налог (если известен). */
export function freeRemainder(revenueCents: number, p: TaxParams) {
  const before = afterSocialCents(revenueCents, p);
  const incomeTax = p.incomeTaxRate == null ? null : Math.round(revenueCents * p.incomeTaxRate);
  return {
    afterSocialCents: before,
    afterPersonalCents: before - p.personalCostCents,
    incomeTaxCents: incomeTax,
    incomeTaxUnknown: incomeTax == null,
    freeCents: before - p.personalCostCents - (incomeTax ?? 0),
  };
}

/** Минимальная выручка = (личные + бизнес) / (1 − соц. ставка − IR). */
export function minRevenueCents(p: TaxParams): number | null {
  const denom = 1 - p.socialRate - (p.incomeTaxRate ?? 0);
  if (denom <= 0) return null;
  return Math.round((p.personalCostCents + p.businessCostCents) / denom);
}

// ---------- Помесячный прогноз (лист Forecast) ----------

export interface ForecastRow {
  month: string;
  targetCents: number | null;
  pipelineWeightedCents: number;
  signedCents: number;
  unestimatedCount: number;
  factCents: number | null; // null — данных нет (не ноль)
  conditionalCents: number; // факт + подписано + взвешенное
  gapCents: number | null; // max(0, цель − условный прогноз)
  expensesCents: number;
  socialCents: number | null;
  incomeTaxCents: number | null;
  freeFlowCents: number | null;
  cumulativeCents: number | null;
}

export function monthlyForecast(
  months: string[],
  targets: Record<string, number>,
  payments: PaymentLite[],
  txs: TxLite[],
  p: TaxParams & { startingReserveCents: number },
): ForecastRow[] {
  let running = p.startingReserveCents;
  return months.map((month) => {
    const { from, to } = monthRange(month);
    const w = forecastWindow(payments, txs, from, to);
    const fact = revenueFact(txs, from, to);
    const factCents = fact.count === 0 ? null : fact.cents;
    const target = targets[month] ?? null;
    const conditional = (factCents ?? 0) + w.signedCents + w.weightedCents;
    const expenses = p.personalCostCents + p.businessCostCents;
    const social = factCents == null ? null : Math.round(factCents * p.socialRate);
    const ir = factCents == null || p.incomeTaxRate == null ? null : Math.round(factCents * p.incomeTaxRate);
    const free = factCents == null ? null : factCents - expenses - (social ?? 0) - (ir ?? 0);
    let cumulative: number | null = null;
    if (free != null) {
      running += free;
      cumulative = running;
    }
    return {
      month,
      targetCents: target,
      pipelineWeightedCents: w.weightedCents,
      signedCents: w.signedCents,
      unestimatedCount: w.unestimatedCount,
      factCents,
      conditionalCents: conditional,
      gapCents: target == null ? null : Math.max(0, target - conditional),
      expensesCents: expenses,
      socialCents: social,
      incomeTaxCents: ir,
      freeFlowCents: free,
      cumulativeCents: cumulative,
    };
  });
}

// ---------- Кассовый прогноз 30/90/365 ----------

export interface CashProjection {
  days: number;
  balanceKnown: boolean;
  signedInCents: number;
  weightedInCents: number;
  plannedOutCents: number; // личные + бизнес + соц. отчисления с ожидаемых поступлений + разовые
  balanceSignedCents: number | null; // остаток, если придут только подписанные
  balanceConditionalCents: number | null; // + взвешенные возможности
}

export function cashProjection(
  startBalanceCents: number | null,
  payments: PaymentLite[],
  txs: TxLite[],
  today: ISODate,
  days: number,
  p: TaxParams,
  oneOffOutCents = 0,
): CashProjection {
  const to = addDays(today, days);
  const w = forecastWindow(payments, txs, addDays(today, 1), to);
  const monthsFraction = days / 30.4375;
  const fixed = Math.round((p.personalCostCents + p.businessCostCents) * monthsFraction);
  const socialSigned = Math.round(w.signedCents * p.socialRate);
  const socialCond = Math.round((w.signedCents + w.weightedCents) * p.socialRate);
  const plannedOut = fixed + socialSigned + oneOffOutCents;
  const known = startBalanceCents != null;
  return {
    days,
    balanceKnown: known,
    signedInCents: w.signedCents,
    weightedInCents: w.weightedCents,
    plannedOutCents: plannedOut,
    balanceSignedCents: known ? startBalanceCents! + w.signedCents - plannedOut : null,
    balanceConditionalCents: known
      ? startBalanceCents! + w.signedCents + w.weightedCents - fixed - socialCond - oneOffOutCents
      : null,
  };
}

// ---------- Метрики ----------

export function ratio(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

export function dealConversion(deals: Pick<DealLite, "stage">[]) {
  const won = deals.filter((d) => d.stage === "WON").length;
  const lost = deals.filter((d) => d.stage === "LOST").length;
  return { won, lost, sample: won + lost, rate: ratio(won, won + lost) };
}

export function averageCheck(wonAmounts: number[]): number | null {
  if (wonAmounts.length === 0) return null;
  return Math.round(wonAmounts.reduce((a, b) => a + b, 0) / wonAmounts.length);
}

export interface ContractLite {
  status: "DRAFT" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  recurring: boolean;
  amountCents: number | null;
  periodMonths: number | null;
}

/** Регулярная выручка = месячная сумма активных повторяющихся контрактов. */
export function recurringMonthly(contracts: ContractLite[]) {
  let cents = 0;
  let unknown = 0;
  for (const c of contracts) {
    if (c.status !== "ACTIVE" || !c.recurring) continue;
    if (c.amountCents == null) unknown += 1;
    else cents += Math.round(c.amountCents / (c.periodMonths ?? 1));
  }
  return { cents, unknownCount: unknown };
}

/** Эффективная ставка = поступления / все часы проекта (€/ч). */
export function effectiveRate(receivedCents: number, minutes: number): number | null {
  if (minutes <= 0) return null;
  return Math.round(receivedCents / (minutes / 60));
}

export function digitalSales(orders: number, refunds: number) {
  return orders - refunds;
}

export function digitalConversion(purchases: number | null, visitors: number | null): number | null {
  if (purchases == null || visitors == null) return null;
  return ratio(purchases, visitors);
}

export type ExperimentVerdict = "insufficient" | "revise" | "extend" | "go" | "no-data";

/** Пороги теста предзаказа (гипотетические, ТЗ §7.E.6). */
export function experimentVerdict(visitors: number | null, purchases: number | null): ExperimentVerdict {
  if (visitors == null || purchases == null) return "no-data";
  if (visitors < 100) return "insufficient";
  if (purchases <= 2) return "revise";
  if (purchases <= 9) return "extend";
  return "go";
}

// ---------- Задачи ----------

export type TaskStatus = "BACKLOG" | "READY" | "IN_PROGRESS" | "BLOCKED" | "DONE" | "CANCELLED";

export interface TaskLite {
  id: string;
  status: TaskStatus;
  dependsOn: string[];
  trigger?: string | null;
  estimateMinutes?: number | null;
  dueDate?: ISODate | null;
}

export function initiativeProgress(tasks: Pick<TaskLite, "status">[]) {
  const relevant = tasks.filter((t) => t.status !== "CANCELLED");
  const done = relevant.filter((t) => t.status === "DONE").length;
  return { done, total: relevant.length, ratio: ratio(done, relevant.length) };
}

export function depsSatisfied(task: TaskLite, byId: Map<string, TaskLite>): boolean {
  return task.dependsOn.every((id) => {
    const dep = byId.get(id);
    return !dep || dep.status === "DONE" || dep.status === "CANCELLED";
  });
}

/** Задачи в backlog с зависимостями, которые все выполнены, переходят в ready.
 *  Задачи «по событию» (trigger) остаются в backlog — их запускает событие. */
export function tasksToPromote(tasks: TaskLite[]): string[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return tasks
    .filter((t) => t.status === "BACKLOG" && t.dependsOn.length > 0 && !t.trigger && depsSatisfied(t, byId))
    .map((t) => t.id);
}

export type TransitionError =
  | "evidence_required"
  | "reason_required"
  | "deps_not_done"
  | null;

export function validateTaskTransition(
  task: TaskLite,
  to: TaskStatus,
  byId: Map<string, TaskLite>,
  input: { evidence?: string | null; reason?: string | null },
): TransitionError {
  if (to === "DONE" && !input.evidence?.trim()) return "evidence_required";
  if (to === "BLOCKED" && !input.reason?.trim()) return "reason_required";
  if ((to === "READY" || to === "IN_PROGRESS" || to === "DONE") && !depsSatisfied(task, byId)) return "deps_not_done";
  return null;
}

// ---------- Ёмкость ----------

export function weekCapacity(availableHours: number, tasks: TaskLite[], week: ISODate) {
  const end = addDays(week, 6);
  const planned = tasks
    .filter(
      (t) =>
        t.dueDate &&
        inRange(t.dueDate, week, end) &&
        t.status !== "DONE" &&
        t.status !== "CANCELLED",
    )
    .reduce((s, t) => s + (t.estimateMinutes ?? 0), 0);
  const available = Math.round(availableHours * 60);
  return {
    plannedMinutes: planned,
    availableMinutes: available,
    utilization: ratio(planned, available),
    over: planned > available,
    overByMinutes: Math.max(0, planned - available),
  };
}

export function yearlyCapacityHours(weeklyHours: number, vacationWeeks: number) {
  return weeklyHours * (52 - vacationWeeks);
}

// ---------- Сделки ----------

export const OPEN_STAGES: DealStage[] = ["NEW", "QUALIFIED", "CALL", "PROPOSAL", "NEGOTIATION"];

export function isOpenDeal(d: Pick<DealLite, "stage">) {
  return OPEN_STAGES.includes(d.stage);
}

/** Открытая сделка без следующего шага или с просроченной датой. */
export function dealNeedsFollowUp(d: DealLite, today: ISODate): "missing" | "overdue" | null {
  if (!isOpenDeal(d)) return null;
  if (!d.nextAction || !d.nextDate) return "missing";
  if (d.nextDate < today) return "overdue";
  return null;
}

export function defaultProbability(stage: DealStage, probs: { early: number; proposal: number; final: number }): number | null {
  if (stage === "NEW" || stage === "QUALIFIED" || stage === "CALL") return probs.early;
  if (stage === "PROPOSAL") return probs.proposal;
  if (stage === "NEGOTIATION") return probs.final;
  if (stage === "WON") return 1;
  if (stage === "LOST") return 0;
  return null;
}
