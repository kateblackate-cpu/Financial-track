import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getRefOptions, getSummary } from "@/lib/data";
import { dateShort, hours } from "@/lib/format";
import { toISO } from "@/lib/calc";
import { Empty, PageHeader, Progress, Section, Tag } from "@/components/ui";
import { EntityForm, Editor } from "@/components/EntityForm";
import { TaskRow } from "@/components/TaskRow";

export default async function RoadmapPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const s = await getSummary();
  const refs = await getRefOptions();
  const back = `/roadmap${show ? `?show=${show}` : ""}`;
  const goals = await prisma.goal.findMany({ where: { archivedAt: null }, orderBy: { sortOrder: "asc" }, include: { initiatives: { where: { archivedAt: null }, orderBy: { code: "asc" } } } });
  const kpis = await prisma.kpiTarget.findMany({ where: { archivedAt: null }, orderBy: [{ sortOrder: "asc" }, { month: "asc" }] });
  const kpiMonths = [...new Set(kpis.map((k) => k.month))].sort();
  const kpiMetrics = [...new Set(kpis.map((k) => k.metric))];
  const hideDone = show !== "all";
  const orphan = s.tasks.filter((t) => !t.initiativeId && !t.projectId);

  return (
    <div>
      <PageHeader
        title="Goals & Roadmap"
        sub="Цель → инициатива → задача 15–120 мин. Сроки предложены для планирования, не подтверждены — меняйте с причиной."
        actions={
          <Link href={hideDone ? "/roadmap?show=all" : "/roadmap"} className="btn btn-ghost btn-sm">
            {hideDone ? "Показать выполненные" : "Скрыть выполненные"}
          </Link>
        }
      />

      <Section title="KPI Q1 2027 (цель, не прогноз)">
        <div className="card overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Метрика</th>
                {kpiMonths.map((m) => (
                  <th key={m} className="r">{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {kpiMetrics.map((metric) => (
                <tr key={metric}>
                  <td>{metric}</td>
                  {kpiMonths.map((m) => (
                    <td key={m} className="r num v-target">{kpis.find((k) => k.metric === metric && k.month === m)?.target ?? "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-fg-muted">Факт по KPI вносится в Weekly Review. Изменить цели — Settings.</p>
      </Section>

      {goals.map((g) => (
        <section key={g.id} className="mb-10">
          <div className="mb-3 border-b border-ink pb-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="serif text-xl">{g.title}</h2>
              <Tag kind="target" />
            </div>
            <div className="mt-1 text-xs text-fg-muted">
              {g.metric} · baseline {g.baseline ?? "—"} · target {g.target} · срок {dateShort(toISO(g.deadline))}
            </div>
            {g.notes && <div className="mt-1 text-xs text-fg-muted">{g.notes}</div>}
            <div className="mt-2">
              <Editor label="Изменить цель">
                <EntityForm entity="goal" record={g} back={back} refs={refs} allowArchive />
              </Editor>
            </div>
          </div>
          {g.initiatives.length === 0 && <Empty>Нет инициатив. Добавьте инициативу ниже и привяжите к этой цели.</Empty>}
          {g.initiatives.map((ini) => {
            const tasks = s.tasks.filter((t) => t.initiativeId === ini.id);
            const ip = s.initiativeProgress.find((x) => x.ini.id === ini.id)!;
            const visible = hideDone ? tasks.filter((t) => t.status !== "DONE" && t.status !== "CANCELLED") : tasks;
            const est = tasks.filter((t) => t.status !== "CANCELLED").reduce((a, t) => a + (t.estimateMinutes ?? 0), 0);
            const act = tasks.reduce((a, t) => a + t.actualMinutes, 0);
            return (
              <div key={ini.id} id={`ini-${ini.code}`} className="mb-6 ml-0 sm:ml-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-medium">
                    <span className="num mr-2">{ini.code}.</span>
                    {ini.title} <span className="text-xs font-normal text-fg-muted">· {ini.period} · приоритет {ini.priority}</span>
                  </h3>
                  <div className="flex w-56 items-center gap-2 text-xs text-fg-muted">
                    <Progress ratio={ip.total ? ip.done / ip.total : null} tone={ip.total && ip.done === ip.total ? "success" : undefined} />
                    <span className="num whitespace-nowrap">{ip.done}/{ip.total}</span>
                  </div>
                </div>
                <div className="mt-1 text-xs text-fg-muted">
                  Успех: {ini.successCriterion ?? "—"} · оценка {hours(est)}
                  {ini.hoursBudget != null && ` из бюджета ${ini.hoursBudget} ч`} · факт {hours(act)}
                  {ini.hoursBudget != null && est / 60 > ini.hoursBudget && <span className="text-risk"> · оценки превышают бюджет</span>}
                </div>
                {ini.notes && <div className="mt-1 text-xs text-fg-muted">{ini.notes}</div>}
                <div className="card mt-2 px-4">
                  {visible.length === 0 ? (
                    <div className="py-3 text-sm text-fg-muted">Все задачи выполнены.</div>
                  ) : (
                    visible.map((t) => <TaskRow key={t.id} t={t} back={back} today={s.today} week={s.week} />)
                  )}
                </div>
                <div className="mt-2 flex gap-4">
                  <Link href={`/new?entity=task&initiativeId=${ini.id}`} className="text-xs text-fg-muted underline underline-offset-2 hover:text-fg">
                    + Задача
                  </Link>
                  <Editor label="Изменить инициативу">
                    <EntityForm entity="initiative" record={ini} back={back} refs={refs} allowArchive />
                  </Editor>
                </div>
              </div>
            );
          })}
        </section>
      ))}

      {orphan.length > 0 && (
        <Section title="Задачи без инициативы">
          <div className="card px-4">
            {orphan.map((t) => (
              <TaskRow key={t.id} t={t} back={back} today={s.today} week={s.week} />
            ))}
          </div>
        </Section>
      )}

      <div className="flex flex-wrap gap-6 border-t border-border pt-4">
        <Editor label="+ Цель">
          <EntityForm entity="goal" back={back} refs={refs} defaults={{ status: "ACTIVE" }} />
        </Editor>
        <Editor label="+ Инициатива">
          <EntityForm entity="initiative" back={back} refs={refs} defaults={{ status: "ACTIVE", priority: 3 }} />
        </Editor>
      </div>
    </div>
  );
}
