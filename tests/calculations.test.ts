import { describe, it, expect } from "vitest";
import {
  convertToBase,
  checkBasketSum,
  computeBasketAmounts,
  revenueForMonth,
  expensesForMonth,
  taxReserveForRevenue,
  companyProfit,
  salaryCoverage,
  computeMoneySplit,
  computePersonalAllocation,
  computeCushionState,
  distinctMonthsWithData,
  computeClientRates,
  rankClientsByRate,
  overallEffectiveRate,
  breakevenRevenue,
  monthlyEffectiveRates,
  computeForecast,
  computeScenario,
  isOverdue,
  isExpenseActiveInMonth,
  monthKey,
  addMonths,
} from "../src/lib/calculations";
import type { ProjectData, ExpenseData, BasketPercentages } from "../src/lib/types";

const baseSettings = { baseCurrency: "EUR", exchangeRates: { EUR: 1, USD: 0.92 } };
const defaultBaskets: BasketPercentages = {
  life: 50,
  cushion: 20,
  invest: 15,
  development: 10,
  free: 5,
};

function project(overrides: Partial<ProjectData>): ProjectData {
  return {
    id: "p1",
    name: "Test project",
    clientId: "c1",
    clientName: "Client",
    amount: 1000,
    currency: "EUR",
    paymentDate: new Date("2026-07-15T00:00:00Z"),
    status: "PAID",
    hoursSpent: 10,
    ...overrides,
  };
}

function expense(overrides: Partial<ExpenseData>): ExpenseData {
  return {
    id: "e1",
    name: "Test expense",
    amount: 100,
    currency: "EUR",
    recurring: false,
    date: new Date("2026-07-01T00:00:00Z"),
    ...overrides,
  };
}

describe("currency conversion", () => {
  it("returns amount unchanged for base currency", () => {
    expect(convertToBase(100, "EUR", baseSettings)).toBe(100);
  });

  it("applies manual exchange rate for foreign currency", () => {
    expect(convertToBase(100, "USD", baseSettings)).toBeCloseTo(92);
  });

  it("falls back to 1:1 for unknown currency instead of crashing", () => {
    expect(convertToBase(100, "GBP", baseSettings)).toBe(100);
  });
});

describe("basket percentages", () => {
  it("flags a valid 100% split", () => {
    const result = checkBasketSum(defaultBaskets);
    expect(result.isValid).toBe(true);
    expect(result.sum).toBe(100);
    expect(result.diff).toBe(0);
  });

  it("flags an invalid split and reports how much to correct", () => {
    const result = checkBasketSum({ ...defaultBaskets, free: 10 });
    expect(result.isValid).toBe(false);
    expect(result.sum).toBe(105);
    expect(result.diff).toBe(-5);
  });

  it("computes basket amounts from salary", () => {
    const amounts = computeBasketAmounts(2000, defaultBaskets);
    expect(amounts.life).toBe(1000);
    expect(amounts.cushion).toBe(400);
    expect(amounts.free).toBe(100);
  });

  it("never produces negative basket amounts from negative percentages", () => {
    const amounts = computeBasketAmounts(2000, { ...defaultBaskets, free: -5 });
    expect(amounts.free).toBe(0);
  });
});

describe("revenue and expenses for a month", () => {
  const projects = [
    project({ id: "a", amount: 1000, status: "PAID", paymentDate: new Date("2026-07-10T00:00:00Z") }),
    project({ id: "b", amount: 500, currency: "USD", status: "PAID", paymentDate: new Date("2026-07-20T00:00:00Z") }),
    project({ id: "c", amount: 700, status: "PENDING", paymentDate: new Date("2026-07-25T00:00:00Z") }),
    project({ id: "d", amount: 300, status: "PAID", paymentDate: new Date("2026-06-01T00:00:00Z") }),
  ];

  it("sums only PAID projects within the month, converted to base currency", () => {
    expect(revenueForMonth(projects, baseSettings, "2026-07")).toBeCloseTo(1000 + 500 * 0.92);
  });

  it("returns 0 for a month with zero paid revenue", () => {
    expect(revenueForMonth(projects, baseSettings, "2026-01")).toBe(0);
  });

  it("recurring expenses apply from their start month onward indefinitely", () => {
    const expenses = [expense({ recurring: true, date: new Date("2026-05-01T00:00:00Z"), amount: 50 })];
    expect(expensesForMonth(expenses, baseSettings, "2026-05")).toBe(50);
    expect(expensesForMonth(expenses, baseSettings, "2026-09")).toBe(50);
    expect(expensesForMonth(expenses, baseSettings, "2026-04")).toBe(0);
  });

  it("one-time expenses only apply in their own month", () => {
    const expenses = [expense({ recurring: false, date: new Date("2026-07-15T00:00:00Z"), amount: 80 })];
    expect(expensesForMonth(expenses, baseSettings, "2026-07")).toBe(80);
    expect(expensesForMonth(expenses, baseSettings, "2026-08")).toBe(0);
  });

  it("isExpenseActiveInMonth agrees with expensesForMonth boundaries", () => {
    const e = expense({ recurring: true, date: new Date("2026-05-01T00:00:00Z") });
    expect(isExpenseActiveInMonth(e, "2026-04")).toBe(false);
    expect(isExpenseActiveInMonth(e, "2026-05")).toBe(true);
  });
});

