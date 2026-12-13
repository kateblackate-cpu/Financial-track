import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getRefOptions, getSummary } from "@/lib/data";
import { logTime } from "@/app/actions/tasks";
import { dateShort, hours } from "@/lib/format";
import { toISO } from "@/lib/calc";
import { PageHeader, Section } from "@/components/ui";
import { EntityForm, Editor } from "@/components/EntityForm";
import { TaskRow } from "@/components/TaskRow";
import { archiveEntity } from "@/app/actions/crud";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSummary();
  const t = s.tasks.find((x) => x.id === id);
  if (!t) notFound();
  const full = await prisma.task.findUniqueOrThrow({
    where: { id },
    include: { dependents: { where: { archivedAt: null } }, timeLogs: { where: { archivedAt: null }, orderBy: { date: "desc" } } },
  });
  const refs = await getRefOptions();
  const back = `/tasks/${id}`;
  const log = (Array.isArray(full.postponeLog) ? full.postponeLog : []) as { from: string; to: string; reason: string; at: string }[];

  return (
    <div>
      <PageHeader
        title={t.code ? `${t.code}. Задача` : "Задача"}
        sub={t.initiative ? <Link href={`/roadmap#ini-${t.initiative.code}`} className="link">{t.initiative.code}. {t.initiative.title}</Link> : t.project?.title}
      />
      <div className="card mb-6 px-4">
        <TaskRow t={t} back={back} today={s.today} week={s.week} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <Section title="Редактировать">
          <div className="card p-4">
            <EntityForm entity="task" record={{ ...full, dependsOn: t.dependsOn }} refs={refs} back={back} />
          </div>
        </Section>
        <div>
          <Section title="Зависимости">
            <div className="text-sm">
              <div className="text-xs text-fg-muted">Зависит от:</div>
              {t.dependsOn.length === 0 ? <div>—</div> : t.dependsOn.map((d) => <div key={d.id}><Link className="link" href={`/tasks/${d.id}`}>{d.code ?? "задача"}</Link> · {d.status}</div>)}
              <div className="mt-2 text-xs text-fg-muted">Открывает:</div>
              {full.dependents.length === 0 ? <div>—</div> : full.dependents.map((d) => <div key={d.id}><Link className="link" href={`/tasks/${d.id}`}>{d.code ?? d.title.slice(0, 40)}</Link> · {d.status}</div>)}
            </div>
          </Section>
          <Section title={`Время: ${hours(full.actualMinutes)} из ${hours(full.estimateMinutes)}`}>
            <form action={logTime} className="mb-3 grid grid-cols-2 gap-2">
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="_back" value={back} />
              <input name="minutes" inputMode="numeric" required placeholder="Минуты *" className="field" />
              <input type="date" name="date" className="field" defaultValue={s.today} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="billable" /> оплачиваемое</label>
              <button className="btn btn-sm justify-center">Записать</button>
            </form>
            {full.timeLogs.map((l) => (
              <div key={l.id} className="flex items-center justify-between border-b border-line py-1 text-sm">
                <span>{dateShort(toISO(l.date))} · {l.minutes} мин{l.billable ? " · billable" : ""}</span>
                <form action={archiveEntity}>
                  <input type="hidden" name="_entity" value="timeLog" />
                  <input type="hidden" name="_id" value={l.id} />
                  <input type="hidden" name="_back" value={back} />
                  <button className="text-xs text-fg-muted hover:text-risk">×</button>
                </form>
              </div>
            ))}
          </Section>
          <Section title="Журнал переносов">
            {log.length === 0 ? <div className="text-sm text-fg-muted">Переносов не было.</div> : log.map((l, i) => (
              <div key={i} className="border-b border-line py-1 text-sm">{dateShort(l.from)} → {dateShort(l.to)}: {l.reason} <span className="text-xs text-fg-muted">({dateShort(l.at)})</span></div>
            ))}
          </Section>
          <Editor label="Архивировать задачу">
            <form action={archiveEntity}>
              <input type="hidden" name="_entity" value="task" />
              <input type="hidden" name="_id" value={id} />
              <input type="hidden" name="_back" value="/roadmap" />
              <button className="btn btn-ghost btn-sm">В архив</button>
            </form>
          </Editor>
        </div>
      </div>
    </div>
  );
}
