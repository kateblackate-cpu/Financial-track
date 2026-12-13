import Link from "next/link";
import { getRefOptions, getSummary } from "@/lib/data";
import { freeRemainder, toISO } from "@/lib/calc";
import { dateShort, eur, monthLabel, pct } from "@/lib/format";
import { Alert, PageHeader, Section, Stat, Tag } from "@/components/ui";
import { FinanceTabs } from "@/components/FinanceTabs";
import { EntityForm, Editor } from "@/components/EntityForm";

export default async function FinancePage() {
  const s = await getSummary();
  const refs = await getRefOptions();
  const back = "/finance";
  const rows = s.forecast;
  const tot = (k: "targetCents" | "pipelineWeightedCents" | "signedCents" | "factCents" | "gapCents") =>
    rows.reduce((a, r) => a + ((r[k] as number | null) ?? 0), 0);
  const examples = [s.minRevenue ?? 0, 300000, 500000, 600000].map((rev) => ({ rev, ...freeRemainder(rev, s.tax) }));

  return (
    <div>
      <PageHeader title="Finance" sub="Факт, подписанное, условный прогноз и цель — всегда раздельно. Пустой факт = данных нет, не ноль." />
      <FinanceTabs active="overview" />

      {s.cashRisk.level !== "ok" && <Alert tone={s.cashRisk.level === "risk" ? "risk" : "assume"}>{s.cashRisk.text}</Alert>}

      <Section title="Горизонты 30 / 90 / 365 дней: факт/подписано · условный прогноз · цель">
        <div className="card overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Горизонт</th>
                <th className="r">Подписано <Tag kind="signed" /></th>
                <th className="r">Условный прогноз <Tag kind="forecast" /></th>
                <th className="r">Цель <Tag kind="target" /></th>
                <th className="r">Плановые расходы</th>
                <th className="r">Остаток денег</th>
              </tr>
            </thead>
            <tbody>
              {s.horizons.map((h) => (
                <tr key={h.days}>
                  <td>{h.days} дней</td>
                  <td className="r num">{eur(h.w.signedCents)}</td>
                  <td className="r num v-forecast">
                    {eur(h.w.signedCents + h.w.weightedCents)}
                    {h.w.unestimatedCount > 0 && <div className="text-[11px]">+ не оценено: {h.w.unestimatedCount}</div>}
                  </td>
                  <td className="r num v-target">{eur(h.targetCents)}–{eur(h.targetMaxCents).replace("€", "")}</td>
                  <td className="r num">{eur(h.cash.plannedOutCents)}</td>
                  <td className={`r num ${h.cash.balanceKnown && h.cash.balanceSignedCents! < 0 ? "text-risk" : ""}`}>
                    {h.cash.balanceKnown ? eur(h.cash.balanceSignedCents) : <Tag kind="unknown">баланс не внесён</Tag>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-fg-muted">
          Остаток денег = текущий остаток + подписанные поступления − личные и бизнес-расходы − соц. отчисления − разовые плановые платежи. Прогноз привязан к дате оплаты, не
          подписания. <Link className="link" href="/settings#finance">Изменить допущения</Link>
        </p>
      </Section>

      <Section title="Помесячно (лист Forecast)">
        <div className="card overflow-x-auto">
          <table className="data text-[13px]">
            <thead>
              <tr>
                <th>Месяц</th>
                <th className="r">Цель</th>
                <th className="r">Pipeline (взвеш.)</th>
                <th className="r">Подписано</th>
                <th className="r">Факт</th>
                <th className="r">Разрыв</th>
                <th className="r">Расходы</th>
                <th className="r">URSSAF</th>
                <th className="r">Резерв IR</th>
                <th className="r">Свободный поток</th>
                <th className="r">Накоплено</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.month}>
                  <td className="whitespace-nowrap">{monthLabel(r.month)}</td>
                  <td className="r num v-target">{eur(r.targetCents)}</td>
                  <td className="r num v-forecast">
                    {eur(r.pipelineWeightedCents)}
                    {r.unestimatedCount > 0 && "*"}
                  </td>
                  <td className="r num">{eur(r.signedCents)}</td>
                  <td className="r num font-medium">{r.factCents == null ? <span className="text-fg-muted">—</span> : eur(r.factCents)}</td>
                  <td className={`r num ${r.gapCents ? "text-risk" : ""}`}>{eur(r.gapCents)}</td>
                  <td className="r num">{eur(r.expensesCents)}</td>
                  <td className="r num">{eur(r.socialCents)}</td>
                  <td className="r num">{r.factCents == null ? "—" : r.incomeTaxCents == null ? <Tag kind="unknown">?</Tag> : eur(r.incomeTaxCents)}</td>
                  <td className={`r num ${r.freeFlowCents != null && r.freeFlowCents < 0 ? "text-risk" : ""}`}>{eur(r.freeFlowCents)}</td>
                  <td className="r num">{eur(r.cumulativeCents)}</td>
                </tr>
              ))}
              <tr className="font-medium">
                <td>Итого</td>
                <td className="r num v-target">{eur(tot("targetCents"))}</td>
                <td className="r num v-forecast">{eur(tot("pipelineWeightedCents"))}</td>
                <td className="r num">{eur(tot("signedCents"))}</td>
                <td className="r num">{eur(tot("factCents"))}</td>
                <td className="r num">{eur(tot("gapCents"))}</td>
                <td colSpan={5} />
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-fg-muted">
          Разрыв = max(0, цель − факт − подписано − взвешенно). URSSAF, IR и свободный поток считаются только по факту. * — есть платежи с неоценённой вероятностью. IR:{" "}
          {s.tax.incomeTaxRate == null ? "ставка не задана — резерв не рассчитан" : pct(s.tax.incomeTaxRate)}.{" "}
          <Link className="link" href="/settings#targets">Цели по месяцам</Link>
        </p>
      </Section>

      <Section title="Сколько остаётся при разной выручке (допущения)">
        <div className="card overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th className="r">Выручка / мес.</th>
                <th className="r">− {pct(s.tax.socialRate)} соц. − {eur(s.tax.businessCostCents)} бизнес</th>
                <th className="r">− {eur(s.tax.personalCostCents)} личные</th>
                <th className="r">IR</th>
              </tr>
            </thead>
            <tbody>
              {examples.map((e) => (
                <tr key={e.rev}>
                  <td className="r num">{eur(e.rev, { precise: e.rev === s.minRevenue })}{e.rev === s.minRevenue && <span className="ml-2 text-xs text-fg-muted">минимум</span>}</td>
                  <td className="r num">{eur(e.afterSocialCents)}</td>
                  <td className={`r num ${e.afterPersonalCents < 0 ? "text-risk" : ""}`}>{eur(e.afterPersonalCents, { precise: true })}</td>
                  <td className="r">{e.incomeTaxUnknown ? <Tag kind="unknown">не рассчитан</Tag> : eur(e.incomeTaxCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-fg-muted">Не налоговый расчёт: режим URSSAF, VAT и CFE уточнить с бухгалтером.</p>
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Резерв">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Резерв (по переводам)" nature="fact" value={eur(s.reserve)} href="/finance/transactions?type=TRANSFER" />
            <Stat label="Цели" nature="target" value={s.reserveTargets.map((t) => eur(t)).join(" / ")} sub="1 / 3 / 6 мес. личных расходов" href="/settings#targets" />
          </div>
          <p className="mt-2 text-xs text-fg-muted">Резерв растёт только от операции «Перевод → В резерв», не от предполагаемого остатка.</p>
        </Section>
        <Section title="Разовые плановые платежи (налоги, CFE, подписки)">
          {s.fin.planned.length === 0 ? (
            <p className="text-sm text-fg-muted">Пока нет. Добавьте, когда узнаете суммы и даты — они уменьшат кассовый прогноз.</p>
          ) : (
            s.fin.planned.map((x) => (
              <div key={x.id} className="border-b border-line py-2 text-sm">
                <div className="flex justify-between">
                  <span>
                    {x.label} <Tag kind={x.status === "CONFIRMED" ? "fact" : "assume"}>{x.status === "CONFIRMED" ? "Подтверждено" : "Допущение"}</Tag>
                  </span>
                  <span className="num">{eur(x.amountCents)} {x.recurring ? "/ мес." : dateShort(toISO(x.date))}</span>
                </div>
                <Editor label="Изменить">
                  <EntityForm entity="plannedExpense" record={x} back={back} refs={refs} allowArchive />
                </Editor>
              </div>
            ))
          )}
          <div className="mt-2">
            <Editor label="+ Плановый платёж">
              <EntityForm entity="plannedExpense" back={back} refs={refs} defaults={{ recurring: false, status: "ASSUMPTION", category: "tax" }} />
            </Editor>
          </div>
        </Section>
      </div>
    </div>
  );
}
