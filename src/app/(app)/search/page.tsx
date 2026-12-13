import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader, Section, Empty } from "@/components/ui";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const term = q.trim();
  const where = { contains: term, mode: "insensitive" as const };
  const [contacts, deals, tasks] = term
    ? await Promise.all([
        prisma.contact.findMany({ where: { archivedAt: null, OR: [{ name: where }, { company: where }, { notes: where }] }, take: 20 }),
        prisma.deal.findMany({ where: { archivedAt: null, OR: [{ title: where }, { nextAction: where }, { notes: where }] }, take: 20 }),
        prisma.task.findMany({ where: { archivedAt: null, OR: [{ title: where }, { code: where }, { result: where }, { evidence: where }] }, take: 30 }),
      ])
    : [[], [], []];
  return (
    <div>
      <PageHeader title="Поиск" />
      <form className="mb-6 flex gap-2">
        <input name="q" defaultValue={term} className="field max-w-md" placeholder="Контакт, сделка, задача или код (A1)" autoFocus />
        <button className="btn">Найти</button>
      </form>
      {term && contacts.length + deals.length + tasks.length === 0 && <Empty>Ничего не найдено по «{term}».</Empty>}
      {contacts.length > 0 && <Section title="Контакты">{contacts.map((c) => <div key={c.id} className="py-1"><Link className="link" href={`/crm/contacts#${c.id}`}>{c.name}</Link></div>)}</Section>}
      {deals.length > 0 && <Section title="Сделки">{deals.map((d) => <div key={d.id} className="py-1"><Link className="link" href={`/crm/deals/${d.id}`}>{d.title}</Link></div>)}</Section>}
      {tasks.length > 0 && <Section title="Задачи">{tasks.map((t) => <div key={t.id} className="py-1"><Link className="link" href={`/tasks/${t.id}`}>{t.code && `${t.code} · `}{t.title}</Link> <span className="text-xs text-fg-muted">{t.status}</span></div>)}</Section>}
    </div>
  );
}
