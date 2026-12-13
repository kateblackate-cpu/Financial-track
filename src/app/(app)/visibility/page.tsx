import { prisma } from "@/lib/prisma";
import { getParams, getRefOptions } from "@/lib/data";
import { toISO } from "@/lib/calc";
import { dateShort, pct } from "@/lib/format";
import { Empty, PageHeader, Section, Stat } from "@/components/ui";
import { EntityForm, Editor } from "@/components/EntityForm";

const TARGET = { lifestyle: 0.45, expertise: 0.35, commercial: 0.2 };

export default async function VisibilityPage() {
  const items = await prisma.content.findMany({ where: { archivedAt: null }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] });
  const p = await getParams();
  const refs = await getRefOptions();
  const back = "/visibility";
  const published = items.filter((i) => i.status === "published");
  const mix = (k: string) => (published.length ? published.filter((i) => i.pillar === k).length / published.length : null);
  const inquiries = published.reduce((a, i) => a + (i.inquiries ?? 0), 0);
  return (
    <div>
      <PageHeader title="Visibility" sub="Единый контент-план Stories / Reels / posts. Метрики — через 7 дней после публикации; не дублировать существующий Instagram-план." />
      <div className="mb-8 grid gap-3 sm:grid-cols-4">
        <Stat label="Подписчики" nature="fact" value={String(p.ig_followers ?? "—")} href="/settings#audience" />
        <Stat label="Общий охват" nature="assume" value={String(p.ig_reach_total ?? "—")} sub="период неизвестен" href="/settings#audience" />
        <Stat label="Запросы из контента" nature="fact" value={String(inquiries)} sub={`по ${published.length} публикациям`} />
        <Stat label="Микс (факт / ориентир)" value={`${pct(mix("lifestyle"))} · ${pct(mix("expertise"))} · ${pct(mix("commercial"))}`} sub={`lifestyle ${pct(TARGET.lifestyle)} · expertise ${pct(TARGET.expertise)} · commercial ${pct(TARGET.commercial)} — не квота`} />
      </div>
      <Section title="Контент-план">
        {items.length === 0 ? <Empty>Публикаций пока нет. Добавьте первую тему (задача F1).</Empty> : (
          <div className="card overflow-x-auto">
            <table className="data">
              <thead><tr><th>Дата</th><th>Тема</th><th>Формат</th><th>Статус</th><th className="r">Охват</th><th className="r">Сохр.</th><th className="r">Репосты</th><th className="r">Переходы</th><th className="r">Запросы</th><th /></tr></thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.id}>
                    <td className="num whitespace-nowrap">{dateShort(toISO(c.date))}</td>
                    <td>{c.link ? <a href={c.link} className="link" target="_blank" rel="noreferrer">{c.topic}</a> : c.topic}<div className="text-xs text-fg-muted">{[c.pillar, c.audience, c.cta && `CTA: ${c.cta}`].filter(Boolean).join(" · ")}</div></td>
                    <td>{c.format}</td>
                    <td>{c.status}</td>
                    {[c.reach, c.saves, c.shares, c.clicks, c.inquiries].map((v, i) => <td key={i} className="r num">{v ?? "—"}</td>)}
                    <td><Editor label="Изменить"><div className="w-[min(80vw,520px)]"><EntityForm entity="content" record={c} back={back} refs={refs} allowArchive /></div></Editor></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <Section title="Новая публикация"><div className="card p-4"><EntityForm entity="content" back={back} refs={refs} defaults={{ status: "idea", format: "reel" }} /></div></Section>
    </div>
  );
}
