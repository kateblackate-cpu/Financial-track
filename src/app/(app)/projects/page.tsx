import { prisma } from "@/lib/prisma";
import { getRefOptions, getSummary } from "@/lib/data";
import { effectiveRate, toISO } from "@/lib/calc";
import { dateShort, eur, hours } from "@/lib/format";
import { Empty, PageHeader, Progress, Section, Tag } from "@/components/ui";
import { EntityForm, Editor } from "@/components/EntityForm";
import { TaskRow } from "@/components/TaskRow";

export default async function ProjectsPage() {
  const s = await getSummary();
  const refs = await getRefOptions();
  const back = "/projects";
  const projects = await prisma.project.findMany({ where: { archivedAt: null }, orderBy: { createdAt: "asc" }, include: { contact: true, contract: true } });
  return (
    <div>
      <PageHeader title="Client Projects" sub="Этапы, deliverables, часы и деньги по проекту. Клиентские задачи учитываются отдельно от тройки недели." />
      {projects.length === 0 && <Empty>Нет проектов.</Empty>}
      {projects.map((pr) => {
        const tasks = s.tasks.filter((t) => t.projectId === pr.id);
        const minutes = tasks.reduce((a, t) => a + t.actualMinutes, 0);
        // поступления по договору проекта: через счета или строки графика договора
        const invIds = new Set(s.fin.invRows.filter((i) => i.contractId && i.contractId === pr.contractId).map((i) => i.id));
        const payIds = new Set(s.fin.payRows.filter((p) => p.contractId && p.contractId === pr.contractId).map((p) => p.id));
        const received = s.fin.txs.filter((t) => t.type === "INCOME" && ((t.invoiceId && invIds.has(t.invoiceId)) || (t.paymentId && payIds.has(t.paymentId)))).reduce((a, t) => a + t.amountCents, 0);
        const rate = effectiveRate(received, minutes);
        return (
          <section key={pr.id} className="mb-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink pb-2">
              <h2 className="serif text-xl">{pr.title}</h2>
              <span className="text-xs text-fg-muted">{pr.contact?.name} · дедлайн {dateShort(toISO(pr.deadline))} · {pr.status}</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="card p-3">
                <div className="eyebrow">Часы</div>
                <div className="num serif mt-1 text-xl">{hours(minutes)}{pr.budgetHours != null && ` / ${pr.budgetHours} ч`}</div>
                {pr.budgetHours != null && <div className="mt-2"><Progress ratio={minutes / 60 / pr.budgetHours} tone={minutes / 60 > pr.budgetHours ? "risk" : undefined} /></div>}
              </div>
              <div className="card p-3">
                <div className="eyebrow flex justify-between">Получено по договору <Tag kind="fact" /></div>
                <div className="num serif mt-1 text-xl">{eur(received)}</div>
                <div className="text-xs text-fg-muted">{pr.contract ? pr.contract.title : "договор не привязан"}</div>
              </div>
              <div className="card p-3">
                <div className="eyebrow">Эффективная ставка</div>
                <div className="num serif mt-1 text-xl">{rate == null ? "N/A" : `${eur(rate)}/ч`}</div>
                <div className="text-xs text-fg-muted">поступления / все часы задач проекта (вкл. переговоры)</div>
              </div>
            </div>
            {pr.stages && <div className="mt-3 whitespace-pre-line text-sm">{pr.stages}</div>}
            {pr.notes && <div className="mt-1 text-xs text-fg-muted">{pr.notes}</div>}
            <div className="card mt-3 px-4">
              {tasks.length === 0 ? <div className="py-3 text-sm text-fg-muted">Нет задач. Добавьте deliverable — время фиксируйте в карточке задачи.</div> : tasks.map((t) => <TaskRow key={t.id} t={t} back={back} today={s.today} week={s.week} showFocus={false} />)}
            </div>
            <div className="mt-2 flex gap-4">
              <Editor label="+ Задача / deliverable"><EntityForm entity="task" back={back} refs={refs} defaults={{ projectId: pr.id, kind: "CLIENT", status: "READY" }} /></Editor>
              <Editor label="Изменить проект"><EntityForm entity="project" record={pr} back={back} refs={refs} allowArchive /></Editor>
            </div>
          </section>
        );
      })}
      <Section title="Новый проект"><div className="card p-4"><EntityForm entity="project" back={back} refs={refs} defaults={{ status: "ACTIVE" }} /></div></Section>
    </div>
  );
}
