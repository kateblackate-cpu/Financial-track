import { prisma } from "@/lib/prisma";
import { getSummary } from "@/lib/data";
import { closeWeek } from "@/app/actions/review";
import { addDays, toISO } from "@/lib/calc";
import { dateShort, eur, hours } from "@/lib/format";
import { Empty, PageHeader, Section, Tag } from "@/components/ui";

type Snap = Record<string, number | null | string | Record<string, unknown>>;

function delta(a: unknown, b: unknown, money = false) {
  if (typeof a !== "number" || typeof b !== "number") return null;
  const d = a - b;
  if (d === 0) return <span className="text-fg-muted">±0</span>;
  return <span className={d > 0 ? "text-success" : "text-risk"}>{money ? eur(d, { sign: true }) : d > 0 ? `+${d}` : d}</span>;
}

export default async function ReviewPage() {
  const s = await getSummary();
  const reviews = await prisma.weeklyReview.findMany({ where: { archivedAt: null }, orderBy: { weekStart: "desc" } });
  // Закрываем прошлую неделю и планируем текущую (в воскресенье — следующую).
  const planWeek = s.week;
  const reviewWeek = addDays(planWeek, -7);
  const existing = reviews.find((r) => toISO(r.weekStart) === reviewWeek);
  const weekLogs = await prisma.timeLog.aggregate({
    where: { archivedAt: null, date: { gte: new Date(`${reviewWeek}T00:00:00Z`), lte: new Date(`${addDays(reviewWeek, 6)}T00:00:00Z`) } },
    _sum: { minutes: true },
  });
  const candidates = s.tasks
    .filter((t) => t.kind === "STRATEGIC" && ["READY", "IN_PROGRESS", "BLOCKED", "BACKLOG"].includes(t.status) && !t.trigger)
    .sort((a, b) => (a.initiative?.priority ?? 9) - (b.initiative?.priority ?? 9) || (toISO(a.dueDate) ?? "9").localeCompare(toISO(b.dueDate) ?? "9"));
  const chosen = new Set(s.focus.map((t) => t.id));
  const missing: string[] = [];
  if (s.p.bank_balance == null) missing.push("текущий остаток на счёте");
  if (s.tax.incomeTaxRate == null) missing.push("ставка подоходного налога (IR)");
  if (s.fin.txRows.length === 0) missing.push("поступления и расходы (операции)");

  const kpi = (name: string, label: string, def?: number | null) => (
    <label className="text-sm">
      <span className="mb-1 block text-xs text-fg-muted">{label}</span>
      <input name={name} inputMode="numeric" className="field" defaultValue={String((existing as Record<string, unknown> | undefined)?.[name] ?? def ?? "")} />
    </label>
  );

  return (
    <div>
      <PageHeader title="Weekly Review" sub="Понедельник, 20–30 минут: сверить деньги → обновить сделки → KPI → загрузка и риски → три задачи." />

      {missing.length > 0 && (
        <div className="mb-6 border border-assume/30 bg-assume-soft px-4 py-3 text-sm text-assume">Не хватает критических данных: {missing.join(", ")}. Остальное система посчитает сама.</div>
      )}

      <form action={closeWeek}>
        <input type="hidden" name="week" value={reviewWeek} />
        <input type="hidden" name="planWeek" value={planWeek} />
        <Section title={`1. Факт недели ${dateShort(reviewWeek)}–${dateShort(addDays(reviewWeek, 6))} (лист Weekly)`}>
          <div className="card grid gap-3 p-4 sm:grid-cols-4">
            {kpi("inquiries", "Запросы")}
            {kpi("proposals", "Предложения")}
            {kpi("sales", "Продажи")}
            {kpi("newContacts", "Новые контакты")}
            {kpi("digitalSales", "Digital продажи")}
            {kpi("paidCollabs", "Paid collabs")}
            {kpi("hours", "Часы всего", weekLogs._sum.minutes ? Math.round(weekLogs._sum.minutes / 6) / 10 : null)}
          </div>
          <p className="mt-1 text-xs text-fg-muted">Пустое поле = не измерено (не ноль). Часы предзаполнены из журнала времени.</p>
        </Section>

        <Section title="2. Деньги и pipeline сейчас (сохранится в snapshot)">
          <div className="card grid gap-x-8 gap-y-1 p-4 text-sm sm:grid-cols-2">
            <div className="flex justify-between"><span>Получено в месяце <Tag kind="fact" /></span><span className="num">{s.factMonth.count ? eur(s.factMonth.cents) : "—"}</span></div>
            <div className="flex justify-between"><span>Подписано, 90 дней <Tag kind="signed" /></span><span className="num">{eur(s.horizons[1].w.signedCents)}</span></div>
            <div className="flex justify-between"><span>Взвешенно, 90 дней <Tag kind="forecast" /></span><span className="num v-forecast">{eur(s.horizons[1].w.weightedCents)}</span></div>
            <div className="flex justify-between"><span>Резерв</span><span className="num">{eur(s.reserve)}</span></div>
            <div className="flex justify-between"><span>Просроченные счета</span><span className="num">{s.overdueInvoices.length}</span></div>
            <div className="flex justify-between"><span>Сделки без follow-up</span><span className={`num ${s.followUps.length ? "text-risk" : ""}`}>{s.followUps.length}</span></div>
            <div className="flex justify-between"><span>Просроченные задачи</span><span className={`num ${s.overdueTasks.length ? "text-risk" : ""}`}>{s.overdueTasks.length}</span></div>
            <div className="flex justify-between"><span>Загрузка недели {dateShort(planWeek)}</span><span className={`num ${s.capacity.over ? "text-risk" : ""}`}>{hours(s.capacity.plannedMinutes)} / {hours(s.capacity.availableMinutes)}</span></div>
          </div>
        </Section>

        <Section title={`3. Три стратегические задачи на неделю ${dateShort(planWeek)}–${dateShort(addDays(planWeek, 6))}`}>
          <div className="card max-h-96 overflow-y-auto p-2">
            {candidates.map((t) => (
              <label key={t.id} className="flex items-start gap-2 border-b border-line px-2 py-1.5 text-sm">
                <input type="checkbox" name="taskIds" value={t.id} defaultChecked={chosen.has(t.id)} className="mt-1" />
                <span>
                  <span className="num font-medium">{t.code}</span> {t.title}
                  <span className="block text-xs text-fg-muted">{t.status} · срок {dateShort(toISO(t.dueDate))} · {t.estimateMinutes ?? "—"} мин</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-fg-muted">Максимум три. Порядок: cash risk → переговоры → коммерческий эффект → visibility → MVP. Новые направления — только явным решением.</p>
        </Section>

        <Section title="4. Выводы">
          <div className="grid gap-3 sm:grid-cols-2">
            <textarea name="conclusions" className="field" rows={4} placeholder="Выводы: что сработало, что нет" defaultValue={existing?.conclusions ?? ""} />
            <textarea name="blockers" className="field" rows={4} placeholder="Блокеры и риски" defaultValue={existing?.blockers ?? ""} />
          </div>
        </Section>
        <button className="btn">{existing ? "Обновить review и утвердить план" : "Закрыть неделю и утвердить план"}</button>
      </form>

      <Section title="История (snapshot не переписывается при изменении целей)">
        {reviews.length === 0 ? (
          <Empty>Пока нет закрытых недель.</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="data">
              <thead><tr><th>Неделя</th><th className="r">Запросы</th><th className="r">Предл.</th><th className="r">Продажи</th><th className="r">Контакты</th><th className="r">Часы</th><th className="r">Факт месяца</th><th className="r">Δ</th><th className="r">Резерв</th><th>Выводы</th></tr></thead>
              <tbody>
                {reviews.map((r, i) => {
                  const snap = r.snapshot as Snap;
                  const before = reviews[i + 1];
                  const bs = before?.snapshot as Snap | undefined;
                  return (
                    <tr key={r.id}>
                      <td className="num whitespace-nowrap">{dateShort(toISO(r.weekStart))}</td>
                      <td className="r num">{r.inquiries ?? "—"} {before && delta(r.inquiries, before.inquiries)}</td>
                      <td className="r num">{r.proposals ?? "—"}</td>
                      <td className="r num">{r.sales ?? "—"} {before && delta(r.sales, before.sales)}</td>
                      <td className="r num">{r.newContacts ?? "—"}</td>
                      <td className="r num">{r.hours ?? "—"}</td>
                      <td className="r num">{eur(snap.factMonthCents as number | null)}</td>
                      <td className="r num">{bs && delta(snap.factMonthCents, bs.factMonthCents, true)}</td>
                      <td className="r num">{eur(snap.reserveCents as number | null)}</td>
                      <td className="text-xs">{r.conclusions}{r.blockers && <div className="text-risk">{r.blockers}</div>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
