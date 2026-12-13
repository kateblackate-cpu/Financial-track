import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getRefOptions } from "@/lib/data";
import { eurRange } from "@/lib/format";
import { PageHeader, Section, Tag } from "@/components/ui";
import { EntityForm, Editor } from "@/components/EntityForm";

const READY: Record<string, string> = { IDEA: "Идея", DRAFT: "Черновик", READY: "Готово", LIVE: "Продаётся", BACKLOG: "Backlog" };

export default async function ServicesPage() {
  const services = await prisma.service.findMany({ where: { archivedAt: null }, orderBy: { sortOrder: "asc" }, include: { deals: { where: { archivedAt: null } } } });
  const refs = await getRefOptions();
  const back = "/services";
  const cats = [...new Set(services.map((s) => s.category))];
  return (
    <div>
      <PageHeader title="Services" sub="Путь клиента: контент → workbook/consultation → diagnostic → audit/sprint → studio/advisory (переходы необязательны). Цены — гипотезы." />
      {cats.map((cat) => (
        <Section key={cat} title={cat}>
          <div className="card divide-y divide-line">
            {services.filter((s) => s.category === cat).map((s) => (
              <div key={s.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{s.name}</div>
                    <div className="text-sm text-fg-muted">{s.scope}</div>
                    {s.exclusions && <div className="text-xs text-fg-muted">Не входит: {s.exclusions}</div>}
                    <div className="mt-1 text-xs">→ {s.nextStep ?? "—"}</div>
                  </div>
                  <div className="text-right">
                    <div className="num">{s.priceNote ?? eurRange(s.priceMinCents, s.priceMaxCents)}</div>
                    <div className="mt-1 flex justify-end gap-1"><Tag kind="assume">цена — гипотеза</Tag><Tag kind={s.readiness === "LIVE" ? "success" : "unknown"}>{READY[s.readiness]}</Tag></div>
                    <div className="mt-1 text-xs text-fg-muted">сделок: {s.deals.length}{s.hours != null && ` · ~${s.hours} ч`}</div>
                  </div>
                </div>
                <div className="mt-2 flex gap-4">
                  <Link className="text-xs underline underline-offset-2" href={`/new?entity=deal&serviceId=${s.id}`}>Создать сделку</Link>
                  <Editor label="Редактировать оффер"><EntityForm entity="service" record={s} back={back} refs={refs} allowArchive /></Editor>
                </div>
              </div>
            ))}
          </div>
        </Section>
      ))}
      <p className="mb-6 text-xs text-fg-muted">AI продаётся самостоятельно, как дополнение к брендингу и как сезонный повторный продакшен. Согласовывать точность продукта, права, маркировку AI, число итераций и каналы использования.</p>
      <Section title="Новая услуга"><div className="card p-4"><EntityForm entity="service" back={back} refs={refs} defaults={{ readiness: "IDEA" }} /></div></Section>
    </div>
  );
}
