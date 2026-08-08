import { getAllData } from "@/lib/data";
import { computePersonalAllocation } from "@/lib/calculations";
import { formatMoney } from "@/lib/format";
import { Card, SectionTitle, HeroNumber, WarningBanner } from "@/components/ui";
import { updateSettings } from "@/app/actions/settings";

const BASKET_LABELS: { key: "life" | "cushion" | "invest" | "development" | "free"; label: string; field: string }[] = [
  { key: "life", label: "Жизнь (обязательные траты)", field: "basketLife" },
  { key: "cushion", label: "Подушка безопасности", field: "basketCushion" },
  { key: "invest", label: "Инвестиции", field: "basketInvest" },
  { key: "development", label: "Развитие", field: "basketDevelopment" },
  { key: "free", label: "Свободные деньги", field: "basketFree" },
];

export default async function PersonalPage() {
  const { settings } = await getAllData();
  const allocation = computePersonalAllocation(settings.salaryAmount, settings.baskets);

  return (
    <div>
      <SectionTitle>Личные деньги</SectionTitle>

      <div className="mb-8">
        <HeroNumber
          value={formatMoney(allocation.freeMoney, settings.baseCurrency)}
          label="Свободных денег в месяц"
        />
      </div>

      {!allocation.basketWarning.isValid && (
        <div className="mb-6">
          <WarningBanner>
            Сумма процентов корзин — {allocation.basketWarning.sum}%, а не 100%.{" "}
            {allocation.basketWarning.diff > 0
              ? `Добавьте ещё ${allocation.basketWarning.diff}%.`
              : `Уберите лишние ${Math.abs(allocation.basketWarning.diff)}%.`}
          </WarningBanner>
        </div>
      )}

      <Card className="mb-8">
        <h2 className="mb-4 text-sm font-medium text-fg-muted">
          Зарплата {formatMoney(settings.salaryAmount, settings.baseCurrency)} раскладывается по корзинам
        </h2>
        <form action={updateSettings} className="space-y-4">
          {BASKET_LABELS.map((b) => (
            <div key={b.key} className="flex items-center gap-4">
              <label className="w-56 shrink-0 text-sm text-fg-muted" htmlFor={b.field}>
                {b.label}
              </label>
              <input
                id={b.field}
                name={b.field}
                type="number"
                min="0"
                max="100"
                step="1"
                defaultValue={settings.baskets[b.key]}
                className="w-20 rounded border border-border bg-surface px-2 py-1 text-sm outline-none focus:border-accent"
              />
              <span className="text-sm text-fg-muted">%</span>
              <span className="figure ml-auto text-sm text-fg">
                {formatMoney(allocation.baskets[b.key], settings.baseCurrency)}
              </span>
            </div>
          ))}
          <button type="submit" className="rounded bg-accent px-4 py-2 text-sm font-medium text-white">
            Сохранить проценты
          </button>
        </form>
      </Card>
    </div>
  );
}
