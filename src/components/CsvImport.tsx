"use client";

import { useActionState } from "react";
import Link from "next/link";
import { previewCsv, confirmCsv, type ImportState } from "@/app/actions/importCsv";

const eur = (c: number | null) => (c == null ? "—" : `${c < 0 ? "−" : ""}€${(Math.abs(c) / 100).toLocaleString("ru-RU", { minimumFractionDigits: 2 })}`);

export function CsvImport() {
  const [pState, preview, previewing] = useActionState<ImportState, FormData>(previewCsv, { step: "idle" });
  const [cState, confirm, confirming] = useActionState<ImportState, FormData>(confirmCsv, { step: "idle" });

  if (cState.step === "done") {
    return (
      <div className="card p-4">
        Импортировано: {cState.created}. Пропущено: {cState.skipped}.{" "}
        <Link href="/finance/transactions" className="link">Открыть операции</Link> — проверьте типы и свяжите поступления со счетами.
      </div>
    );
  }

  return (
    <div>
      <form action={preview} className="card grid gap-3 p-4">
        <label className="text-sm">
          CSV-файл выписки (Qonto или другой банк)
          <input type="file" name="file" accept=".csv,text/csv" className="field mt-1" />
        </label>
        <label className="text-sm">
          …или вставьте текст CSV
          <textarea name="text" className="field mt-1 font-mono text-xs" rows={5} placeholder={"date;amount;description\n2026-12-10;800,00;Atlas Art"} />
        </label>
        <div>
          <button className="btn" disabled={previewing}>{previewing ? "Читаю…" : "Показать предпросмотр"}</button>
        </div>
      </form>

      {pState.step === "error" && <div className="mt-3 border border-risk/30 bg-risk-soft px-4 py-3 text-sm text-risk">{pState.error}</div>}

      {pState.step === "preview" && (
        <form action={confirm} className="mt-4">
          <input type="hidden" name="rows" value={JSON.stringify(pState.rows)} />
          <div className="mb-2 text-sm">
            Строк: {pState.rows.length}. Дубликаты: {pState.rows.filter((r) => r.duplicate).length} (сняты по умолчанию). Положительные суммы → поступление, отрицательные → расход;
            проверьте тип перед импортом.
          </div>
          <div className="card overflow-x-auto">
            <table className="data">
              <thead><tr><th>Импорт</th><th>Стр.</th><th>Дата</th><th className="r">Сумма</th><th>Описание</th><th>Тип</th><th>Проверка</th></tr></thead>
              <tbody>
                {pState.rows.map((r) => (
                  <tr key={r.line} className={r.duplicate || r.error ? "opacity-60" : ""}>
                    <td><input type="checkbox" name={`use_${r.line}`} defaultChecked={!r.duplicate && !r.error} disabled={!!r.error} /></td>
                    <td className="num">{r.line}</td>
                    <td className="num">{r.date ?? "—"}</td>
                    <td className="r num">{eur(r.amountCents)}</td>
                    <td>{r.description}</td>
                    <td>
                      <select name={`type_${r.line}`} defaultValue={r.type} className="field w-auto text-xs">
                        <option value="INCOME">Поступление</option>
                        <option value="EXPENSE">Расход</option>
                        <option value="TAX">Налог</option>
                        <option value="TRANSFER">Перевод</option>
                      </select>
                    </td>
                    <td className="text-xs">{r.error ? <span className="text-risk">{r.error}</span> : r.duplicate ? <span className="text-risk">дубликат</span> : "ок"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn mt-3" disabled={confirming}>{confirming ? "Импорт…" : "Подтвердить импорт выбранных строк"}</button>
        </form>
      )}
    </div>
  );
}
