import { getRefOptions, getSummary } from "@/lib/data";
import { toISO } from "@/lib/calc";
import { dateShort, eur } from "@/lib/format";
import { Empty, PageHeader, Section, Tag } from "@/components/ui";
import { FinanceTabs } from "@/components/FinanceTabs";
import { EntityForm, Editor } from "@/components/EntityForm";

const STATE: Record<string, { label: string; kind: "fact" | "risk" | "unknown" | "signed" | "success" }> = {
  DRAFT: { label: "Черновик", kind: "unknown" },
  OPEN: { label: "Ожидает оплаты", kind: "signed" },
  PARTIAL: { label: "Частично оплачен", kind: "signed" },
  PAID: { label: "Оплачен", kind: "success" },
  OVERDUE: { label: "Просрочен", kind: "risk" },
  CANCELLED: { label: "Отменён", kind: "unknown" },
};

export default async function InvoicesPage() {
  const s = await getSummary();
  const refs = await getRefOptions();
  const back = "/finance/invoices";
  return (
    <div>
      <PageHeader title="Finance" sub="Оплачено / остаток считаются по связанным поступлениям: оплату вносите в «Операции» со ссылкой на счёт." />
      <FinanceTabs active="invoices" />
      <Section title="Счета">
        {s.invoices.length === 0 ? (
          <Empty>Счетов пока нет. Внесите реальные выставленные счета (задача A9) — просрочки появятся в Today.</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="data">
              <thead><tr><th>№</th><th>Клиент / договор</th><th>Срок</th><th className="r">Сумма без VAT</th><th className="r">Оплачено</th><th className="r">Остаток</th><th>Статус</th><th /></tr></thead>
              <tbody>
                {s.invoices.map((i) => (
                  <tr key={i.row.id}>
                    <td className="num">{i.row.number}</td>
                    <td>{i.row.contact?.name ?? "—"}<div className="text-xs text-fg-muted">{i.row.contract?.title}</div></td>
                    <td className="num">{dateShort(toISO(i.row.dueDate))}</td>
                    <td className="r num">{eur(i.row.amountCents)}{i.row.vatCents == null ? <div className="text-[11px] text-fg-muted">VAT не уточнён</div> : <div className="text-[11px] text-fg-muted">VAT {eur(i.row.vatCents)}</div>}</td>
                    <td className="r num">{eur(i.paid)}</td>
                    <td className="r num font-medium">{eur(i.remaining)}</td>
                    <td><Tag kind={STATE[i.state].kind}>{STATE[i.state].label}</Tag></td>
                    <td><Editor label="Изменить"><div className="w-[min(80vw,560px)]"><EntityForm entity="invoice" record={i.row} back={back} refs={refs} allowArchive /></div></Editor></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <Section title="Новый счёт">
        <div className="card p-4"><EntityForm entity="invoice" back={back} refs={refs} defaults={{ status: "SENT" }} /></div>
      </Section>
    </div>
  );
}
