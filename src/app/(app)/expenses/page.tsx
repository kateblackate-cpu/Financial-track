import { getAllData } from "@/lib/data";
import {
  monthKey,
  revenueForMonth,
  expensesForMonth,
  taxReserveForRevenue,
  companyProfit,
} from "@/lib/calculations";
import { formatMoney, formatDate } from "@/lib/format";
import { Card, SectionTitle, StatRow, EmptyState } from "@/components/ui";
import { createExpense, deleteExpense } from "@/app/actions/expenses";

export default async function ExpensesPage() {
  const { settings, projects, expenses } = await getAllData();
  const currentMonth = monthKey(new Date());
  const currencies = Array.from(new Set([settings.baseCurrency, ...Object.keys(settings.exchangeRates)]));

  const revenue = revenueForMonth(projects, settings, currentMonth);
  const totalExpenses = expensesForMonth(expenses, settings, currentMonth);
  const taxReserve = taxReserveForRevenue(revenue, settings.taxRatePercent);
  const remaining = companyProfit(revenue, taxReserve, totalExpenses);

  const recurring = expenses.filter((e) => e.recurring);
  const oneTime = expenses.filter((e) => !e.recurring);

  return (
    <div>
      <SectionTitle>Расходы бизнеса</SectionTitle>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <StatRow label="Расходы в этом месяце" value={formatMoney(totalExpenses, settings.baseCurrency)} />
          <StatRow
            label={`Налоговый резерв (${settings.taxRatePercent}%)`}
            value={formatMoney(taxReserve, settings.baseCurrency)}
            muted
          />
        </Card>
        <Card>
          <StatRow
            label="Остаётся в компании после всего"
            value={formatMoney(remaining, settings.baseCurrency)}
          />
        </Card>
      </div>

      <Card className="mb-8">
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Новый расход</h2>
        <form action={createExpense} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            name="name"
            required
            placeholder="Название расхода"
            className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent sm:col-span-2"
          />
          <input
            name="amount"
            type="number"
            min="0"
            step="0.01"
            required
            placeholder="Сумма"
            className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <select
            name="currency"
            defaultValue={settings.baseCurrency}
            className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          >
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            name="date"
            type="date"
            required
            className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <label className="flex items-center gap-2 text-sm text-fg-muted">
            <input type="checkbox" name="recurring" className="h-4 w-4" />
            Ежемесячно
          </label>
          <button
            type="submit"
            className="rounded bg-accent px-4 py-2 text-sm font-medium text-white sm:col-span-2"
          >
            Добавить расход
          </button>
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-sm font-medium text-fg-muted">Ежемесячные расходы</h2>
          {recurring.length === 0 ? (
            <EmptyState>Регулярных расходов пока нет.</EmptyState>
          ) : (
            <ul className="divide-y divide-border">
              {recurring.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-sm font-medium text-fg">{e.name}</div>
                    <div className="text-xs text-fg-muted">с {formatDate(e.date)}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="figure text-sm font-medium text-fg">
                      {formatMoney(e.amount, e.currency)}
                    </span>
                    <form action={deleteExpense}>
                      <input type="hidden" name="id" value={e.id} />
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

        <Card>
          <h2 className="mb-4 text-sm font-medium text-fg-muted">Разовые расходы</h2>
          {oneTime.length === 0 ? (
            <EmptyState>Разовых расходов пока нет.</EmptyState>
          ) : (
            <ul className="divide-y divide-border">
              {oneTime.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-sm font-medium text-fg">{e.name}</div>
                    <div className="text-xs text-fg-muted">{formatDate(e.date)}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="figure text-sm font-medium text-fg">
                      {formatMoney(e.amount, e.currency)}
                    </span>
                    <form action={deleteExpense}>
                      <input type="hidden" name="id" value={e.id} />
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
    </div>
  );
}
