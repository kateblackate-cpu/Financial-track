import { formatMoney } from "@/lib/format";

interface FlowRow {
  label: string;
  amount: number;
  tone: "base" | "deduction" | "result" | "salary" | "reserve" | "dividend";
}

function toneClasses(tone: FlowRow["tone"], negative: boolean): string {
  if (negative) return "bg-warning";
  switch (tone) {
    case "deduction":
      return "bg-border";
    case "result":
      return "bg-accent";
    case "salary":
      return "bg-accent";
    case "reserve":
      return "bg-accent-soft border border-accent/40";
    case "dividend":
      return "bg-fg-muted/30 border border-fg-muted";
    default:
      return "bg-fg";
  }
}

function FlowBar({ row, max, currency }: { row: FlowRow; max: number; currency: string }) {
  const width = max > 0 ? Math.min(100, (Math.abs(row.amount) / max) * 100) : 0;
  const negative = row.amount < 0;
  return (
    <div className="mb-3">
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="text-fg-muted">{row.label}</span>
        <span className={`figure font-medium ${negative ? "text-warning" : "text-fg"}`}>
          {formatMoney(row.amount, currency)}
        </span>
      </div>
      <div className="h-3 w-full rounded-sm bg-accent-soft/40 overflow-hidden">
        <div
          className={`h-full rounded-sm ${toneClasses(row.tone, negative)}`}
          style={{ width: `${Math.max(width, row.amount !== 0 ? 1.5 : 0)}%` }}
        />
      </div>
    </div>
  );
}

export function MoneyFlow({
  revenue,
  taxReserve,
  businessExpenses,
  companyProfit,
  salary,
  companyReserve,
  dividendsPaid,
  currency,
}: {
  revenue: number;
  taxReserve: number;
  businessExpenses: number;
  companyProfit: number;
  salary: number;
  companyReserve: number;
  dividendsPaid: number;
  currency: string;
}) {
  const max = Math.max(revenue, 1);

  return (
    <div>
      <FlowBar row={{ label: "Выручка", amount: revenue, tone: "base" }} max={max} currency={currency} />
      <FlowBar
        row={{ label: "− Налоговый резерв", amount: taxReserve, tone: "deduction" }}
        max={max}
        currency={currency}
      />
      <FlowBar
        row={{ label: "− Расходы бизнеса", amount: businessExpenses, tone: "deduction" }}
        max={max}
        currency={currency}
      />
      <div className="my-4 border-t border-border" />
      <FlowBar
        row={{ label: "= Прибыль компании", amount: companyProfit, tone: "result" }}
        max={max}
        currency={currency}
      />
      <div className="my-4 border-t border-border" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <div className="text-xs text-fg-muted mb-1">Зарплата</div>
          <div className="figure text-lg font-medium text-fg">{formatMoney(salary, currency)}</div>
        </div>
        <div>
          <div className="text-xs text-fg-muted mb-1">Резерв компании</div>
          <div className="figure text-lg font-medium text-fg">{formatMoney(companyReserve, currency)}</div>
        </div>
        <div>
          <div className="text-xs text-fg-muted mb-1">Дивиденды</div>
          <div className="figure text-lg font-medium text-fg">{formatMoney(dividendsPaid, currency)}</div>
        </div>
      </div>
    </div>
  );
}
