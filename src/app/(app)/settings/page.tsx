import { getAllData } from "@/lib/data";
import { Card, SectionTitle } from "@/components/ui";
import { updateSettings, addCurrency, removeCurrency } from "@/app/actions/settings";
import { clearDemoData } from "@/app/actions/data";

export default async function SettingsPage() {
  const { settings, isDemo } = await getAllData();
  const currencies = Object.keys(settings.exchangeRates).sort();

  return (
    <div>
      <SectionTitle>Настройки</SectionTitle>

      <Card className="mb-8">
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Валюта и курсы обмена</h2>
        <p className="mb-4 text-xs text-fg-muted">
          Курс — это сколько единиц базовой валюты стоит 1 единица другой валюты. Курсы вводятся
          вручную, без внешних сервисов.
        </p>
        <form action={updateSettings} className="mb-6 space-y-3">
          <div className="flex items-center gap-3">
            <label className="w-40 shrink-0 text-sm text-fg-muted" htmlFor="baseCurrency">
              Базовая валюта
            </label>
            <select
              id="baseCurrency"
              name="baseCurrency"
              defaultValue={settings.baseCurrency}
              className="rounded border border-border bg-surface px-2 py-1 text-sm outline-none focus:border-accent"
            >
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {currencies
            .filter((c) => c !== settings.baseCurrency)
            .map((c) => (
              <div key={c} className="flex items-center gap-3">
                <label className="w-40 shrink-0 text-sm text-fg-muted" htmlFor={`rate_${c}`}>
                  1 {c} =
                </label>
                <input
                  id={`rate_${c}`}
                  name={`rate_${c}`}
                  type="number"
                  min="0"
                  step="0.0001"
                  defaultValue={settings.exchangeRates[c]}
                  className="w-28 rounded border border-border bg-surface px-2 py-1 text-sm outline-none focus:border-accent"
                />
                <span className="text-sm text-fg-muted">{settings.baseCurrency}</span>
              </div>
            ))}

          <button type="submit" className="rounded bg-accent px-4 py-2 text-sm font-medium text-white">
            Сохранить валюты
          </button>
        </form>

        <div className="mb-4 space-y-2">
          {currencies
            .filter((c) => c !== settings.baseCurrency)
            .map((c) => (
              <form key={c} action={removeCurrency} className="flex items-center gap-3">
                <input type="hidden" name="code" value={c} />
                <span className="text-sm text-fg-muted">{c}</span>
                <button type="submit" className="text-xs text-fg-muted hover:text-warning">
                  Удалить валюту
                </button>
              </form>
            ))}
        </div>

        <details>
          <summary className="cursor-pointer text-sm text-fg-muted">Добавить валюту</summary>
          <form action={addCurrency} className="mt-3 flex flex-wrap items-center gap-2">
            <input
              name="code"
              required
              placeholder="Код, напр. GBP"
              maxLength={6}
              className="w-32 rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <input
              name="rate"
              type="number"
              min="0"
              step="0.0001"
              required
              placeholder={`Курс к ${settings.baseCurrency}`}
              className="w-40 rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button type="submit" className="rounded border border-border px-4 py-2 text-sm">
              Добавить
            </button>
          </form>
        </details>
      </Card>

      <Card className="mb-8">
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Налог, зарплата, подушка</h2>
        <form action={updateSettings} className="space-y-4">
          <div className="flex items-center gap-3">
            <label className="w-56 shrink-0 text-sm text-fg-muted" htmlFor="taxRatePercent">
              Налоговая ставка
            </label>
            <input
              id="taxRatePercent"
              name="taxRatePercent"
              type="number"
              min="0"
              max="100"
              step="0.1"
              defaultValue={settings.taxRatePercent}
              className="w-28 rounded border border-border bg-surface px-2 py-1 text-sm outline-none focus:border-accent"
            />
            <span className="text-sm text-fg-muted">%</span>
          </div>
          <div className="flex items-center gap-3">
            <label className="w-56 shrink-0 text-sm text-fg-muted" htmlFor="salaryAmount">
              Моя зарплата
            </label>
            <input
              id="salaryAmount"
              name="salaryAmount"
              type="number"
              min="0"
              step="10"
              defaultValue={settings.salaryAmount}
              className="w-28 rounded border border-border bg-surface px-2 py-1 text-sm outline-none focus:border-accent"
            />
            <span className="text-sm text-fg-muted">{settings.baseCurrency} / мес.</span>
          </div>
          <div className="flex items-center gap-3">
            <label className="w-56 shrink-0 text-sm text-fg-muted" htmlFor="cushionGoalMonths">
              Цель подушки
            </label>
            <input
              id="cushionGoalMonths"
              name="cushionGoalMonths"
              type="number"
              min="1"
              step="1"
              defaultValue={settings.cushionGoalMonths}
              className="w-28 rounded border border-border bg-surface px-2 py-1 text-sm outline-none focus:border-accent"
            />
            <span className="text-sm text-fg-muted">мес. обязательных трат</span>
          </div>
          <button type="submit" className="rounded bg-accent px-4 py-2 text-sm font-medium text-white">
            Сохранить
          </button>
        </form>
      </Card>

      <Card>
        <h2 className="mb-2 text-sm font-medium text-fg-muted">Данные</h2>
        {isDemo ? (
          <>
            <p className="mb-4 text-sm text-fg-muted">
              Сейчас в приложении демо-данные. Очистите их, когда будете готовы вносить свои цифры.
            </p>
            <form action={clearDemoData}>
              <button type="submit" className="rounded border border-border px-4 py-2 text-sm">
                Очистить демо и начать со своих данных
              </button>
            </form>
          </>
        ) : (
          <p className="text-sm text-fg-muted">Демо-данные уже очищены — это ваши собственные данные.</p>
        )}
      </Card>
    </div>
  );
}
