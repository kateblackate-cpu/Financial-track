import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getRefOptions } from "@/lib/data";
import { toISO } from "@/lib/calc";
import { dateShort, eur, pct } from "@/lib/format";
import { PageHeader, Section, Tag } from "@/components/ui";
import { EntityForm, Editor } from "@/components/EntityForm";

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await prisma.deal.findUnique({
    where: { id },
    include: {
      contact: true,
      contracts: { where: { archivedAt: null } },
      payments: { where: { archivedAt: null }, orderBy: { date: "asc" } },
      partnerships: { where: { archivedAt: null } },
    },
  });
  if (!d || d.archivedAt) notFound();
  const refs = await getRefOptions();
  const back = `/crm/deals/${id}`;
  return (
    <div>
      <PageHeader title={d.title} sub={<Link href="/crm" className="link">← CRM</Link>} />
      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <Section title="Сделка">
          <div className="card p-4">
            <EntityForm entity="deal" record={d} refs={refs} back={back} allowArchive />
          </div>
        </Section>
        <div>
          <Section title="Договоры">
            {d.contracts.map((c) => (
              <div key={c.id} className="border-b border-line py-2 text-sm">
                {c.title} · {eur(c.amountCents)} · <Tag kind={c.status === "ACTIVE" ? "signed" : "unknown"}>{c.status}</Tag>
              </div>
            ))}
            <Editor label="+ Договор">
              <EntityForm entity="contract" back={back} refs={refs} defaults={{ dealId: d.id, contactId: d.contactId, title: d.title, status: "DRAFT" }} />
            </Editor>
          </Section>
          <Section title="График платежей">
            {d.payments.length === 0 && <p className="text-sm text-fg-muted">Нет строк. Для Won нужен хотя бы один платёж с датой.</p>}
            {d.payments.map((p) => (
              <div key={p.id} className="border-b border-line py-2 text-sm">
                <div className="flex justify-between">
                  <span>{dateShort(toISO(p.date))} · {p.label}</span>
                  <span className="num">{eur(p.amountCents)} · {p.probability == null ? "не оценена" : pct(p.probability)}</span>
                </div>
                <Editor label="Изменить"><EntityForm entity="payment" record={p} back={back} refs={refs} allowArchive /></Editor>
              </div>
            ))}
            <Editor label="+ Платёж">
              <EntityForm entity="payment" back={back} refs={refs} defaults={{ dealId: d.id, label: d.title, status: "EXPECTED", probability: d.probability }} />
            </Editor>
          </Section>
          {d.contact && (
            <Section title="Контакт">
              <div className="text-sm">
                {d.contact.name}{d.contact.company && d.contact.company !== d.contact.name && ` · ${d.contact.company}`}
                <div className="text-xs text-fg-muted">{d.contact.notes}</div>
              </div>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
