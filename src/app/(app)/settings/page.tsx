import { prisma } from "@/lib/prisma";
import { getRefOptions } from "@/lib/data";
import { eur, monthLabel } from "@/lib/format";
import { PageHeader, Section, Tag, type Nature } from "@/components/ui";
import { EntityForm, Editor } from "@/components/EntityForm";
import { restoreBackup, resetToSeed } from "@/app/actions/data";

const GROUPS: [string, string][] = [
  ["finance", "Финансы и налоги"],
  ["targets", "Цели"],
  ["probability", "Стартовые вероятности сделок"],
  ["capacity", "Capacity"],
  ["audience", "Аудитория и репутация"],
];

const STATUS: Record<string, { kind: Nature; label: string }> = {
  CONFIRMED: { kind: "fact", label: "Подтверждено" },
  ASSUMPTION: { kind: "assume", label: "Допущение" },
  ESTIMATE: { kind: "assume", label: "Оценка" },
  TARGET: { kind: "target", label: "Цель" },
};

function fmt(value: number | null, unit: string) {
  if (value == null) return <Tag kind="unknown">неизвестно</Tag>;
  if (unit === "eur") return eur(Math.round(value * 100));
  if (unit === "ratio") return `${(value * 100).toLocaleString("ru-RU", { maximumFractionDigits: 1 })}%`;
  if (unit === "hours") return `${value} ч`;
  if (unit === "weeks") return `${value} нед.`;
  return value.toLocaleString("ru-RU");
}

export default async function SettingsPage() {
  const [params, targets, kpis] = await Promise.all([
    prisma.parameter.findMany({ where: { archivedAt: null }, orderBy: { sortOrder: "asc" } }),
    prisma.monthlyTarget.findMany({ where: { archivedAt: null }, orderBy: { month: "asc" } }),
    prisma.kpiTarget.findMany({ where: { archivedAt: null }, orderBy: [{ sortOrder: "asc" }, { month: "asc" }] }),
  ]);
  const refs = await getRefOptions();
  const back = "/settings";
  return (
    <div>
      <PageHeader title="Settings" sub="Все допущения редактируемы; показатели пересчитываются сразу. Ставки вводятся долей: 0.26 = 26%. Пустое значение = неизвестно." />

      {GROUPS.map(([g, title]) => (
        <Section key={g} title={title} id={g}>
          <div className="card divide-y divide-line">
            {params.filter((p) => p.group === g).map((p) => (
              <div key={p.id} className="px-4 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm">{p.label}</span> <Tag kind={STATUS[p.status].kind}>{STATUS[p.status].label}</Tag>
                    {p.note && <div className="text-xs text-fg-muted">{p.note}</div>}
                  </div>
                  <div className="num serif text-lg">{fmt(p.value, p.unit)}</div>
                </div>
                <Editor label="Изменить">
                  <EntityForm entity="parameter" record={p} back={`${back}#${g}`} refs={refs} compact />
                </Editor>
              </div>
            ))}
          </div>
        </Section>
      ))}

      <Section title="Цели выручки по месяцам (лист Forecast · не прогноз)" id="targets-monthly">
        <div className="card divide-y divide-line">
          {targets.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
              <span className="text-sm">{monthLabel(t.month)}</span>
              <span className="num v-target">{eur(t.targetCents)}</span>
              <div className="w-full"><Editor label="Изменить"><EntityForm entity="monthlyTarget" record={t} back={back} refs={refs} compact allowArchive /></Editor></div>
            </div>
          ))}
        </div>
        <div className="mt-2"><Editor label="+ Месяц"><EntityForm entity="monthlyTarget" back={back} refs={refs} compact /></Editor></div>
      </Section>

      <Section title="KPI по месяцам (цель, не прогноз)">
        <div className="card divide-y divide-line">
          {kpis.map((k) => (
            <div key={k.id} className="px-4 py-1.5 text-sm">
              <div className="flex justify-between gap-2"><span>{k.metric} · {k.month}</span><span className="v-target">{k.target}</span></div>
              <Editor label="Изменить"><EntityForm entity="kpiTarget" record={k} back={back} refs={refs} compact allowArchive /></Editor>
            </div>
          ))}
        </div>
        <div className="mt-2"><Editor label="+ KPI"><EntityForm entity="kpiTarget" back={back} refs={refs} compact /></Editor></div>
      </Section>

      <Section title="Данные: экспорт, резервная копия, восстановление" id="data">
        <div className="card grid gap-6 p-4 lg:grid-cols-3">
          <div>
            <div className="mb-2 font-medium">Экспорт</div>
            <ul className="space-y-1 text-sm">
              <li><a className="link" href="/api/export?format=json">Полная резервная копия (JSON)</a></li>
              <li><a className="link" href="/api/export?format=csv&what=transactions">Операции (CSV)</a></li>
              <li><a className="link" href="/api/export?format=csv&what=pipeline">Pipeline (CSV)</a></li>
              <li><a className="link" href="/api/export?format=csv&what=deals">Сделки (CSV)</a></li>
              <li><a className="link" href="/api/export?format=csv&what=tasks">Задачи (CSV)</a></li>
            </ul>
          </div>
          <form action={restoreBackup} className="text-sm">
            <div className="mb-2 font-medium">Восстановить из JSON</div>
            <input type="file" name="file" accept="application/json,.json" className="field mb-2" />
            <label className="mb-2 flex items-center gap-2"><input type="checkbox" name="confirm" /> Заменить все текущие данные</label>
            <button className="btn btn-ghost btn-sm">Восстановить</button>
          </form>
          <form action={resetToSeed} className="text-sm">
            <div className="mb-2 font-medium">Вернуть начальные данные</div>
            <p className="mb-2 text-xs text-fg-muted">Удалит всё введённое и заново загрузит данные из ТЗ и Excel. Сначала сделайте экспорт.</p>
            <input name="confirm" placeholder="Введите СБРОС" className="field mb-2" />
            <button className="btn btn-ghost btn-sm">Сбросить</button>
          </form>
        </div>
      </Section>
    </div>
  );
}
