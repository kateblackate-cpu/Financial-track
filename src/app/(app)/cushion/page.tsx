import { getAllData } from "@/lib/data";
import { computePersonalAllocation, computeCushionState, distinctMonthsWithData } from "@/lib/calculations";
import { formatMoney } from "@/lib/format";
import { Card, SectionTitle, HeroNumber, ProgressBar, StatRow } from "@/components/ui";
import { updateSettings } from "@/app/actions/settings";

export default async function CushionPage() {
  const { settings, projects, expenses } = await getAllData();
  const allocation = computePersonalAllocation(settings.salaryAmount, settings.baskets);
  const monthsOfHistory = distinctMonthsWithData(projects, expenses, new Date()).length;
  const state = computeCushionState(
    monthsOfHistory,
    allocation.baskets.life,
    settings.cushionGoalMonths,
    allocation.baskets.cushion
  );

  const percent = state.targetAmount > 0 ? (state.accumulatedAmount / state.targetAmount) * 100 : 0;

  return (
    <div>
      <SectionTitle>Подушка безопасности</SectionTitle>

      <div className="mb-6">
        <HeroNumber
          value={formatMoney(state.accumulatedAmount, settings.baseCurrency)}
          label={`Накоплено из ${formatMoney(state.targetAmount, settings.baseCurrency)}`}
        />
      </div>

      <Card className="mb-8">
        <ProgressBar percent={percent} />
        <div className="mt-3 flex justify-between text-xs text-fg-muted">
          <span>{formatMoney(state.accumulatedAmount, settings.baseCurrency)}</span>
          <span>{formatMoney(state.targetAmount, settings.baseCurrency)}</span>
        </div>
      </Card>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <StatRow
            label="При текущем темпе цель будет достигнута через"
            value={
              state.monthsToGoal === null
                ? "неизвестно — нет накоплений в месяц"
                : state.monthsToGoal === 0
                  ? "уже достигнута"
                  : `${state.monthsToGoal} мес.`
            }
          />
        </Card>
        <Card>
          <StatRow
            label="Сколько месяцев можно не работать прямо сейчас"
            value={state.currentRunwayMonths === null ? "н/д" : `${state.currentRunwayMonths} мес.`}
          />
        </Card>
      </div>

      <Card>
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Настройки цели</h2>
        <form action={updateSettings} className="flex flex-wrap items-center gap-4">
          <label className="text-sm text-fg-muted" htmlFor="cushionGoalMonths">
            Цель в месяцах жизни
          </label>
          <input
            id="cushionGoalMonths"
            name="cushionGoalMonths"
            type="number"
            min="1"
            step="1"
            defaultValue={settings.cushionGoalMonths}
            className="w-20 rounded border border-border bg-surface px-2 py-1 text-sm outline-none focus:border-accent"
          />
          <button type="submit" className="rounded bg-accent px-4 py-2 text-sm font-medium text-white">
            Сохранить
          </button>
        </form>
        <p className="mt-3 text-xs text-fg-muted">
          Целевая сумма считается от обязательных трат: {settings.cushionGoalMonths} ×{" "}
          {formatMoney(allocation.baskets.life, settings.baseCurrency)}.
        </p>
      </Card>
    </div>
  );
}
