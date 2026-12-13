import { prisma } from "@/lib/prisma";
import { getRefOptions } from "@/lib/data";
import { toISO } from "@/lib/calc";
import { dateShort } from "@/lib/format";
import { Empty, PageHeader, Section } from "@/components/ui";
import { CrmTabs } from "@/components/CrmTabs";
import { EntityForm, Editor } from "@/components/EntityForm";

export default async function ContactsPage() {
  const contacts = await prisma.contact.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" }, include: { deals: { where: { archivedAt: null } } } });
  const refs = await getRefOptions();
  const back = "/crm/contacts";
  return (
    <div>
      <PageHeader title="CRM & Sales" sub="Контакты, рекомендации и источники запросов." />
      <CrmTabs active="contacts" />
      <Section title={`Контакты (${contacts.length})`}>
        {contacts.length === 0 ? <Empty>Нет контактов.</Empty> : (
          <div className="card divide-y divide-line">
            {contacts.map((c) => (
              <div key={c.id} id={c.id} className="p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-fg-muted">{[c.company !== c.name ? c.company : null, c.role, c.country, c.channel, c.source && `источник: ${c.source}`].filter(Boolean).join(" · ")}</div>
                    {c.notes && <div className="mt-1 text-xs text-fg-muted">{c.notes}</div>}
                  </div>
                  <div className="text-right text-xs text-fg-muted">
                    последний контакт: {dateShort(toISO(c.lastContactAt))}
                    <div>сделок: {c.deals.length} · рассылка: {c.marketingConsent ? "да" : "нет согласия"}</div>
                  </div>
                </div>
                <div className="mt-2"><Editor label="Изменить"><EntityForm entity="contact" record={c} back={back} refs={refs} allowArchive /></Editor></div>
              </div>
            ))}
          </div>
        )}
      </Section>
      <Section title="Новый контакт"><div className="card p-4"><EntityForm entity="contact" back={back} refs={refs} /></div></Section>
    </div>
  );
}