describe("tax reserve and profit — including negative and zero income", () => {
  it("computes a straightforward tax reserve", () => {
    expect(taxReserveForRevenue(1000, 20)).toBe(200);
  });

  it("handles zero revenue without NaN", () => {
    expect(taxReserveForRevenue(0, 20)).toBe(0);
    const profit = companyProfit(0, 0, 300);
    expect(profit).toBe(-300);
    expect(Number.isFinite(profit)).toBe(true);
  });

  it("clamps out-of-range tax rates instead of producing nonsense", () => {
    expect(taxReserveForRevenue(1000, 150)).toBe(1000);
    expect(taxReserveForRevenue(1000, -20)).toBe(0);
  });

  it("produces negative profit when expenses exceed revenue", () => {
    const profit = companyProfit(500, 100, 800);
    expect(profit).toBe(-400);
  });
});

describe("salary coverage", () => {
  it("flags salary as covered when profit exceeds it", () => {
    const result = salaryCoverage(3000, 2000);
    expect(result.covered).toBe(true);
    expect(result.marginAmount).toBe(1000);
    expect(result.marginPercent).toBe(50);
  });

  it("flags salary as not covered on negative profit, without crashing", () => {
    const result = salaryCoverage(-400, 2000);
    expect(result.covered).toBe(false);
    expect(result.marginAmount).toBe(-2400);
    expect(Number.isFinite(result.marginAmount)).toBe(true);
  });

  it("returns null percent instead of dividing by zero when salary is 0", () => {
    const result = salaryCoverage(100, 0);
    expect(result.marginPercent).toBeNull();
    expect(result.covered).toBe(true);
  });
});

describe("money split (Экран 3)", () => {
  it("splits a healthy month into reserve after salary and dividends", () => {
    const split = computeMoneySplit(5000, 800, 20, 2000, 300);
    expect(split.taxReserve).toBe(1000);
    expect(split.companyProfit).toBe(3200);
    expect(split.coverage.covered).toBe(true);
    expect(split.companyReserve).toBe(3200 - 2000 - 300);
  });

  it("does not produce a negative company reserve when dividends exceed what is left", () => {
    const split = computeMoneySplit(2000, 500, 20, 1500, 5000);
    expect(split.companyReserve).toBe(0);
  });

  it("handles zero revenue month with a calm, finite result", () => {
    const split = computeMoneySplit(0, 200, 20, 2000, 0);
    expect(split.companyProfit).toBe(-200);
    expect(split.coverage.covered).toBe(false);
    expect(Number.isFinite(split.companyProfit)).toBe(true);
  });
});

describe("personal allocation (Экран 4)", () => {
  it("computes free money and flags an invalid basket split", () => {
    const allocation = computePersonalAllocation(2000, { ...defaultBaskets, free: 20 });
    expect(allocation.basketWarning.isValid).toBe(false);
    expect(allocation.freeMoney).toBe(400);
  });

  it("computes free money for a valid split", () => {
    const allocation = computePersonalAllocation(2000, defaultBaskets);
    expect(allocation.basketWarning.isValid).toBe(true);
    expect(allocation.freeMoney).toBe(100);
  });
});

describe("cushion state (Экран 5)", () => {
  it("computes target, accumulated amount and months to goal", () => {
    const state = computeCushionState(3, 1000, 6, 400);
    expect(state.targetAmount).toBe(6000);
    expect(state.accumulatedAmount).toBe(1200);
    expect(state.monthsToGoal).toBe(12);
    expect(state.currentRunwayMonths).toBe(1.2);
  });

  it("reports 0 months to goal once the target is already reached", () => {
    const state = computeCushionState(20, 1000, 6, 400);
    expect(state.accumulatedAmount).toBeGreaterThanOrEqual(state.targetAmount);
    expect(state.monthsToGoal).toBe(0);
  });

  it("returns null instead of Infinity when there is no monthly contribution", () => {
    const state = computeCushionState(3, 1000, 6, 0);
    expect(state.monthsToGoal).toBeNull();
  });

  it("returns null runway instead of dividing by zero when mandatory expenses are 0", () => {
    const state = computeCushionState(3, 0, 6, 400);
    expect(state.currentRunwayMonths).toBeNull();
    expect(state.targetAmount).toBe(0);
  });

  it("has zero accumulated cushion with zero months of history", () => {
    const state = computeCushionState(0, 1000, 6, 400);
    expect(state.accumulatedAmount).toBe(0);
    expect(state.monthsToGoal).toBe(15);
  });
});

