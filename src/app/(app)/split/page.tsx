import { getAllData } from "@/lib/data";
import {
  monthKey,
  revenueForMonth,
  expensesForMonth,
  dividendsForMonth,
  computeMoneySplit,
} from "@/lib/calculations";
import { formatMoney, formatMonthLabel } from "@/lib/format";
import { Card, SectionTitle, WarningBanner, EmptyState } from "@/components/ui";
import { MoneyFlow } from "@/components/MoneyFlow";
import { createDividend, deleteDividend } from "@/app/actions/dividends";

export default async function SplitPage() {
  const { settings, projects, expenses, dividends } = await getAllData();
  const currentMonth = monthKey(new Date());

  const revenue = revenueForMonth(projects, settings, currentMonth);
  const businessExpenses = expensesForMonth(expenses, settings, currentMonth);
  const dividendsPaid = dividendsForMonth(dividends, settings, currentMonth);
  const split = computeMoneySplit(
    revenue,
    businessExpenses,
    settings.taxRatePercent,
    settings.salaryAmount,
    dividendsPaid
  );

  return (
    <div>
      <SectionTitle>Разделение денег · {formatMonthLabel(currentMonth)}</SectionTitle>

      {!split.coverage.covered && (
        <div className="mb-6">
          <WarningBanner>
            Зарплата {formatMoney(settings.salaryAmount, settings.baseCurrency)} выше того, что бизнес
            реально заработал в этом месяце. Не хватает{" "}
            {formatMoney(Math.abs(split.coverage.marginAmount), settings.baseCurrency)}.
          </WarningBanner>
        </div>
      )}

      {split.coverage.covered && (
        <p className="mb-6 text-sm text-fg-muted">
          Выручка покрывает зарплату с запасом{" "}
          {formatMoney(split.coverage.marginAmount, settings.baseCurrency)}
          {split.coverage.marginPercent !== null ? ` (${split.coverage.marginPercent}%)` : ""}.
        </p>
      )}

      <Card className="mb-8">
        <MoneyFlow
          revenue={split.revenue}
          taxReserve={split.taxReserve}
          businessExpenses={split.businessExpenses}
          companyProfit={split.companyProfit}
          salary={split.salary}
          companyReserve={split.companyReserve}
          dividendsPaid={split.dividendsPaid}
          currency={settings.baseCurrency}
        />
      </Card>

      <Card>
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Дивиденды</h2>
        <form action={createDividend} className="mb-4 flex flex-wrap gap-2">
          <input
            name="amount"
            type="number"
            min="0"
            step="0.01"
            required
            placeholder="Сумма"
            className="flex-1 min-w-[120px] rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <select
            name="currency"
            defaultValue={settings.baseCurrency}
            className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          >
            {Array.from(new Set([settings.baseCurrency, ...Object.keys(settings.exchangeRates)])).map(
              (c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              )
            )}
          </select>
          <input
            name="date"
            type="date"
            defaultValue={new Date().toISOString().slice(0, 10)}
            required
            className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <button type="submit" className="rounded bg-accent px-4 py-2 text-sm font-medium text-white">
            Вывести дивиденды
          </button>
        </form>

        {dividends.length === 0 ? (
          <EmptyState>Дивиденды ещё не выводились.</EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {dividends.map((d) => (
              <li key={d.id} className="flex items-center justify-between py-2">
                <span className="text-sm text-fg-muted">
                  {new Date(d.date).toLocaleDateString("ru-RU", { timeZone: "UTC" })}
                </span>
                <div className="flex items-center gap-3">
                  <span className="figure text-sm font-medium text-fg">
                    {formatMoney(d.amount, d.currency)}
                  </span>
                  <form action={deleteDividend}>
                    <input type="hidden" name="id" value={d.id} />
                    <button type="submit" className="text-xs text-fg-muted hover:text-warning">
                      Удалить
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
