import Link from "next/link";
import { getSummary } from "@/lib/data";
import { addDays, toISO } from "@/lib/calc";
import { dateFull, dateShort, eur, hours, pct } from "@/lib/format";
import { Alert, Empty, PageHeader, Progress, Section, Stat } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";

export default async function TodayPage() {
  const s = await getSummary();
  const back = "/today";
  const weekEnd = addDays(s.week, 6);
  const open = s.tasks.filter((t) => !["DONE", "CANCELLED"].includes(t.status));

  // Порядок §9: просроченное → переговоры (A) → ближайший коммерческий эффект → visibility → MVP → backlog.
  const rank = (t: (typeof open)[number]) => {
    const due = toISO(t.dueDate);
    const overdue = due && due < s.today ? 0 : 1;
    return [overdue, t.initiative?.priority ?? 9, due ?? "9999", t.sortOrder] as const;
  };
  const cmp = (a: (typeof open)[number], b: (typeof open)[number]) => {
    const ra = rank(a);
    const rb = rank(b);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] < rb[i] ? -1 : 1;
    return 0;
  };
  const focus = s.focus.filter((t) => !["CANCELLED"].includes(t.status));
  const suggestions = open
    .filter((t) => t.kind === "STRATEGIC" && (t.status === "READY" || t.status === "IN_PROGRESS") && !focus.some((f) => f.id === t.id))
    .sort(cmp)
    .slice(0, Math.max(0, 3 - focus.length) + 2);
  const thisWeek = open
    .filter((t) => !focus.some((f) => f.id === t.id) && t.dueDate && toISO(t.dueDate)! <= weekEnd && t.kind === "STRATEGIC")
    .sort(cmp);
  const nextCommercial = s.followUps[0]?.deal ?? s.openDeals.find((d) => d.nextDate);

  return (
    <div>
      <PageHeader title="Today" sub={`${dateFull(s.today)} · неделя ${dateShort(s.week)}–${dateShort(weekEnd)}`} />

      {s.cashRisk.level === "risk" && <Alert tone="risk">Кассовый разрыв: {s.cashRisk.text}</Alert>}
      {s.cashRisk.level === "unknown" && (
        <Alert tone="assume">
          {s.cashRisk.text}{" "}
          <Link href="/settings#finance" className="link">
            Внести остаток
          </Link>
        </Alert>
      )}
      {s.overdueInvoices.length > 0 && (
        <Alert tone="risk">
          Просроченные оплаты: {s.overdueInvoices.map((i) => `№ ${i.row.number} (${eur(i.remaining)})`).join(", ")}.{" "}
          <Link href="/finance/invoices" className="link">
            Открыть счета
          </Link>
        </Alert>
      )}
      {s.followUps.length > 0 && (
        <Alert tone="risk">
          Сделки без follow-up:{" "}
          {s.followUps.map((f, i) => (
            <span key={f.deal.id}>
              {i > 0 && ", "}
              <Link href={`/crm/deals/${f.deal.id}`} className="link">
                {f.deal.title}
              </Link>{" "}
              ({f.issue === "missing" ? "нет шага/даты" : `шаг просрочен с ${dateShort(toISO(f.deal.nextDate))}`})
            </span>
          ))}
        </Alert>
      )}
      {s.capacity.over && (
        <Alert tone="risk">
          Неделя перегружена: запланировано {hours(s.capacity.plannedMinutes)} при доступных {hours(s.capacity.availableMinutes)}. Перенесите задачи с
          низким приоритетом (MVP, backlog) — система не добавляет часы автоматически.
        </Alert>
      )}

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <Stat
          label="Часы недели"
          value={`${hours(s.capacity.plannedMinutes)} / ${hours(s.capacity.availableMinutes)}`}
          sub={`Загрузка ${pct(s.capacity.utilization)} · оценки задач со сроком на этой неделе`}
          href="/roadmap"
          tone={s.capacity.over ? "risk" : undefined}
        />
        <Stat label="Получено в этом месяце" value={s.factMonth.count ? eur(s.factMonth.cents) : "нет данных"} nature={s.factMonth.count ? "fact" : "unknown"} href="/finance/transactions" sub={`${s.factMonth.count} поступл.`} />
        <Stat
          label="Ближайший коммерческий шаг"
          value={nextCommercial?.nextAction ?? "—"}
          sub={nextCommercial ? `${nextCommercial.title} · ${dateShort(toISO(nextCommercial.nextDate))}` : "Нет открытых сделок"}
          href={nextCommercial ? `/crm/deals/${nextCommercial.id}` : "/crm"}
        />
      </div>

      <Section title={`Три стратегические задачи недели (${focus.length}/3)`}>
        {focus.length === 0 ? (
          <Empty>Тройка недели не выбрана. Отметьте ☆ у задач ниже или выберите их в Weekly Review.</Empty>
        ) : (
          <div className="card px-4">
            {focus.map((t) => {
              const ip = s.initiativeProgress.find((x) => x.ini.id === t.initiativeId);
              // Следующий шаг: сама задача, а после выполнения — открывшаяся зависимая или следующая в инициативе.
              const dep = t.dependents.find((d) => d.status === "READY" || d.status === "IN_PROGRESS");
              const step = t.status === "DONE" ? (dep ?? ip?.next ?? null) : { id: t.id, code: t.code };
              return (
                <div key={t.id}>
                  <TaskRow t={t} back={back} today={s.today} week={s.week} />
                  {ip && (
                    <div className="-mt-1 mb-3 flex items-center gap-3 text-xs text-fg-muted">
                      <div className="w-32">
                        <Progress ratio={ip.total ? ip.done / ip.total : null} />
                      </div>
                      <span>
                        {ip.ini.code}: {ip.done}/{ip.total}
                      </span>
                      {step && (
                        <Link href={`/tasks/${step.id}`} className="btn btn-ghost btn-sm">
                          Открыть следующий шаг{step.code ? `: ${step.code}` : ""}
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {focus.length < 3 && suggestions.length > 0 && (
          <div className="mt-4">
            <div className="mb-1 text-xs text-fg-muted">Предложено по правилу приоритизации (cash risk → переговоры → коммерческий эффект → visibility → MVP). Подтвердите ☆:</div>
            <div className="card px-4">
              {suggestions.map((t) => (
                <TaskRow key={t.id} t={t} back={back} today={s.today} week={s.week} />
              ))}
            </div>
          </div>
        )}
      </Section>

      <Section title="Клиентские дедлайны (операционные обязательства)">
        {s.clientDeadlines.length === 0 ? (
          <Empty>
            Нет клиентских задач. Добавьте их в <Link href="/projects" className="link">Client Projects</Link> — они учитываются отдельно от тройки недели.
          </Empty>
        ) : (
          <div className="card px-4">
            {s.clientDeadlines.slice(0, 8).map((t) => (
              <TaskRow key={t.id} t={t} back={back} today={s.today} week={s.week} showFocus={false} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Остальное на этой неделе" actions={<Link href="/roadmap" className="text-xs link">Весь roadmap</Link>}>
        {thisWeek.length === 0 ? (
          <Empty>На этой неделе больше нет задач со сроком.</Empty>
        ) : (
          <div className="card px-4">
            {thisWeek.map((t) => (
              <TaskRow key={t.id} t={t} back={back} today={s.today} week={s.week} />
            ))}
          </div>
        )}
      </Section>

      <p className="text-xs text-fg-muted">
        После работы (2 минуты): «Завершить» — результат, минуты и следующий шаг. Входящий запрос — «+ Добавить → Сделка». Оплата — «+ Добавить → Поступление» со
        связью со счётом.
      </p>
    </div>
  );
}