describe("distinctMonthsWithData", () => {
  it("collects and sorts unique months up to the given date", () => {
    const projects = [
      project({ paymentDate: new Date("2026-05-10T00:00:00Z") }),
      project({ paymentDate: new Date("2026-06-10T00:00:00Z") }),
      project({ paymentDate: new Date("2026-09-10T00:00:00Z") }), // future, excluded
    ];
    const expenses = [expense({ date: new Date("2026-06-15T00:00:00Z") })];
    const months = distinctMonthsWithData(projects, expenses, new Date("2026-07-01T00:00:00Z"));
    expect(months).toEqual(["2026-05", "2026-06"]);
  });

  it("returns an empty list when there is no data at all", () => {
    expect(distinctMonthsWithData([], [], new Date("2026-07-01T00:00:00Z"))).toEqual([]);
  });
});

describe("client analytics (Экран 7) — including zero hours", () => {
  it("computes effective hourly rate per client", () => {
    const projects = [
      project({ clientId: "c1", clientName: "Nordic", amount: 1000, hoursSpent: 10, status: "PAID" }),
      project({ clientId: "c1", clientName: "Nordic", amount: 500, hoursSpent: 10, status: "PAID" }),
      project({ clientId: "c2", clientName: "Acme", amount: 100, hoursSpent: 20, status: "PAID" }),
    ];
    const rates = computeClientRates(projects, baseSettings);
    const nordic = rates.find((r) => r.clientId === "c1")!;
    const acme = rates.find((r) => r.clientId === "c2")!;
    expect(nordic.effectiveRate).toBe(75);
    expect(acme.effectiveRate).toBe(5);
  });

  it("returns null effective rate for a project with zero hours instead of dividing by zero", () => {
    const projects = [project({ clientId: "c1", amount: 1000, hoursSpent: 0, status: "PAID" })];
    const rates = computeClientRates(projects, baseSettings);
    expect(rates[0].effectiveRate).toBeNull();
    expect(Number.isFinite(rates[0].totalAmount)).toBe(true);
  });

  it("ranks clients with unknown rate last, not crashing the sort", () => {
    const rates = [
      { clientId: "c1", clientName: "A", totalAmount: 100, totalHours: 0, effectiveRate: null },
      { clientId: "c2", clientName: "B", totalAmount: 100, totalHours: 10, effectiveRate: 10 },
      { clientId: "c3", clientName: "C", totalAmount: 300, totalHours: 10, effectiveRate: 30 },
    ];
    const ranked = rankClientsByRate(rates);
    expect(ranked.map((r) => r.clientId)).toEqual(["c3", "c2", "c1"]);
  });

  it("overall effective rate is null with zero total hours", () => {
    expect(overallEffectiveRate([{ clientId: "c1", clientName: "A", totalAmount: 100, totalHours: 0, effectiveRate: null }])).toBeNull();
  });
});

describe("monthlyEffectiveRates", () => {
  it("computes one rate per month with hours worked", () => {
    const projects = [
      project({ status: "PAID", amount: 1000, hoursSpent: 10, paymentDate: new Date("2026-06-10T00:00:00Z") }),
      project({ status: "PAID", amount: 500, hoursSpent: 10, paymentDate: new Date("2026-07-10T00:00:00Z") }),
    ];
    const rates = monthlyEffectiveRates(projects, baseSettings);
    expect(rates).toEqual([
      { month: "2026-06", effectiveRate: 100 },
      { month: "2026-07", effectiveRate: 50 },
    ]);
  });

  it("returns null rate for a month where all hours are zero", () => {
    const projects = [
      project({ status: "PAID", amount: 1000, hoursSpent: 0, paymentDate: new Date("2026-06-10T00:00:00Z") }),
    ];
    expect(monthlyEffectiveRates(projects, baseSettings)).toEqual([{ month: "2026-06", effectiveRate: null }]);
  });
});

describe("breakeven revenue", () => {
  it("computes the revenue required to cover mandatory expenses", () => {
    const revenue = breakevenRevenue(1000, 50, 300, 20);
    // requiredSalary = 1000 / 0.5 = 2000; (2000 + 300) / 0.8 = 2875
    expect(revenue).toBe(2875);
  });

  it("returns null when the life basket percentage is 0 (undefined breakeven)", () => {
    expect(breakevenRevenue(1000, 0, 300, 20)).toBeNull();
  });

  it("returns null when tax rate is 100% (breakeven is unreachable)", () => {
    expect(breakevenRevenue(1000, 50, 300, 100)).toBeNull();
  });
});

