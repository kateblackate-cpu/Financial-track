import type {
  ProjectData,
  ExpenseData,
  DividendData,
  SettingsData,
  BasketPercentages,
} from "./types";

/**
 * Чистые функции расчётного модуля. Никакого доступа к БД, никакого I/O —
 * только детерминированные вычисления над переданными данными. Это позволяет
 * покрыть все формулы тестами и переиспользовать их и на сервере, и в
 * интерактивных сценариях на клиенте (Экран 6).
 */

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function monthKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function addMonths(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const total = y * 12 + (m - 1) + delta;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, "0")}`;
}

export function convertToBase(
  amount: number,
  currency: string,
  settings: Pick<SettingsData, "baseCurrency" | "exchangeRates">
): number {
  if (currency === settings.baseCurrency) return amount;
  const rate = settings.exchangeRates[currency];
  // Неизвестная валюта в настройках — считаем курс 1:1, чтобы не терять
  // сумму молча и не падать в NaN. Интерфейс отдельно предупредит об этом.
  if (!rate || !Number.isFinite(rate)) return amount;
  return amount * rate;
}

export interface BasketAmounts {
  life: number;
  cushion: number;
  invest: number;
  development: number;
  free: number;
}

export interface BasketWarning {
  isValid: boolean;
  sum: number;
  diff: number;
}

export function checkBasketSum(baskets: BasketPercentages): BasketWarning {
  const sum = round2(
    baskets.life + baskets.cushion + baskets.invest + baskets.development + baskets.free
  );
  const diff = round2(100 - sum);
  return { isValid: Math.abs(diff) < 0.01, sum, diff };
}

export function computeBasketAmounts(
  salaryAmount: number,
  baskets: BasketPercentages
): BasketAmounts {
  const pct = (p: number) => round2((salaryAmount * Math.max(p, 0)) / 100);
  return {
    life: pct(baskets.life),
    cushion: pct(baskets.cushion),
    invest: pct(baskets.invest),
    development: pct(baskets.development),
    free: pct(baskets.free),
  };
}

// ── Проекты и доход ─────────────────────────────────────────────────────

export function projectsInMonth(projects: ProjectData[], month: string): ProjectData[] {
  return projects.filter((p) => p.paymentDate && monthKey(p.paymentDate) === month);
}

export function revenueForMonth(
  projects: ProjectData[],
  settings: Pick<SettingsData, "baseCurrency" | "exchangeRates">,
  month: string
): number {
  return round2(
    projectsInMonth(projects, month)
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + convertToBase(p.amount, p.currency, settings), 0)
  );
}

export function expectedRevenueForMonth(
  projects: ProjectData[],
  settings: Pick<SettingsData, "baseCurrency" | "exchangeRates">,
  month: string
): number {
  return round2(
    projectsInMonth(projects, month)
      .filter((p) => p.status === "PENDING" || p.status === "OVERDUE")
      .reduce((sum, p) => sum + convertToBase(p.amount, p.currency, settings), 0)
  );
}

export function averageInvoiceAmount(
  projects: ProjectData[],
  settings: Pick<SettingsData, "baseCurrency" | "exchangeRates">
): number {
  if (projects.length === 0) return 0;
  const total = projects.reduce(
    (sum, p) => sum + convertToBase(p.amount, p.currency, settings),
    0
  );
  return round2(total / projects.length);
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function isOverdue(project: ProjectData, asOf: Date, thresholdDays = 14): boolean {
  if (project.status === "PAID") return false;
  if (!project.paymentDate) return false;
  const daysLate = (asOf.getTime() - project.paymentDate.getTime()) / DAY_MS;
  return daysLate > thresholdDays;
}

// ── Расходы бизнеса и налоговый резерв ──────────────────────────────────

export function isExpenseActiveInMonth(expense: ExpenseData, month: string): boolean {
  const expenseMonth = monthKey(expense.date);
  if (expense.recurring) return expenseMonth <= month;
  return expenseMonth === month;
}

export function expensesForMonth(
  expenses: ExpenseData[],
  settings: Pick<SettingsData, "baseCurrency" | "exchangeRates">,
  month: string
): number {
  return round2(
    expenses
      .filter((e) => isExpenseActiveInMonth(e, month))
      .reduce((sum, e) => sum + convertToBase(e.amount, e.currency, settings), 0)
  );
}

export function taxReserveForRevenue(revenue: number, taxRatePercent: number): number {
  const rate = Math.min(Math.max(taxRatePercent, 0), 100) / 100;
  return round2(Math.max(revenue, 0) * rate);
}

export function companyProfit(
  revenue: number,
  taxReserve: number,
  businessExpenses: number
): number {
  return round2(revenue - taxReserve - businessExpenses);
}

export function dividendsForMonth(
  dividends: DividendData[],
  settings: Pick<SettingsData, "baseCurrency" | "exchangeRates">,
  month: string
): number {
  return round2(
    dividends
      .filter((d) => monthKey(d.date) === month)
      .reduce((sum, d) => sum + convertToBase(d.amount, d.currency, settings), 0)
  );
}

// ── Разделение денег (Экран 3) ──────────────────────────────────────────

export interface SalaryCoverage {
  covered: boolean;
  marginAmount: number;
  marginPercent: number | null;
}

export function salaryCoverage(profit: number, salaryAmount: number): SalaryCoverage {
  const marginAmount = round2(profit - salaryAmount);
  const marginPercent = salaryAmount > 0 ? round2((marginAmount / salaryAmount) * 100) : null;
  return { covered: marginAmount >= 0, marginAmount, marginPercent };
}

export interface MoneySplit {
  revenue: number;
  taxReserve: number;
  businessExpenses: number;
  companyProfit: number;
  salary: number;
  coverage: SalaryCoverage;
  dividendsPaid: number;
  companyReserve: number;
}

export function computeMoneySplit(
  revenue: number,
  businessExpenses: number,
  taxRatePercent: number,
  salaryAmount: number,
  dividendsPaid: number
): MoneySplit {
  const taxReserve = taxReserveForRevenue(revenue, taxRatePercent);
  const profit = companyProfit(revenue, taxReserve, businessExpenses);
  const coverage = salaryCoverage(profit, salaryAmount);
  const afterSalary = round2(profit - salaryAmount);
  // То, что остаётся после зарплаты, либо уходит в резерв компании, либо
  // выплачивается дивидендами. Дивиденды не могут превышать то, что реально
  // осталось — если человек вывел больше, это уже "проедание" резерва,
  // а не отрицательный резерв на экране.
  const companyReserve = round2(Math.max(afterSalary - dividendsPaid, 0));
  return {
    revenue,
    taxReserve,
    businessExpenses,
    companyProfit: profit,
    salary: salaryAmount,
    coverage,
    dividendsPaid: round2(dividendsPaid),
    companyReserve,
  };
}

// ── Личные деньги (Экран 4) ─────────────────────────────────────────────

export interface PersonalAllocation {
  salary: number;
  baskets: BasketAmounts;
  basketWarning: BasketWarning;
  freeMoney: number;
}

export function computePersonalAllocation(
  salaryAmount: number,
  baskets: BasketPercentages
): PersonalAllocation {
  const basketWarning = checkBasketSum(baskets);
  const amounts = computeBasketAmounts(salaryAmount, baskets);
  return {
    salary: salaryAmount,
    baskets: amounts,
    basketWarning,
    freeMoney: amounts.free,
  };
}

// ── Подушка безопасности (Экран 5) ──────────────────────────────────────

export function distinctMonthsWithData(
  projects: ProjectData[],
  expenses: ExpenseData[],
  asOf: Date
): string[] {
  const months = new Set<string>();
  for (const p of projects) {
    if (p.paymentDate) months.add(monthKey(p.paymentDate));
  }
  for (const e of expenses) {
    months.add(monthKey(e.date));
  }
  const asOfKey = monthKey(asOf);
  const sorted = Array.from(months).filter((m) => m <= asOfKey).sort();
  return sorted;
}

export interface CushionState {
  targetAmount: number;
  accumulatedAmount: number;
  monthsOfHistory: number;
  monthsToGoal: number | null;
  currentRunwayMonths: number | null;
  mandatoryMonthlyExpense: number;
  monthlyContribution: number;
}

export function computeCushionState(
  monthsOfHistory: number,
  mandatoryMonthlyExpense: number,
  cushionGoalMonths: number,
  monthlyContribution: number
): CushionState {
  const targetAmount = round2(Math.max(cushionGoalMonths, 0) * Math.max(mandatoryMonthlyExpense, 0));
  const accumulatedAmount = round2(Math.max(monthsOfHistory, 0) * Math.max(monthlyContribution, 0));

  let monthsToGoal: number | null = null;
  if (accumulatedAmount >= targetAmount) {
    monthsToGoal = 0;
  } else if (monthlyContribution > 0) {
    monthsToGoal = Math.ceil((targetAmount - accumulatedAmount) / monthlyContribution);
  }

  const currentRunwayMonths =
    mandatoryMonthlyExpense > 0 ? round2(accumulatedAmount / mandatoryMonthlyExpense) : null;

  return {
    targetAmount,
    accumulatedAmount,
    monthsOfHistory,
    monthsToGoal,
    currentRunwayMonths,
    mandatoryMonthlyExpense,
    monthlyContribution,
  };
}

// ── Аналитика клиентов (Экран 7) ────────────────────────────────────────

export interface ClientRateInfo {
  clientId: string;
  clientName: string;
  totalAmount: number;
  totalHours: number;
  effectiveRate: number | null;
}

export function computeClientRates(
  projects: ProjectData[],
  settings: Pick<SettingsData, "baseCurrency" | "exchangeRates">,
  statuses: ProjectData["status"][] = ["PAID"]
): ClientRateInfo[] {
  const byClient = new Map<string, { name: string; amount: number; hours: number }>();
  for (const p of projects) {
    if (!statuses.includes(p.status)) continue;
    const entry = byClient.get(p.clientId) ?? { name: p.clientName, amount: 0, hours: 0 };
    entry.amount += convertToBase(p.amount, p.currency, settings);
    entry.hours += p.hoursSpent;
    byClient.set(p.clientId, entry);
  }
  return Array.from(byClient.entries()).map(([clientId, v]) => ({
    clientId,
    clientName: v.name,
    totalAmount: round2(v.amount),
    totalHours: round2(v.hours),
    effectiveRate: v.hours > 0 ? round2(v.amount / v.hours) : null,
  }));
}

export function rankClientsByRate(rates: ClientRateInfo[]): ClientRateInfo[] {
  return [...rates].sort((a, b) => {
    if (a.effectiveRate === null && b.effectiveRate === null) return 0;
    if (a.effectiveRate === null) return 1;
    if (b.effectiveRate === null) return -1;
    return b.effectiveRate - a.effectiveRate;
  });
}

export function overallEffectiveRate(rates: ClientRateInfo[]): number | null {
  const totalAmount = rates.reduce((s, r) => s + r.totalAmount, 0);
  const totalHours = rates.reduce((s, r) => s + r.totalHours, 0);
  return totalHours > 0 ? round2(totalAmount / totalHours) : null;
}

export interface MonthlyRate {
  month: string;
  effectiveRate: number | null;
}

export function monthlyEffectiveRates(
  projects: ProjectData[],
  settings: Pick<SettingsData, "baseCurrency" | "exchangeRates">
): MonthlyRate[] {
  const byMonth = new Map<string, { amount: number; hours: number }>();
  for (const p of projects) {
    if (p.status !== "PAID" || !p.paymentDate) continue;
    const m = monthKey(p.paymentDate);
    const entry = byMonth.get(m) ?? { amount: 0, hours: 0 };
    entry.amount += convertToBase(p.amount, p.currency, settings);
    entry.hours += p.hoursSpent;
    byMonth.set(m, entry);
  }
  return Array.from(byMonth.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, v]) => ({
      month,
      effectiveRate: v.hours > 0 ? round2(v.amount / v.hours) : null,
    }));
}

export function breakevenRevenue(
  mandatoryMonthlyExpense: number,
  lifeBasketPercent: number,
  businessExpenses: number,
  taxRatePercent: number
): number | null {
  if (lifeBasketPercent <= 0) return null;
  const requiredSalary = mandatoryMonthlyExpense / (lifeBasketPercent / 100);
  const taxFactor = 1 - Math.min(Math.max(taxRatePercent, 0), 100) / 100;
  if (taxFactor <= 0) return null;
  return round2((requiredSalary + businessExpenses) / taxFactor);
}

// ── Прогноз на 12 месяцев (Дашборд) ─────────────────────────────────────

export interface ForecastMonth {
  monthKey: string;
  projectedRevenue: number;
  projectedCushion: number;
}

export interface Forecast {
  insufficientData: boolean;
  months: ForecastMonth[];
  goalReachedMonthKey: string | null;
}

export function computeForecast(
  monthlyRevenues: { month: string; revenue: number }[],
  currentCushion: number,
  monthlyCushionContribution: number,
  cushionTarget: number,
  asOf: Date,
  monthsAhead = 12
): Forecast {
  const sorted = [...monthlyRevenues].sort((a, b) => (a.month < b.month ? -1 : 1));
  if (sorted.length < 3) {
    return { insufficientData: true, months: [], goalReachedMonthKey: null };
  }

  const lastThree = sorted.slice(-3);
  const avgRevenue = lastThree.reduce((s, m) => s + m.revenue, 0) / lastThree.length;
  const slope = (lastThree[2].revenue - lastThree[0].revenue) / 2;

  const startKey = monthKey(asOf);
  const months: ForecastMonth[] = [];
  let goalReachedMonthKey: string | null = null;
  let cushion = currentCushion;
  if (cushion >= cushionTarget) goalReachedMonthKey = startKey;

  for (let i = 1; i <= monthsAhead; i++) {
    const projectedRevenue = Math.max(0, round2(avgRevenue + slope * i));
    cushion = round2(cushion + Math.max(monthlyCushionContribution, 0));
    const mk = addMonths(startKey, i);
    if (goalReachedMonthKey === null && cushion >= cushionTarget) {
      goalReachedMonthKey = mk;
    }
    months.push({ monthKey: mk, projectedRevenue, projectedCushion: cushion });
  }

  return { insufficientData: false, months, goalReachedMonthKey };
}

// ── Сценарии "что если" (Экран 6) ───────────────────────────────────────

export interface ScenarioInput {
  baselineMonthlyRevenue: number;
  baselineMonthlyExpenses: number;
  lostClientMonthlyRevenue?: number;
  priceIncreasePercent?: number;
  moreProjectsPercent?: number;
  newSalaryAmount?: number;
}

export interface ScenarioResult {
  revenue: number;
  profit: number;
  salary: number;
  coverage: SalaryCoverage;
  mandatoryMonthlyExpense: number;
  monthlyCushionContribution: number;
  currentRunwayMonths: number | null;
}

export function computeScenario(
  input: ScenarioInput,
  taxRatePercent: number,
  currentSalaryAmount: number,
  baskets: BasketPercentages,
  accumulatedCushion: number
): ScenarioResult {
  let revenue = input.baselineMonthlyRevenue;
  if (input.lostClientMonthlyRevenue) {
    revenue -= input.lostClientMonthlyRevenue;
  }
  if (input.priceIncreasePercent) {
    revenue *= 1 + input.priceIncreasePercent / 100;
  }
  if (input.moreProjectsPercent) {
    revenue *= 1 + input.moreProjectsPercent / 100;
  }
  revenue = round2(Math.max(revenue, 0));

  const salary = input.newSalaryAmount ?? currentSalaryAmount;
  const taxReserve = taxReserveForRevenue(revenue, taxRatePercent);
  const profit = companyProfit(revenue, taxReserve, input.baselineMonthlyExpenses);
  const coverage = salaryCoverage(profit, salary);
  const basketAmounts = computeBasketAmounts(salary, baskets);

  return {
    revenue,
    profit,
    salary,
    coverage,
    mandatoryMonthlyExpense: basketAmounts.life,
    monthlyCushionContribution: basketAmounts.cushion,
    currentRunwayMonths:
      basketAmounts.life > 0 ? round2(accumulatedCushion / basketAmounts.life) : null,
  };
}
