import Link from "next/link";
import { getRefOptions, loadFinance } from "@/lib/data";
import { toISO, todayParis } from "@/lib/calc";
import { dateShort, eur } from "@/lib/format";
import { Empty, PageHeader, Section, Tag } from "@/components/ui";
import { FinanceTabs } from "@/components/FinanceTabs";
import { EntityForm, Editor } from "@/components/EntityForm";

const TYPES: Record<string, string> = { INCOME: "Поступление", EXPENSE: "Расход", TAX: "Налог", TRANSFER: "Перевод" };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ type?: string; month?: string }> }) {
  const { type, month } = await searchParams;
  const fin = await loadFinance();
  const refs = await getRefOptions();
  const qs = new URLSearchParams({ ...(type ? { type } : {}), ...(month ? { month } : {}) }).toString();
  const back = `/finance/transactions${qs ? `?${qs}` : ""}`;
  const rows = fin.txRows.filter((t) => (!type || t.type === type) && (!month || toISO(t.date)!.startsWith(month)));
  const months = [...new Set(fin.txRows.map((t) => toISO(t.date)!.slice(0, 7)))].sort().reverse();
  const sum = (k: string) => rows.filter((t) => t.type === k).reduce((a, t) => a + t.amountCents, 0);

  return (
    <div>
      <PageHeader title="Finance" sub="Каждое поступление вводится один раз — все экраны используют его через связи." />
      <FinanceTabs active="transactions" />

      <Section title="Новая операция">
        <div className="card p-4">
          <EntityForm entity="transaction" back={back} refs={refs} defaults={{ date: new Date(`${todayParis()}T00:00:00Z`), type: "INCOME" }} compact />
        </div>
      </Section>

      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <Link href="/finance/transactions" className={`btn btn-sm ${!type ? "" : "btn-ghost"}`}>Все</Link>
        {Object.entries(TYPES).map(([k, l]) => (
          <Link key={k} href={`/finance/transactions?type=${k}${month ? `&month=${month}` : ""}`} className={`btn btn-sm ${type === k ? "" : "btn-ghost"}`}>{l}</Link>
        ))}
        {months.length > 0 && (
          <form className="ml-auto flex gap-2">
            {type && <input type="hidden" name="type" value={type} />}
            <select name="month" defaultValue={month ?? ""} className="field w-auto">
              <option value="">Все месяцы</option>
              {months.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <button className="btn btn-ghost btn-sm">Фильтр</button>
          </form>
        )}
      </div>

      <Section title={`Операции (${rows.length}) · поступления ${eur(sum("INCOME"))} · расходы ${eur(sum("EXPENSE"))} · налоги ${eur(sum("TAX"))}`}>
        {rows.length === 0 ? (
          <Empty>Операций пока нет. Внесите первое поступление или импортируйте CSV-выписку (задача A9).</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="data">
              <thead>
                <tr><th>Дата</th><th>Тип</th><th>Описание</th><th>Связи</th><th className="r">Сумма</th><th>Сверено</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id}>
                    <td className="num whitespace-nowrap">{dateShort(toISO(t.date))}</td>
                    <td>{TYPES[t.type]}{t.direction && ` · ${t.direction === "to_reserve" ? "в резерв" : t.direction === "from_reserve" ? "из резерва" : "другое"}`}</td>
                    <td>{t.description ?? "—"}{t.category && <div className="text-xs text-fg-muted">{t.category}</div>}</td>
                    <td className="text-xs text-fg-muted">
                      {t.contact?.name}
                      {t.invoice && <div>счёт № {t.invoice.number}</div>}
                      {t.payment && <div>{t.payment.label}</div>}
                    </td>
                    <td className={`r num ${t.type === "INCOME" ? "font-medium" : ""}`}>{t.type === "INCOME" ? "+" : t.type === "TRANSFER" ? "" : "−"}{eur(t.amountCents)}{t.vatCents != null && <div className="text-[11px] text-fg-muted">VAT {eur(t.vatCents)}</div>}</td>
                    <td>{t.reconciled ? <Tag kind="success">да</Tag> : <span className="text-xs text-fg-muted">нет</span>}{t.source === "csv" && <div className="text-[11px] text-fg-muted">CSV</div>}</td>
                    <td>
                      <Editor label="Изменить">
                        <div className="w-[min(80vw,560px)]"><EntityForm entity="transaction" record={t} back={back} refs={refs} allowArchive /></div>
                      </Editor>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
