import { getAllData } from "@/lib/data";
import {
  computeClientRates,
  rankClientsByRate,
  overallEffectiveRate,
  monthlyEffectiveRates,
  breakevenRevenue,
  computePersonalAllocation,
  expensesForMonth,
  monthKey,
} from "@/lib/calculations";
import { formatMoney, formatMonthLabel } from "@/lib/format";
import { Card, SectionTitle, HeroNumber, StatRow, EmptyState } from "@/components/ui";
import { LineChart } from "@/components/LineChart";

export default async function ClientsPage() {
  const { settings, projects, expenses } = await getAllData();

  const rates = computeClientRates(projects, settings, ["PAID"]);
  const ranked = rankClientsByRate(rates);
  const overall = overallEffectiveRate(rates);
  const monthly = monthlyEffectiveRates(projects, settings);

  const allocation = computePersonalAllocation(settings.salaryAmount, settings.baskets);
  const businessExpenses = expensesForMonth(expenses, settings, monthKey(new Date()));
  const breakeven = breakevenRevenue(
    allocation.baskets.life,
    settings.baskets.life,
    businessExpenses,
    settings.taxRatePercent
  );

  const chartValues = monthly.filter((m) => m.effectiveRate !== null).map((m) => m.effectiveRate as number);

  return (
    <div>
      <SectionTitle>Аналитика клиентов</SectionTitle>

      <div className="mb-8">
        <HeroNumber
          value={overall === null ? "нет данных" : formatMoney(overall, settings.baseCurrency)}
          label="Общая эффективная ставка в час"
        />
      </div>

      {chartValues.length >= 2 && (
        <Card className="mb-8">
          <h2 className="mb-4 text-sm font-medium text-fg-muted">Динамика ставки по месяцам</h2>
          <LineChart values={chartValues} />
          <div className="mt-2 flex justify-between text-xs text-fg-muted">
            <span>{formatMonthLabel(monthly[0].month)}</span>
            <span>{formatMonthLabel(monthly[monthly.length - 1].month)}</span>
          </div>
        </Card>
      )}

      <Card className="mb-8">
        <StatRow
          label="Точка безубыточности (выручка в месяц)"
          value={breakeven === null ? "н/д" : formatMoney(breakeven, settings.baseCurrency)}
        />
      </Card>

      <Card>
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Клиенты по выгодности</h2>
        {ranked.length === 0 ? (
          <EmptyState>Пока нет оплаченных проектов для анализа.</EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {ranked.map((r, i) => (
              <li key={r.clientId} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="text-sm font-medium text-fg">
                    {i + 1}. {r.clientName}
                  </div>
                  <div className="text-xs text-fg-muted">
                    {formatMoney(r.totalAmount, settings.baseCurrency)} · {r.totalHours} ч
                  </div>
                </div>
                <div className="figure text-sm font-medium text-fg">
                  {r.effectiveRate === null
                    ? "нет данных"
                    : `${formatMoney(r.effectiveRate, settings.baseCurrency)}/ч`}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
