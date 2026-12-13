import Link from "next/link";
import { getSummary } from "@/lib/data";
import { forecastWindow, monthRange, revenueFact, addMonths } from "@/lib/calc";
import { dateShort, eur, eurRange, hours, monthLabel, pct } from "@/lib/format";
import { Alert, PageHeader, Progress, Section, Stat, Tabs } from "@/components/ui";
import { ForecastChart } from "@/components/ForecastChart";
import { DEAL_STAGES } from "@/lib/entities";

const PERIODS = { month: "Месяц", quarter: "Квартал", year: "Год" } as const;

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { period: raw } = await searchParams;
  const period = (raw && raw in PERIODS ? raw : "month") as keyof typeof PERIODS;
  const s = await getSummary();
  const n = period === "month" ? 1 : period === "quarter" ? 3 : 12;
  const from = monthRange(s.month).from;
  const to = monthRange(addMonths(s.month, n - 1)).to;
  const fact = revenueFact(s.fin.txs, from, to);
  const w = forecastWindow(s.fin.payments, s.fin.txs, from, to);
  const months = Array.from({ length: n }, (_, i) => addMonths(s.month, i));
  // Помесячная цель из листа Forecast; где её нет — общая цель-минимум из Settings.
  const fallback = s.p.revenue_target_min == null ? null : Math.round(s.p.revenue_target_min * 100);
  const targetRows = months.map((m) => s.fin.targets.find((t) => t.month === m)?.targetCents ?? fallback);
  const usedFallback = months.some((m) => !s.fin.targets.some((t) => t.month === m));
  const targetKnown = targetRows.filter((x) => x != null) as number[];
  const target = targetKnown.length ? targetKnown.reduce((a, b) => a + b, 0) : null;
  const gap = target == null ? null : Math.max(0, target - fact.cents - w.signedCents - w.weightedCents);
  const stageCounts = DEAL_STAGES.map((st) => ({ ...st, count: s.deals.filter((d) => d.stage === st.value).length }));
  const reserveNext = s.reserveTargets.find((t) => t != null && s.reserve < t) ?? s.reserveTargets[2];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        sub={`${monthLabel(s.month)}${n > 1 ? ` — ${monthLabel(addMonths(s.month, n - 1))}` : ""}. Каждая цифра открывает свой источник.`}
      />
      <Tabs active={period} items={Object.entries(PERIODS).map(([k, l]) => ({ key: k, label: l, href: `/dashboard?period=${k}` }))} />

      {s.cashRisk.level !== "ok" && <Alert tone={s.cashRisk.level === "risk" ? "risk" : "assume"}>{s.cashRisk.text}</Alert>}

      <Section title="Деньги за период">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Получено" nature={fact.count ? "fact" : "unknown"} value={fact.count ? eur(fact.cents) : "нет данных"} sub={`${fact.count} поступл. без VAT`} href="/finance/transactions" />
          <Stat label="Цель" nature="target" value={eur(target)} sub={target == null ? "цель на период не задана" : usedFallback ? "общая цель €5000+/мес. (Settings) · не прогноз" : "лист Forecast · не прогноз"} href="/settings#targets" />
          <Stat label="Подписано, к оплате" nature="signed" value={eur(w.signedCents)} sub="по графику действующих договоров" href="/finance/pipeline" />
          <Stat
            label="Ожидается (взвешенно)"
            nature="forecast"
            value={eur(w.weightedCents)}
            sub={`неподписанное × вероятность${w.unestimatedCount ? ` · не оценено: ${w.unestimatedCount}` : ""}`}
            href="/finance/pipeline"
          />
          <Stat label="Разрыв к цели" value={eur(gap)} sub="цель − (факт + подписано + взвешенно)" tone={gap ? "risk" : undefined} href="/finance" />
          <Stat label="Регулярная выручка / мес." nature="signed" value={eur(s.recurring.cents)} sub="активные повторяющиеся договоры (Atlas Art — продление не подтверждено)" href="/crm/contracts" />
          <Stat label="Дебиторка" value={eur(s.receivableCents)} sub={`${s.overdueInvoices.length} просрочено`} tone={s.overdueInvoices.length ? "risk" : undefined} href="/finance/invoices" />
          <Stat label="Минимальная выручка" nature="assume" value={eur(s.minRevenue, { precise: true })} sub="(личные + бизнес) / (1 − 26%) · ориентир €2200–2500" href="/settings#finance" />
        </div>
      </Section>

      <Section title="Cash flow: факт, подписано, прогноз и цель по месяцам" actions={<Link href="/finance" className="link text-xs">Таблица</Link>}>
        <div className="card p-4">
          <ForecastChart rows={s.forecast} />
        </div>
      </Section>

      <Section title="Кассовый прогноз (остаток денег)">
        <div className="grid gap-3 sm:grid-cols-3">
          {s.horizons.map((h) => (
            <Stat
              key={h.days}
              label={`${h.days} дней`}
              nature={h.cash.balanceKnown ? "forecast" : "unknown"}
              value={h.cash.balanceKnown ? eur(h.cash.balanceSignedCents) : "баланс неизвестен"}
              tone={h.cash.balanceKnown && h.cash.balanceSignedCents! < 0 ? "risk" : undefined}
              sub={
                h.cash.balanceKnown
                  ? `только подписанное; с взвешенными возможностями ${eur(h.cash.balanceConditionalCents)}`
                  : `поступит: подписано ${eur(h.w.signedCents)}, взвешенно ${eur(h.w.weightedCents)}; расходы ${eur(h.cash.plannedOutCents)}`
              }
              href="/finance"
            />
          ))}
        </div>
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Воронка сделок">
          <div className="card p-4">
            {stageCounts.map((st) => (
              <Link key={st.value} href={`/crm?stage=${st.value}`} className="flex items-center gap-3 py-1 hover:underline">
                <span className="w-28 text-sm">{st.label}</span>
                <div className="flex-1">
                  <Progress ratio={s.deals.length ? st.count / s.deals.length : 0} tone={st.value === "WON" ? "success" : st.value === "LOST" ? "risk" : undefined} />
                </div>
                <span className="num w-6 text-right text-sm">{st.count}</span>
              </Link>
            ))}
            <div className="mt-3 border-t border-line pt-3 text-xs text-fg-muted">
              Взвешенный pipeline по сделкам: <span className="v-forecast">{eur(s.dealPipeline.weightedCents)}</span>
              {s.dealPipeline.unknownAmount > 0 && ` · сумма неизвестна: ${s.dealPipeline.unknownAmount}`}
              {s.dealPipeline.unestimated > 0 && ` · вероятность не оценена: ${s.dealPipeline.unestimated}`}
              <br />
              Конверсия: {pct(s.conversion.rate)} (won {s.conversion.won} / закрыто {s.conversion.sample}, вся история)
            </div>
          </div>
        </Section>

        <Section title="Загрузка и резерв">
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat
              label={`Неделя с ${dateShort(s.week)}`}
              value={`${hours(s.capacity.plannedMinutes)} / ${hours(s.capacity.availableMinutes)}`}
              sub={`загрузка ${pct(s.capacity.utilization)}`}
              tone={s.capacity.over ? "risk" : undefined}
              href="/roadmap"
            />
            <Stat label="Ёмкость / год" nature="assume" value={`${s.yearlyCapacity} ч`} sub="35 ч × (52 − 4 недели отпуска)" href="/settings#capacity" />
            <Stat
              label="Резерв"
              nature="fact"
              value={eur(s.reserve)}
              sub={`по фактическим переводам · следующая цель ${eur(reserveNext)}`}
              href="/finance/transactions?type=TRANSFER"
            />
            <Stat label="При цели €6000" nature="target" value={eur(s.atTarget.afterPersonalCents)} sub={`после 26%, бизнеса и личных; IR ${s.atTarget.incomeTaxUnknown ? "не рассчитан" : eur(s.atTarget.incomeTaxCents)}`} href="/settings#finance" />
          </div>
        </Section>
      </div>

      <Section title="Прогресс инициатив" actions={<Link href="/roadmap" className="link text-xs">Roadmap</Link>}>
        <div className="card divide-y divide-line">
          {s.initiativeProgress.map(({ ini, done, total, next }) => (
            <Link key={ini.id} href={`/roadmap#ini-${ini.code}`} className="grid items-center gap-3 px-4 py-2.5 hover:bg-bg sm:grid-cols-[2fr_1fr_auto]">
              <span>
                <span className="num mr-2 font-medium">{ini.code}</span>
                {ini.title} <span className="text-xs text-fg-muted">· {ini.period}</span>
              </span>
              <Progress ratio={total ? done / total : null} />
              <span className="num text-xs text-fg-muted">
                {done}/{total}
                {next && ` · далее ${next.code}`}
              </span>
            </Link>
          ))}
        </div>
      </Section>

      <Section title="Партнёрства и продукт">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Оплаченные коллаборации" nature="fact" value={String(s.paidCollabs)} sub={`бартер / без гонорара: ${s.barterCount} — не выручка`} href="/partnerships" />
          {s.experiments.map((e) => (
            <Stat
              key={e.id}
              label={e.title}
              value={e.visitors == null ? "тест не запущен" : `${e.purchases ?? 0} / ${e.visitors}`}
              nature={e.visitors == null ? "unknown" : "fact"}
              sub={e.visitors ? `покупки / посетители · конверсия ${pct(e.visitors ? (e.purchases ?? 0) / e.visitors : null, 1)}` : `дедлайн ${dateShort(e.deadline?.toISOString().slice(0, 10))}`}
              href="/lab"
            />
          ))}
          <Stat label="Открытые сделки" value={String(s.openDeals.length)} sub={s.openDeals.map((d) => `${d.title.split(" — ")[0]} ${eurRange(d.amountMinCents, d.amountMaxCents)}`).join(" · ")} href="/crm" />
        </div>
      </Section>
    </div>
  );
}