describe("forecast", () => {
  it("reports insufficient data with fewer than 3 months of revenue", () => {
    const forecast = computeForecast(
      [
        { month: "2026-06", revenue: 1000 },
        { month: "2026-07", revenue: 1200 },
      ],
      500,
      400,
      6000,
      new Date("2026-08-01T00:00:00Z")
    );
    expect(forecast.insufficientData).toBe(true);
    expect(forecast.months).toEqual([]);
  });

  it("projects 12 months forward and marks the month the cushion goal is reached", () => {
    const forecast = computeForecast(
      [
        { month: "2026-05", revenue: 1000 },
        { month: "2026-06", revenue: 1000 },
        { month: "2026-07", revenue: 1000 },
      ],
      5800,
      400,
      6000,
      new Date("2026-08-01T00:00:00Z")
    );
    expect(forecast.insufficientData).toBe(false);
    expect(forecast.months).toHaveLength(12);
    expect(forecast.goalReachedMonthKey).toBe("2026-09");
  });

  it("never projects negative revenue even on a sharp downward trend", () => {
    const forecast = computeForecast(
      [
        { month: "2026-05", revenue: 1000 },
        { month: "2026-06", revenue: 400 },
        { month: "2026-07", revenue: 50 },
      ],
      0,
      100,
      6000,
      new Date("2026-08-01T00:00:00Z")
    );
    for (const m of forecast.months) {
      expect(m.projectedRevenue).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("scenarios (Экран 6)", () => {
  const settings = { taxRatePercent: 20, salaryAmount: 2000, baskets: defaultBaskets };

  it("losing a client reduces revenue and can flip salary coverage to uncovered", () => {
    const result = computeScenario(
      { baselineMonthlyRevenue: 3000, baselineMonthlyExpenses: 300, lostClientMonthlyRevenue: 1500 },
      settings.taxRatePercent,
      settings.salaryAmount,
      settings.baskets,
      1000
    );
    expect(result.revenue).toBe(1500);
    expect(result.coverage.covered).toBe(false);
  });

  it("raising prices increases projected revenue proportionally", () => {
    const result = computeScenario(
      { baselineMonthlyRevenue: 2000, baselineMonthlyExpenses: 300, priceIncreasePercent: 10 },
      settings.taxRatePercent,
      settings.salaryAmount,
      settings.baskets,
      1000
    );
    expect(result.revenue).toBe(2200);
  });

  it("raising salary changes mandatory expenses and runway together", () => {
    const before = computeScenario(
      { baselineMonthlyRevenue: 4000, baselineMonthlyExpenses: 300 },
      settings.taxRatePercent,
      settings.salaryAmount,
      settings.baskets,
      3000
    );
    const after = computeScenario(
      { baselineMonthlyRevenue: 4000, baselineMonthlyExpenses: 300, newSalaryAmount: 3000 },
      settings.taxRatePercent,
      settings.salaryAmount,
      settings.baskets,
      3000
    );
    expect(after.salary).toBe(3000);
    expect(after.mandatoryMonthlyExpense).toBeGreaterThan(before.mandatoryMonthlyExpense);
    expect(after.currentRunwayMonths).toBeLessThan(before.currentRunwayMonths!);
  });

  it("handles a scenario with zero baseline revenue calmly", () => {
    const result = computeScenario(
      { baselineMonthlyRevenue: 0, baselineMonthlyExpenses: 300 },
      settings.taxRatePercent,
      settings.salaryAmount,
      settings.baskets,
      0
    );
    expect(result.revenue).toBe(0);
    expect(Number.isFinite(result.profit)).toBe(true);
    expect(result.coverage.covered).toBe(false);
  });
});

describe("overdue detection", () => {
  it("flags a pending invoice overdue by more than 14 days", () => {
    const p = project({ status: "PENDING", paymentDate: new Date("2026-06-01T00:00:00Z") });
    expect(isOverdue(p, new Date("2026-07-01T00:00:00Z"))).toBe(true);
  });

  it("does not flag a recently pending invoice as overdue", () => {
    const p = project({ status: "PENDING", paymentDate: new Date("2026-07-01T00:00:00Z") });
    expect(isOverdue(p, new Date("2026-07-05T00:00:00Z"))).toBe(false);
  });

  it("never flags a paid project as overdue", () => {
    const p = project({ status: "PAID", paymentDate: new Date("2026-01-01T00:00:00Z") });
    expect(isOverdue(p, new Date("2026-07-01T00:00:00Z"))).toBe(false);
  });
});

describe("month key helpers", () => {
  it("formats a month key with zero-padded month", () => {
    expect(monthKey(new Date("2026-01-05T00:00:00Z"))).toBe("2026-01");
  });

  it("adds months across year boundaries", () => {
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});
