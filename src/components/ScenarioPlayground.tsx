"use client";

import { useMemo, useState } from "react";
import { computeScenario } from "@/lib/calculations";
import type { BasketPercentages } from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { Card, StatRow } from "@/components/ui";

interface ClientOption {
  id: string;
  name: string;
  avgMonthlyRevenue: number;
}

export function ScenarioPlayground({
  baselineMonthlyRevenue,
  baselineMonthlyExpenses,
  taxRatePercent,
  currentSalaryAmount,
  baskets,
  accumulatedCushion,
  currency,
  clients,
}: {
  baselineMonthlyRevenue: number;
  baselineMonthlyExpenses: number;
  taxRatePercent: number;
  currentSalaryAmount: number;
  baskets: BasketPercentages;
  accumulatedCushion: number;
  currency: string;
  clients: ClientOption[];
}) {
  const [lostClientId, setLostClientId] = useState<string>("");
  const [priceIncreasePercent, setPriceIncreasePercent] = useState(0);
  const [moreProjectsPercent, setMoreProjectsPercent] = useState(0);
  const [newSalaryAmount, setNewSalaryAmount] = useState(currentSalaryAmount);

  const lostClient = clients.find((c) => c.id === lostClientId);

  const baseline = useMemo(
    () =>
      computeScenario(
        { baselineMonthlyRevenue, baselineMonthlyExpenses },
        taxRatePercent,
        currentSalaryAmount,
        baskets,
        accumulatedCushion
      ),
    [baselineMonthlyRevenue, baselineMonthlyExpenses, taxRatePercent, currentSalaryAmount, baskets, accumulatedCushion]
  );

  const scenario = useMemo(
    () =>
      computeScenario(
        {
          baselineMonthlyRevenue,
          baselineMonthlyExpenses,
          lostClientMonthlyRevenue: lostClient?.avgMonthlyRevenue,
          priceIncreasePercent: priceIncreasePercent || undefined,
          moreProjectsPercent: moreProjectsPercent || undefined,
          newSalaryAmount: newSalaryAmount !== currentSalaryAmount ? newSalaryAmount : undefined,
        },
        taxRatePercent,
        currentSalaryAmount,
        baskets,
        accumulatedCushion
      ),
    [
      baselineMonthlyRevenue,
      baselineMonthlyExpenses,
      lostClient,
      priceIncreasePercent,
      moreProjectsPercent,
      newSalaryAmount,
      currentSalaryAmount,
      taxRatePercent,
      baskets,
      accumulatedCushion,
    ]
  );

  const runwayDelta =
    scenario.currentRunwayMonths !== null && baseline.currentRunwayMonths !== null
      ? scenario.currentRunwayMonths - baseline.currentRunwayMonths
      : null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Сценарий</h2>

        <div className="mb-5">
          <label className="mb-1 block text-sm text-fg-muted" htmlFor="lostClient">
            Что если я потеряю клиента
          </label>
          <select
            id="lostClient"
            value={lostClientId}
            onChange={(e) => setLostClientId(e.target.value)}
            className="w-full rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          >
            <option value="">— не выбран —</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-5">
          <label className="mb-1 flex justify-between text-sm text-fg-muted">
            <span>Что если подниму цены</span>
            <span className="figure">{priceIncreasePercent}%</span>
          </label>
          <input
            type="range"
            min={-30}
            max={100}
            step={1}
            value={priceIncreasePercent}
            onChange={(e) => setPriceIncreasePercent(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
        </div>

        <div className="mb-5">
          <label className="mb-1 flex justify-between text-sm text-fg-muted">
            <span>Что если возьму больше проектов</span>
            <span className="figure">{moreProjectsPercent}%</span>
          </label>
          <input
            type="range"
            min={-50}
            max={150}
            step={5}
            value={moreProjectsPercent}
            onChange={(e) => setMoreProjectsPercent(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
        </div>

        <div>
          <label className="mb-1 flex justify-between text-sm text-fg-muted">
            <span>Что если подниму себе зарплату</span>
            <span className="figure">{formatMoney(newSalaryAmount, currency)}</span>
          </label>
          <input
            type="range"
            min={0}
            max={Math.max(currentSalaryAmount * 3, 1000)}
            step={50}
            value={newSalaryAmount}
            onChange={(e) => setNewSalaryAmount(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Результат</h2>
        <StatRow label="Выручка в месяц" value={formatMoney(scenario.revenue, currency)} />
        <StatRow label="Прибыль компании" value={formatMoney(scenario.profit, currency)} />
        <StatRow
          label="Зарплата покрыта"
          value={scenario.coverage.covered ? "да" : "нет"}
          muted={scenario.coverage.covered}
        />
        <StatRow
          label="Ежемесячный вклад в подушку"
          value={formatMoney(scenario.monthlyCushionContribution, currency)}
          muted
        />
        <StatRow
          label="Текущий runway при этом сценарии"
          value={scenario.currentRunwayMonths === null ? "н/д" : `${scenario.currentRunwayMonths} мес.`}
        />
        {runwayDelta !== null && (
          <p className="mt-3 text-xs text-fg-muted">
            Относительно текущего сценария: {runwayDelta >= 0 ? "+" : ""}
            {Math.round(runwayDelta * 10) / 10} мес. runway.
          </p>
        )}
        {!scenario.coverage.covered && (
          <p className="mt-3 text-xs text-warning">
            В этом сценарии зарплата не покрывается прибылью компании.
          </p>
        )}
      </Card>
    </div>
  );
}
