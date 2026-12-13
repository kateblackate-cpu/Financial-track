import { prisma } from "@/lib/prisma";
import { getRefOptions } from "@/lib/data";
import { recurringMonthly, toISO } from "@/lib/calc";
import { dateShort, eur } from "@/lib/format";
import { Empty, PageHeader, Section, Tag } from "@/components/ui";
import { CrmTabs } from "@/components/CrmTabs";
import { EntityForm, Editor } from "@/components/EntityForm";

export default async function ContractsPage() {
  const contracts = await prisma.contract.findMany({ where: { archivedAt: null }, orderBy: { createdAt: "asc" }, include: { contact: true } });
  const refs = await getRefOptions();
  const back = "/crm/contracts";
  const rec = recurringMonthly(contracts);
  return (
    <div>
      <PageHeader title="CRM & Sales" sub={`Регулярная выручка (активные повторяющиеся договоры): ${eur(rec.cents)} / мес.`} />
      <CrmTabs active="contracts" />
      <Section title="Договоры">
        {contracts.length === 0 ? <Empty>Нет договоров.</Empty> : (
          <div className="card divide-y divide-line">
            {contracts.map((c) => (
              <div key={c.id} className="p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <div className="font-medium">{c.title}</div>
                    <div className="text-xs text-fg-muted">{c.contact?.name} · {dateShort(toISO(c.startDate))} – {dateShort(toISO(c.endDate))} · {c.paymentTerms ?? "условия оплаты не указаны"}</div>
                    {c.notes && <div className="mt-1 text-xs text-fg-muted">{c.notes}</div>}
                  </div>
                  <div className="text-right">
                    <div className="num">{eur(c.amountCents)}{c.recurring && ` / ${c.periodMonths ?? 1} мес.`}</div>
                    <Tag kind={c.status === "ACTIVE" ? "signed" : "unknown"}>{c.status === "ACTIVE" ? "Действует" : c.status === "COMPLETED" ? "Завершён" : c.status === "DRAFT" ? "Черновик" : "Отменён"}</Tag>
                  </div>
                </div>
                <div className="mt-2"><Editor label="Изменить"><EntityForm entity="contract" record={c} back={back} refs={refs} allowArchive /></Editor></div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-fg-muted">Договор сам не создаёт платежей: будущие поступления добавляйте в график (Finance → Pipeline) — так Atlas Art не превращается в гарантированные деньги без подтверждения.</p>
      </Section>
      <Section title="Новый договор"><div className="card p-4"><EntityForm entity="contract" back={back} refs={refs} defaults={{ status: "DRAFT" }} /></div></Section>
    </div>
  );
}
