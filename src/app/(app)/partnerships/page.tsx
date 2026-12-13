import { prisma } from "@/lib/prisma";
import { getRefOptions } from "@/lib/data";
import { toISO } from "@/lib/calc";
import { dateShort, eur } from "@/lib/format";
import { PageHeader, Section, Stat, Tag } from "@/components/ui";
import { EntityForm, Editor } from "@/components/EntityForm";

const RATE_CARD = [
  ["Stories", "€100–150"],
  ["Post", "€200–350"],
  ["Reel", "€300–500"],
  ["Reel + Stories", "€400–600"],
  ["UGC", "€250–450"],
  ["Concept + production", "от €750"],
];

export default async function PartnershipsPage() {
  const items = await prisma.partnership.findMany({ where: { archivedAt: null }, orderBy: { createdAt: "asc" }, include: { contact: true, deal: true } });
  const refs = await getRefOptions();
  const back = "/partnerships";
  const paid = items.filter((i) => (i.cashFeeCents ?? 0) > 0);
  const cashPaid = items.filter((i) => i.status === "paid").reduce((a, i) => a + (i.cashFeeCents ?? 0), 0);
  const barter = items.reduce((a, i) => a + (i.giftedValueCents ?? 0), 0);
  return (
    <div>
      <PageHeader title="Brand Partnerships" sub="Цель Q1 — первая оплаченная коллаборация. Бартер хранится отдельно и не считается деньгами; налоговый учёт бартера уточнить с бухгалтером." />
      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <Stat label="Оплачено брендами" nature="fact" value={eur(cashPaid)} sub="только статус «Оплачено»; в выручку — через Finance" href="/finance/transactions" />
        <Stat label="С денежным гонораром" value={String(paid.length)} sub={`из ${items.length} запросов`} />
        <Stat label="Стоимость бартера" nature="unknown" value={eur(barter)} sub="не выручка" />
      </div>
      <Section title="Запросы и сделки">
        <div className="card divide-y divide-line">
          {items.map((i) => (
            <div key={i.id} className="p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <div className="font-medium">{i.brand}</div>
                  <div className="text-xs text-fg-muted">{[i.format, i.usageRights && `права: ${i.usageRights}`, i.exclusivity && `эксклюзив: ${i.exclusivity}`, i.disclosure && `маркировка: ${i.disclosure}`].filter(Boolean).join(" · ") || "deliverables, бюджет, usage, exclusivity, сроки — уточнить (G7)"}</div>
                  {i.notes && <div className="mt-1 text-xs text-fg-muted">{i.notes}</div>}
                </div>
                <div className="text-right text-sm">
                  <div className="num">{i.cashFeeCents == null ? <Tag kind="unknown">гонорар неизвестен</Tag> : eur(i.cashFeeCents)}</div>
                  {i.giftedValueCents != null && <div className="text-xs text-fg-muted">бартер {eur(i.giftedValueCents)}</div>}
                  <div className="text-xs text-fg-muted">{i.status} · {dateShort(toISO(i.deadline))}</div>
                </div>
              </div>
              <div className="mt-2"><Editor label="Изменить / подготовить ответ"><EntityForm entity="partnership" record={i} back={back} refs={refs} allowArchive /></Editor></div>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Rate card (тестовые цены, права отдельно)">
        <div className="card grid grid-cols-2 gap-x-8 p-4 sm:grid-cols-3">
          {RATE_CARD.map(([k, v]) => <div key={k} className="flex justify-between border-b border-line py-1.5 text-sm"><span>{k}</span><span className="num">{v}</span></div>)}
        </div>
      </Section>
      <Section title="Новый запрос бренда"><div className="card p-4"><EntityForm entity="partnership" back={back} refs={refs} defaults={{ status: "inbound" }} /></div></Section>
    </div>
  );
}
