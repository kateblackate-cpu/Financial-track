import type { ForecastRow } from "@/lib/calc";
import { eur, monthShort } from "@/lib/format";

// Помесячные поступления: факт (сплошной), подписано (контур), взвешенный прогноз (штриховка),
// цель — горизонтальная риска. Одна ось. Тултип на каждый месяц (title), таблица — в Finance.
export function ForecastChart({ rows }: { rows: ForecastRow[] }) {
  const W = 720;
  const H = 220;
  const pad = { l: 44, r: 8, t: 12, b: 24 };
  const max = Math.max(1, ...rows.map((r) => Math.max(r.conditionalCents, r.targetCents ?? 0))) * 1.08;
  const step = (W - pad.l - pad.r) / rows.length;
  const bw = Math.min(28, step * 0.55);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round((max * f) / 100000) * 100000);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Поступления по месяцам: факт, подписано, прогноз и цель">
        <defs>
          <pattern id="hatch" width="5" height="5" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="5" stroke="#9a968f" strokeWidth="1.5" />
          </pattern>
        </defs>
        {[...new Set(ticks)].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#ece9e3" />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="#74716b" className="num">
              {t === 0 ? "0" : `${t / 100000}k`}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const x = pad.l + step * i + (step - bw) / 2;
          const fact = r.factCents ?? 0;
          const segs = [
            { v: fact, kind: "fact" },
            { v: r.signedCents, kind: "signed" },
            { v: r.pipelineWeightedCents, kind: "forecast" },
          ];
          let acc = 0;
          return (
            <g key={r.month}>
              <title>
                {`${r.month}\nЦель: ${eur(r.targetCents)}\nФакт: ${r.factCents == null ? "нет данных" : eur(r.factCents)}\nПодписано: ${eur(r.signedCents)}\nВзвешенный прогноз: ${eur(r.pipelineWeightedCents)}${r.unestimatedCount ? `\nНе оценено: ${r.unestimatedCount}` : ""}\nРазрыв к цели: ${eur(r.gapCents)}`}
              </title>
              <rect x={pad.l + step * i} y={pad.t} width={step} height={H - pad.t - pad.b} fill="transparent" />
              {segs.map((s) => {
                if (s.v <= 0) return null;
                const y0 = y(acc);
                acc += s.v;
                const y1 = y(acc);
                const h = Math.max(0, y0 - y1 - 2);
                return s.kind === "fact" ? (
                  <rect key={s.kind} x={x} y={y1} width={bw} height={h} fill="#1c1c1a" />
                ) : s.kind === "signed" ? (
                  <rect key={s.kind} x={x + 0.75} y={y1} width={bw - 1.5} height={h} fill="#fff" stroke="#1c1c1a" strokeWidth="1.5" />
                ) : (
                  <rect key={s.kind} x={x} y={y1} width={bw} height={h} fill="url(#hatch)" stroke="#9a968f" strokeDasharray="3 2" />
                );
              })}
              {r.targetCents != null && <line x1={x - 5} x2={x + bw + 5} y1={y(r.targetCents)} y2={y(r.targetCents)} stroke="#74716b" strokeWidth="2" strokeDasharray="2 2" />}
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#74716b">
                {monthShort(r.month)}
              </text>
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#c4bfb5" />
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-fg-muted">
        <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 bg-ink" />Факт</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 border-[1.5px] border-ink bg-white" />Подписано</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 border border-dashed border-fg-muted" style={{ background: "repeating-linear-gradient(45deg,#9a968f 0 1.5px,transparent 1.5px 4px)" }} />Взвешенный прогноз (не подтверждено)</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-4 border-t-2 border-dashed border-fg-muted" />Цель</span>
      </div>
    </div>
  );
}
