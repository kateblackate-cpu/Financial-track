import { describe, it, expect } from "vitest";
import { INITIATIVES, MONTHLY_TARGETS, PARAMETERS, SERVICES, FIRST_WEEK_FOCUS } from "../src/lib/seed";
import { minRevenueCents } from "../src/lib/calc";

describe("начальные данные из ТЗ и Excel", () => {
  const tasks = INITIATIVES.flatMap((i) => i.tasks);
  it("все шаги планов A–G превращены в задачи", () => {
    expect(INITIATIVES.map((i) => i.code).join("")).toBe("ABCDEFG");
    expect(tasks).toHaveLength(9 + 10 + 6 + 7 + 10 + 7 + 9);
  });
  it("зависимости ссылаются на существующие более ранние шаги той же инициативы", () => {
    for (const ini of INITIATIVES) {
      const seen = new Set<string>();
      for (const t of ini.tasks) {
        for (const d of t.deps ?? []) expect(seen.has(d), `${t.c} → ${d}`).toBe(true);
        seen.add(t.c);
      }
    }
  });
  it("тройка первой недели — из плана A", () => {
    expect(FIRST_WEEK_FOCUS).toHaveLength(3);
    expect(FIRST_WEEK_FOCUS.every((c) => c.startsWith("A"))).toBe(true);
  });
  it("цели Forecast: 12 месяцев, годовой план €65 000", () => {
    expect(Object.keys(MONTHLY_TARGETS)).toHaveLength(12);
    expect(Object.values(MONTHLY_TARGETS).reduce((a, b) => a + b, 0)).toBe(65000);
  });
  it("допущения Inputs дают минимум €2162,16", () => {
    const v = (k: string) => PARAMETERS.find((p) => p[0] === k)![2];
    expect(minRevenueCents({ socialRate: v("social_rate")!, incomeTaxRate: v("income_tax_rate"), personalCostCents: v("personal_cost")! * 100, businessCostCents: v("business_cost")! * 100 })).toBe(216216);
  });
  it("каталог услуг — 13 позиций", () => {
    expect(SERVICES).toHaveLength(13);
  });
});
