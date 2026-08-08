import { getAllData } from "@/lib/data";
import {
  distinctMonthsWithData,
  revenueForMonth,
  expensesForMonth,
  computeClientRates,
  computePersonalAllocation,
  computeCushionState,
  monthKey,
} from "@/lib/calculations";
import { SectionTitle, EmptyState } from "@/components/ui";
import { ScenarioPlayground } from "@/components/ScenarioPlayground";

export default async function ScenariosPage() {
  const { settings, clients, projects, expenses } = await getAllData();
  const now = new Date();
  const currentMonth = monthKey(now);
  const months = distinctMonthsWithData(projects, expenses, now);
  const monthsOfHistory = months.length || 1;
  // Текущий месяц ещё не закончился — не считаем его "типичным" месяцем.
  const completedMonths = months.filter((m) => m !== currentMonth);
  const lastThreeMonths = completedMonths.slice(-3);
  const revenuesToAverage = (lastThreeMonths.length > 0 ? lastThreeMonths : [currentMonth]).map((m) =>
    revenueForMonth(projects, settings, m)
  );
  const baselineMonthlyRevenue =
    revenuesToAverage.reduce((s, v) => s + v, 0) / revenuesToAverage.length;
  const baselineMonthlyExpenses = expensesForMonth(expenses, settings, monthKey(now));

  const allocation = computePersonalAllocation(settings.salaryAmount, settings.baskets);
  const cushionState = computeCushionState(
    months.length,
    allocation.baskets.life,
    settings.cushionGoalMonths,
    allocation.baskets.cushion
  );

  const clientRates = computeClientRates(projects, settings, ["PAID"]);
  const clientOptions = clients.map((c) => {
    const rate = clientRates.find((r) => r.clientId === c.id);
    return {
      id: c.id,
      name: c.name,
      avgMonthlyRevenue: rate ? rate.totalAmount / monthsOfHistory : 0,
    };
  });

  return (
    <div>
      <SectionTitle>Сценарии «что если»</SectionTitle>
      {projects.length === 0 ? (
        <EmptyState>
          Добавьте хотя бы один оплаченный проект, чтобы строить сценарии — сейчас не от чего
          отталкиваться.
        </EmptyState>
      ) : (
        <ScenarioPlayground
          baselineMonthlyRevenue={baselineMonthlyRevenue}
          baselineMonthlyExpenses={baselineMonthlyExpenses}
          taxRatePercent={settings.taxRatePercent}
          currentSalaryAmount={settings.salaryAmount}
          baskets={settings.baskets}
          accumulatedCushion={cushionState.accumulatedAmount}
          currency={settings.baseCurrency}
          clients={clientOptions}
        />
      )}
    </div>
  );
}
