import { getAllData } from "@/lib/data";
import {
  monthKey,
  revenueForMonth,
  expensesForMonth,
  taxReserveForRevenue,
  companyProfit,
  computePersonalAllocation,
  computeCushionState,
  distinctMonthsWithData,
  computeForecast,
  isOverdue,
} from "@/lib/calculations";
import { formatMoney, formatDate, formatMonthLabel } from "@/lib/format";
import { Card, SectionTitle, HeroNumber, StatRow, WarningBanner, EmptyState } from "@/components/ui";
import { DemoBanner } from "@/components/DemoBanner";
import { LineChart } from "@/components/LineChart";

export default async function DashboardPage() {
  const { settings, isDemo, projects, expenses } = await getAllData();
  const now = new Date();
  const currentMonth = monthKey(now);

  const revenue = revenueForMonth(projects, settings, currentMonth);
  const businessExpenses = expensesForMonth(expenses, settings, currentMonth);
  const taxReserve = taxReserveForRevenue(revenue, settings.taxRatePercent);
  const profit = companyProfit(revenue, taxReserve, businessExpenses);

  const allocation = computePersonalAllocation(settings.salaryAmount, settings.baskets);
  const months = distinctMonthsWithData(projects, expenses, now);
  const cushionState = computeCushionState(
    months.length,
    allocation.baskets.life,
    settings.cushionGoalMonths,
    allocation.baskets.cushion
  );

  const upcoming = projects
    .filter((p) => p.status === "PENDING" && p.paymentDate && p.paymentDate.getTime() >= now.getTime())
    .sort((a, b) => (a.paymentDate!.getTime() < b.paymentDate!.getTime() ? -1 : 1))
    .slice(0, 5);
  const overdue = projects.filter((p) => isOverdue(p, now));

  // Текущий месяц ещё не закончился, поэтому его выручка неполная — не
  // учитываем её в тренде, чтобы прогноз не "проваливался" из-за этого.
  const monthlyRevenues = months
    .filter((m) => m !== currentMonth)
    .map((m) => ({ month: m, revenue: revenueForMonth(projects, settings, m) }));
  const forecast = computeForecast(
    monthlyRevenues,
    cushionState.accumulatedAmount,
    allocation.baskets.cushion,
    cushionState.targetAmount,
    now
  );

  return (
    <div>
      <SectionTitle>Дашборд</SectionTitle>
      {isDemo && <DemoBanner />}

      <div className="mb-8">
        <HeroNumber
          value={formatMoney(allocation.freeMoney, settings.baseCurrency)}
          label="Свободных денег в этом месяце"
          warning={!allocation.basketWarning.isValid}
        />
      </div>

      {profit < 0 && (
        <div className="mb-6">
          <WarningBanner>
            Прибыль компании в этом месяце отрицательная:{" "}
            {formatMoney(profit, settings.baseCurrency)}.
          </WarningBanner>
        </div>
      )}

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <StatRow label={`Выручка · ${formatMonthLabel(currentMonth)}`} value={formatMoney(revenue, settings.baseCurrency)} />
        </Card>
        <Card>
          <StatRow label="Реальная прибыль" value={formatMoney(profit, settings.baseCurrency)} />
        </Card>
        <Card>
          <StatRow label="Зарплата" value={formatMoney(settings.salaryAmount, settings.baseCurrency)} />
        </Card>
        <Card>
          <StatRow
            label="Подушка"
            value={`${formatMoney(cushionState.accumulatedAmount, settings.baseCurrency)} / ${formatMoney(cushionState.targetAmount, settings.baseCurrency)}`}
          />
        </Card>
        <Card>
          <StatRow
            label="Runway"
            value={cushionState.currentRunwayMonths === null ? "н/д" : `${cushionState.currentRunwayMonths} мес.`}
          />
        </Card>
        <Card>
          <StatRow label="Просроченные инвойсы" value={String(overdue.length)} muted={overdue.length === 0} />
        </Card>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-sm font-medium text-fg-muted">Ближайшие ожидаемые оплаты</h2>
          {upcoming.length === 0 ? (
            <EmptyState>Ожидаемых оплат нет.</EmptyState>
          ) : (
            <ul className="divide-y divide-border">
              {upcoming.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-fg-muted">
                    {p.name} · {p.clientName}
                  </span>
                  <span className="figure text-fg">
                    {formatMoney(p.amount, p.currency)} · {formatDate(p.paymentDate!)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-sm font-medium text-fg-muted">Просроченные инвойсы</h2>
          {overdue.length === 0 ? (
            <EmptyState>Просроченных инвойсов нет.</EmptyState>
          ) : (
            <ul className="divide-y divide-border">
              {overdue.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-warning">
                    {p.name} · {p.clientName}
                  </span>
                  <span className="figure text-fg">{formatMoney(p.amount, p.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Прогноз на 12 месяцев</h2>
        {forecast.insufficientData ? (
          <EmptyState>Мало данных для прогноза — нужно минимум 3 месяца с оплатами.</EmptyState>
        ) : (
          <>
            <LineChart
              values={forecast.months.map((m) => m.projectedRevenue)}
              markerIndex={
                forecast.goalReachedMonthKey
                  ? forecast.months.findIndex((m) => m.monthKey === forecast.goalReachedMonthKey)
                  : null
              }
              markerLabel={forecast.goalReachedMonthKey ? "цель подушки" : undefined}
            />
            <p className="mt-3 text-xs text-fg-muted">
              {forecast.goalReachedMonthKey
                ? `Подушка достигнет цели примерно в ${formatMonthLabel(forecast.goalReachedMonthKey)}.`
                : "При текущем темпе подушка не достигнет цели в ближайшие 12 месяцев."}
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
