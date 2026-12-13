import Link from "next/link";
import { getRefOptions, getSummary } from "@/lib/data";
import { dealMidCents, dealNeedsFollowUp, defaultProbability, toISO, weighted } from "@/lib/calc";
import { DEAL_STAGES } from "@/lib/entities";
import { dateShort, eur, eurRange, pct } from "@/lib/format";
import { Empty, PageHeader, Section, Tag } from "@/components/ui";
import { CrmTabs } from "@/components/CrmTabs";
import { EntityForm, Editor } from "@/components/EntityForm";

export default async function CrmPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { stage } = await searchParams;
  const s = await getSummary();
  const refs = await getRefOptions();
  const back = `/crm${stage ? `?stage=${stage}` : ""}`;
  const probs = { early: s.p.prob_early ?? 0.15, proposal: s.p.prob_proposal ?? 0.4, final: s.p.prob_final ?? 0.75 };
  const stages = stage ? DEAL_STAGES.filter((x) => x.value === stage) : DEAL_STAGES;

  return (
    <div>
      <PageHeader
        title="CRM & Sales"
        sub="Смена этапа не создаёт выручку. У каждой открытой сделки — следующий шаг и дата."
        actions={stage ? <Link href="/crm" className="btn btn-ghost btn-sm">Все этапы</Link> : undefined}
      />
      <CrmTabs active="deals" />
      <div className="mb-6 text-xs text-fg-muted">
        Конверсия {pct(s.conversion.rate)} (выборка: {s.conversion.sample} закрытых) · взвешенный pipeline <span className="v-forecast">{eur(s.dealPipeline.weightedCents)}</span> · стартовые вероятности {pct(probs.early)}/
        {pct(probs.proposal)}/{pct(probs.final)} — гипотезы (Settings)
      </div>

      {stages.map((st) => {
        const deals = s.deals.filter((d) => d.stage === st.value);
        if (deals.length === 0 && (st.value === "WON" || st.value === "LOST" || !stage)) return stage ? <Empty key={st.value}>Нет сделок на этапе {st.label}.</Empty> : null;
        return (
          <Section key={st.value} title={`${st.label} · ${deals.length}`}>
            <div className="card divide-y divide-line">
              {deals.map((d) => {
                const issue = dealNeedsFollowUp({ ...d, nextDate: toISO(d.nextDate) }, s.today);
                const mid = dealMidCents(d);
                const w = weighted(mid, d.probability);
                const suggested = defaultProbability(d.stage, probs);
                return (
                  <div key={d.id} className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link href={`/crm/deals/${d.id}`} className="font-medium hover:underline">{d.title}</Link>
                        <div className="text-xs text-fg-muted">
                          {d.contact?.name ?? "контакт не указан"}
                          {d.service && ` · ${d.service.name}`}
                          {d.kind !== "CLIENT" && ` · ${d.kind === "PARTNERSHIP" ? "partnership" : "digital"}`}
                        </div>
                      </div>
                      <div className="text-right text-sm">
                        <div className="num">{eurRange(d.amountMinCents, d.amountMaxCents)}</div>
                        <div className="text-xs">
                          {d.stage === "WON" ? <Tag kind="signed">Won</Tag> : d.stage === "LOST" ? <Tag kind="unknown">Lost</Tag> : d.probability == null ? <Tag kind="unknown">вероятность не оценена</Tag> : <span className="v-forecast">{pct(d.probability)} → {eur(w)}</span>}
                        </div>
                        {d.probability == null && d.stage !== "WON" && d.stage !== "LOST" && suggested != null && <div className="text-[11px] text-fg-muted">по этапу: {pct(suggested)} (гипотеза)</div>}
                      </div>
                    </div>
                    {d.stage !== "WON" && d.stage !== "LOST" && (
                      <div className={`mt-2 text-sm ${issue ? "text-risk" : ""}`}>
                        → {d.nextAction ?? "нет следующего шага"} · {d.nextDate ? dateShort(toISO(d.nextDate)) : "без даты"}
                        {issue === "overdue" && " · просрочено"}
                      </div>
                    )}
                    {d.stage === "LOST" && d.lostReason && <div className="mt-1 text-xs text-fg-muted">Причина: {d.lostReason}</div>}
                    <div className="mt-2">
                      <Editor label="Сменить этап / следующий шаг">
                        <EntityForm entity="deal" record={d} refs={refs} back={back} only={["stage", "probability", "nextAction", "nextDate", "lostReason", "wonConfirmation"]} compact />
                      </Editor>
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>
        );
      })}

      <Section title="Новая сделка / лид">
        <div className="card p-4">
          <EntityForm entity="deal" back={back} refs={refs} defaults={{ stage: "NEW", kind: "CLIENT", nextDate: new Date(`${s.today}T00:00:00Z`) }} />
        </div>
      </Section>
    </div>
  );
}
