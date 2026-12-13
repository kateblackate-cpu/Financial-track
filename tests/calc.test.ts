import { describe, it, expect } from "vitest";
import {
  revenueFact,
  invoiceState,
  forecastWindow,
  weighted,
  dealMidCents,
  afterSocialCents,
  freeRemainder,
  minRevenueCents,
  monthlyForecast,
  cashProjection,
  reserveBalance,
  dealConversion,
  recurringMonthly,
  effectiveRate,
  digitalConversion,
  experimentVerdict,
  initiativeProgress,
  tasksToPromote,
  validateTaskTransition,
  weekCapacity,
  yearlyCapacityHours,
  dealNeedsFollowUp,
  weekStart,
  monthRange,
  type TxLite,
  type PaymentLite,
  type TaskLite,
} from "../src/lib/calc";

const tax = { socialRate: 0.26, incomeTaxRate: null, businessCostCents: 20000, personalCostCents: 140000 };
const today = "2026-12-13";

describe("факт выручки и счета", () => {
  it("оплата €800 увеличивает факт ровно на €800 и уменьшает остаток счёта", () => {
    const inv = { id: "inv1", amountCents: 160000, dueDate: "2026-12-31", status: "SENT" as const };
    const before = invoiceState(inv, [], today);
    expect(before.remaining).toBe(160000);
    const txs: TxLite[] = [{ id: "t1", date: "2026-12-12", type: "INCOME", amountCents: 80000, invoiceId: "inv1" }];
    expect(revenueFact(txs, "2026-12-01", "2026-12-31").cents).toBe(80000);
    const after = invoiceState(inv, txs, today);
    expect(after.paid).toBe(80000);
    expect(after.remaining).toBe(80000);
    expect(after.state).toBe("PARTIAL");
  });

  it("просрочка — due_date раньше сегодня и остаток > 0", () => {
    const inv = { id: "inv1", amountCents: 50000, dueDate: "2026-12-01", status: "SENT" as const };
    expect(invoiceState(inv, [], today).state).toBe("OVERDUE");
    const paid: TxLite[] = [{ id: "t", date: "2026-12-02", type: "INCOME", amountCents: 50000, invoiceId: "inv1" }];
    expect(invoiceState(inv, paid, today).state).toBe("PAID");
  });

  it("расходы и переводы не являются выручкой", () => {
    const txs: TxLite[] = [
      { id: "1", date: "2026-12-02", type: "EXPENSE", amountCents: 1000 },
      { id: "2", date: "2026-12-02", type: "TRANSFER", amountCents: 5000, direction: "to_reserve" },
    ];
    expect(revenueFact(txs, "2026-12-01", "2026-12-31")).toEqual({ cents: 0, count: 0 });
    expect(reserveBalance(txs)).toBe(5000);
  });
});

describe("pipeline", () => {
  it("Aēstec в переговорах: не факт и не подписано; 50% × €2250 = €1125", () => {
    const p: PaymentLite = { id: "p", date: "2027-01-15", amountCents: 225000, probability: 0.5, status: "EXPECTED", contractActive: false };
    const w = forecastWindow([p], [], "2027-01-01", "2027-01-31");
    expect(w.signedCents).toBe(0);
    expect(w.weightedCents).toBe(112500);
    expect(revenueFact([], "2027-01-01", "2027-01-31").cents).toBe(0);
    expect(weighted(dealMidCents({ amountMinCents: 150000, amountMaxCents: 300000 }), 0.5)).toBe(112500);
  });

  it("неизвестная вероятность — «не оценена», не ноль", () => {
    const p: PaymentLite = { id: "p", date: "2027-01-15", amountCents: 100000, probability: null, status: "EXPECTED", contractActive: false };
    const w = forecastWindow([p], [], "2027-01-01", "2027-01-31");
    expect(w.unestimatedCount).toBe(1);
    expect(w.weightedCents).toBe(0);
    expect(weighted(100000, null)).toBeNull();
  });

  it("неподтверждённые платежи Atlas Art не становятся подписанными", () => {
    const rows: PaymentLite[] = ["01", "02", "03"].map((m) => ({
      id: m, date: `2027-${m}-15`, amountCents: 80000, probability: 0.5, status: "EXPECTED", contractActive: false,
    }));
    const w = forecastWindow(rows, [], "2027-01-01", "2027-03-31");
    expect(w.signedCents).toBe(0);
    expect(w.weightedCents).toBe(120000);
  });

  it("частичная оплата строки графика уменьшает остаток", () => {
    const p: PaymentLite = { id: "p", date: "2027-01-15", amountCents: 100000, probability: 1, status: "CONFIRMED", contractActive: true };
    const txs: TxLite[] = [{ id: "t", date: "2027-01-10", type: "INCOME", amountCents: 30000, paymentId: "p" }];
    expect(forecastWindow([p], txs, "2027-01-01", "2027-01-31").signedCents).toBe(70000);
  });
});

describe("налоги и остатки", () => {
  it("выручка €6000, 26%, расходы €200 → €4240, после личных €2840", () => {
    expect(afterSocialCents(600000, tax)).toBe(424000);
    const r = freeRemainder(600000, tax);
    expect(r.afterPersonalCents).toBe(284000);
    expect(r.incomeTaxUnknown).toBe(true);
  });

  it("минимальная выручка = (1400+200)/0,74 = €2162,16", () => {
    expect(minRevenueCents(tax)).toBe(216216);
  });
});

