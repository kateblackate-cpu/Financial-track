import Link from "next/link";
import { getRefOptions, getSummary } from "@/lib/data";
import { paymentClass, paymentRemaining, toISO, weighted } from "@/lib/calc";
import { dateShort, eur, pct } from "@/lib/format";
import { Empty, PageHeader, Section, Tag } from "@/components/ui";
import { FinanceTabs } from "@/components/FinanceTabs";
import { EntityForm, Editor } from "@/components/EntityForm";

export default async function PipelinePage() {
  const s = await getSummary();
  const refs = await getRefOptions();
  const back = "/finance/pipeline";
  const rows = s.fin.payRows.map((p, i) => {
    const lite = s.fin.payments[i];
    const cls = paymentClass(lite, s.fin.txs);
    const remaining = paymentRemaining(lite, s.fin.txs);
    return { p, cls, remaining, w: cls === "unsigned" ? weighted(remaining, p.probability) : null };
  });
  const open = rows.filter((r) => r.cls === "signed" || r.cls === "unsigned");
  const closed = rows.filter((r) => r.cls === "paid" || r.cls === "cancelled");

  return (
    <div>
      <PageHeader title="Finance" sub="Каждая строка — отдельный ожидаемый платёж с датой оплаты (лист Pipeline). Это возможности, не поступления." />
      <FinanceTabs active="pipeline" />
      <Section title="Ожидаемые платежи">
        {open.length === 0 ? (
          <Empty>Нет ожидаемых платежей. Добавьте строку графика к сделке или договору.</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="data">
              <thead><tr><th>Дата оплаты</th><th>Платёж</th><th>Источник</th><th className="r">Сумма</th><th className="r">Вероятность</th><th className="r">Взвешено</th><th>Статус</th><th>Следующее действие</th><th /></tr></thead>
              <tbody>
                {open.map(({ p, cls, remaining, w }) => (
                  <tr key={p.id}>
                    <td className="num whitespace-nowrap">{dateShort(toISO(p.date))}</td>
                    <td>{p.label}{p.notes && <div className="text-xs text-fg-muted">{p.notes}</div>}</td>
                    <td className="text-xs">
                      {p.deal && <Link className="link" href={`/crm/deals/${p.deal.id}`}>{p.deal.title}</Link>}
                      {p.contract && <div>договор: {p.contract.title} ({p.contract.status === "ACTIVE" ? "действует" : p.contract.status})</div>}
                    </td>
                    <td className="r num">{eur(remaining)}{remaining !== p.amountCents && <div className="text-[11px] text-fg-muted">из {eur(p.amountCents)}</div>}</td>
                    <td className="r num">{cls === "signed" ? "—" : p.probability == null ? <Tag kind="unknown">не оценена</Tag> : pct(p.probability)}</td>
                    <td className="r num v-forecast">{cls === "signed" ? "" : eur(w)}</td>
                    <td>{cls === "signed" ? <Tag kind="signed" /> : <Tag kind="forecast">Не подтверждено</Tag>}</td>
                    <td className="text-xs">{p.nextAction ?? "—"}</td>
                    <td><Editor label="Изменить"><div className="w-[min(80vw,560px)]"><EntityForm entity="payment" record={p} back={back} refs={refs} allowArchive /></div></Editor></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-fg-muted">
          «Подписано» = статус «Подписано» или связь с действующим договором. Вероятности и месяцы из Excel — условные допущения. Когда деньги пришли, внесите операцию в
          «Операции» со ссылкой на строку графика — она закроется сама (без двойного учёта).
        </p>
      </Section>
      <Section title="Новая строка графика">
        <div className="card p-4"><EntityForm entity="payment" back={back} refs={refs} defaults={{ status: "EXPECTED" }} /></div>
      </Section>
      {closed.length > 0 && (
        <Section title="Оплаченные и отменённые">
          <div className="card px-4">
            {closed.map(({ p, cls }) => (
              <div key={p.id} className="flex justify-between border-b border-line py-2 text-sm">
                <span>{dateShort(toISO(p.date))} · {p.label}</span>
                <span className="num">{eur(p.amountCents)} <Tag kind={cls === "paid" ? "success" : "unknown"}>{cls === "paid" ? "Оплачено" : "Отказ"}</Tag></span>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
