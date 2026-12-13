import { prisma } from "@/lib/prisma";
import { getRefOptions } from "@/lib/data";
import { digitalConversion, digitalSales, experimentVerdict, toISO } from "@/lib/calc";
import { dateShort, eur, pct } from "@/lib/format";
import { PageHeader, Section, Stat, Tag } from "@/components/ui";
import { EntityForm, Editor } from "@/components/EntityForm";

const VERDICT: Record<string, string> = {
  "no-data": "Нет данных — тест не запущен",
  insufficient: "Меньше 100 визитов — тест недостаточен",
  revise: "0–2 покупки — пересмотреть предложение",
  extend: "3–9 покупок — дополнительный тест",
  go: "≥10 покупок — предварительный go (при приемлемой экономике)",
};

export default async function LabPage() {
  const exps = await prisma.experiment.findMany({ where: { archivedAt: null }, orderBy: { createdAt: "asc" } });
  const refs = await getRefOptions();
  const back = "/lab";
  return (
    <div>
      <PageHeader title="Product Lab" sub="Гипотеза → MVP → тест → go/no-go. Не начинать второй продукт до решения по первому." />
      {exps.map((e) => {
        const v = experimentVerdict(e.visitors, e.purchases);
        const net = e.purchases == null ? null : digitalSales(e.purchases, e.refunds ?? 0);
        return (
          <section key={e.id} className="mb-8">
            <h2 className="serif mb-1 text-xl">{e.title}</h2>
            <p className="text-sm">{e.hypothesis}</p>
            <p className="mt-1 text-xs text-fg-muted">Метрика: {e.metric} · выборка: {e.sample ?? "—"} · дедлайн {dateShort(toISO(e.deadline))} · бюджет до {eur(e.budgetCents)}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-4">
              <Stat label="Посетители" nature={e.visitors == null ? "unknown" : "fact"} value={e.visitors == null ? "—" : String(e.visitors)} />
              <Stat label="Покупки − возвраты" nature={net == null ? "unknown" : "fact"} value={net == null ? "—" : String(net)} sub={e.refunds ? `возвратов: ${e.refunds}` : undefined} />
              <Stat label="Конверсия" value={pct(digitalConversion(e.purchases, e.visitors), 1)} sub="покупки / уникальные посетители" />
              <Stat label="Валовые продажи" nature={net == null ? "unknown" : "fact"} value={net == null || e.priceCents == null ? "—" : eur((e.purchases ?? 0) * e.priceCents)} sub="до комиссий и возвратов" />
            </div>
            <div className="mt-3 border-l-2 border-ink pl-3 text-sm">
              Правило: {VERDICT[v]} <Tag kind="assume">пороги гипотетические</Tag>
              {e.decision && <div className="mt-1">Решение: <b>{e.decision}</b>{e.evidence && ` — ${e.evidence}`}</div>}
            </div>
            {e.threshold && <p className="mt-2 text-xs text-fg-muted">{e.threshold}</p>}
            <div className="mt-2"><Editor label="Внести данные / решение"><EntityForm entity="experiment" record={e} back={back} refs={refs} allowArchive /></Editor></div>
          </section>
        );
      })}
      <Section title="Новый эксперимент"><div className="card p-4"><EntityForm entity="experiment" back={back} refs={refs} /></div></Section>
    </div>
  );
}