describe("помесячный прогноз", () => {
  it("пустой факт остаётся пустым, цель отделена от прогноза", () => {
    const rows = monthlyForecast(
      ["2027-01", "2027-02"],
      { "2027-01": 300000, "2027-02": 400000 },
      [{ id: "p", date: "2027-01-15", amountCents: 225000, probability: 0.5, status: "EXPECTED", contractActive: false }],
      [],
      { ...tax, startingReserveCents: 0 },
    );
    expect(rows[0].factCents).toBeNull();
    expect(rows[0].pipelineWeightedCents).toBe(112500);
    expect(rows[0].gapCents).toBe(300000 - 112500);
    expect(rows[0].freeFlowCents).toBeNull();
    expect(rows[1].conditionalCents).toBe(0);
  });

  it("при наличии факта считаются URSSAF и свободный поток", () => {
    const rows = monthlyForecast(["2027-01"], {}, [], [{ id: "t", date: "2027-01-05", type: "INCOME", amountCents: 600000 }], {
      ...tax,
      startingReserveCents: 0,
    });
    expect(rows[0].socialCents).toBe(156000);
    expect(rows[0].freeFlowCents).toBe(600000 - 160000 - 156000);
    expect(rows[0].cumulativeCents).toBe(284000);
  });
});

describe("кассовый прогноз", () => {
  it("неизвестный начальный баланс не подменяется нулём", () => {
    const c = cashProjection(null, [], [], today, 30, tax);
    expect(c.balanceKnown).toBe(false);
    expect(c.balanceSignedCents).toBeNull();
  });
  it("известный баланс уменьшается на обязательные расходы", () => {
    const c = cashProjection(100000, [], [], today, 30, tax);
    expect(c.balanceSignedCents!).toBeLessThan(0);
  });
});

describe("метрики", () => {
  it("конверсия при нулевом знаменателе — N/A", () => {
    expect(dealConversion([{ stage: "NEGOTIATION" }]).rate).toBeNull();
    expect(dealConversion([{ stage: "WON" }, { stage: "LOST" }]).rate).toBe(0.5);
  });
  it("регулярная выручка — только активные повторяющиеся договоры", () => {
    expect(
      recurringMonthly([
        { status: "ACTIVE", recurring: true, amountCents: 80000, periodMonths: 1 },
        { status: "COMPLETED", recurring: true, amountCents: 50000, periodMonths: 1 },
      ]).cents,
    ).toBe(80000);
  });
  it("эффективная ставка", () => {
    expect(effectiveRate(80000, 600)).toBe(8000);
    expect(effectiveRate(80000, 0)).toBeNull();
  });
  it("10 продаж по €39 = €390; при 500 посетителях конверсия 2%", () => {
    expect(10 * 3900).toBe(39000);
    expect(digitalConversion(10, 500)).toBe(0.02);
  });
  it("пороги теста workbook", () => {
    expect(experimentVerdict(80, 5)).toBe("insufficient");
    expect(experimentVerdict(150, 2)).toBe("revise");
    expect(experimentVerdict(150, 5)).toBe("extend");
    expect(experimentVerdict(150, 10)).toBe("go");
  });
});

describe("задачи", () => {
  const tasks: TaskLite[] = [
    { id: "a1", status: "DONE", dependsOn: [] },
    { id: "a2", status: "BACKLOG", dependsOn: ["a1"] },
    { id: "a3", status: "BACKLOG", dependsOn: ["a2"] },
    { id: "a5", status: "BACKLOG", dependsOn: ["a1"], trigger: "при согласии" },
  ];
  it("зависимая задача становится ready только после prerequisites", () => {
    expect(tasksToPromote(tasks)).toEqual(["a2"]);
  });
  it("done требует результата, blocked — причины", () => {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    expect(validateTaskTransition(tasks[1], "DONE", byId, {})).toBe("evidence_required");
    expect(validateTaskTransition(tasks[1], "BLOCKED", byId, {})).toBe("reason_required");
    expect(validateTaskTransition(tasks[2], "IN_PROGRESS", byId, {})).toBe("deps_not_done");
    expect(validateTaskTransition(tasks[1], "DONE", byId, { evidence: "PDF" })).toBeNull();
  });
  it("прогресс инициативы", () => {
    expect(initiativeProgress(tasks).done).toBe(1);
    expect(initiativeProgress(tasks).total).toBe(4);
  });
  it("превышение недельной ёмкости — предупреждение", () => {
    const w = weekStart("2026-12-16");
    expect(w).toBe("2026-12-14");
    const cap = weekCapacity(1, [{ id: "x", status: "READY", dependsOn: [], estimateMinutes: 90, dueDate: "2026-12-15" }], w);
    expect(cap.over).toBe(true);
    expect(cap.overByMinutes).toBe(30);
  });
  it("годовая ёмкость с учётом отпуска", () => {
    expect(yearlyCapacityHours(35, 4)).toBe(1680);
  });
});

describe("сделки", () => {
  it("открытая сделка без шага или с просроченной датой видна", () => {
    const base = { id: "d", stage: "NEGOTIATION" as const, amountMinCents: null, amountMaxCents: null, probability: null };
    expect(dealNeedsFollowUp({ ...base, nextAction: null, nextDate: null }, today)).toBe("missing");
    expect(dealNeedsFollowUp({ ...base, nextAction: "x", nextDate: "2026-12-01" }, today)).toBe("overdue");
    expect(dealNeedsFollowUp({ ...base, stage: "LOST", nextAction: null, nextDate: null }, today)).toBeNull();
  });
});

describe("даты", () => {
  it("диапазон месяца", () => {
    expect(monthRange("2027-02")).toEqual({ from: "2027-02-01", to: "2027-02-28" });
  });
});
