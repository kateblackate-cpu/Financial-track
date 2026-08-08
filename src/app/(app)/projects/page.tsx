import { getAllData } from "@/lib/data";
import { monthKey, revenueForMonth, expectedRevenueForMonth, averageInvoiceAmount, isOverdue } from "@/lib/calculations";
import { formatMoney, formatDate } from "@/lib/format";
import { Card, SectionTitle, StatRow, EmptyState, WarningBanner } from "@/components/ui";
import { DemoBanner } from "@/components/DemoBanner";
import { StatusSelect } from "@/components/StatusSelect";
import { createProject, deleteProject } from "@/app/actions/projects";
import { createClient } from "@/app/actions/clients";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ import?: string }>;
}) {
  const { settings, isDemo, clients, projects } = await getAllData();
  const { import: importResult } = await searchParams;
  const now = new Date();
  const currentMonth = monthKey(now);
  const currencies = Array.from(new Set([settings.baseCurrency, ...Object.keys(settings.exchangeRates)]));

  const receivedThisMonth = revenueForMonth(projects, settings, currentMonth);
  const expected = expectedRevenueForMonth(projects, settings, currentMonth);
  const avgInvoice = averageInvoiceAmount(projects, settings);
  const overdueProjects = projects.filter((p) => isOverdue(p, now));

  return (
    <div>
      <SectionTitle>Проекты и доход</SectionTitle>
      {isDemo && <DemoBanner />}

      {importResult !== undefined && (
        <div className="mb-6 text-sm text-fg-muted">
          {importResult === "error" || importResult === "empty"
            ? "Не удалось импортировать файл. Проверьте формат CSV."
            : `Импортировано проектов: ${importResult}.`}
        </div>
      )}

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <StatRow label="Получено в этом месяце" value={formatMoney(receivedThisMonth, settings.baseCurrency)} />
        </Card>
        <Card>
          <StatRow label="Ожидается" value={formatMoney(expected, settings.baseCurrency)} />
        </Card>
        <Card>
          <StatRow label="Средний чек" value={formatMoney(avgInvoice, settings.baseCurrency)} />
        </Card>
      </div>

      {overdueProjects.length > 0 && (
        <div className="mb-8">
          <WarningBanner>
            Просрочено больше чем на 14 дней: {overdueProjects.map((p) => p.name).join(", ")}
          </WarningBanner>
        </div>
      )}

      {clients.length === 0 ? (
        <Card className="mb-8">
          <p className="mb-4 text-sm text-fg-muted">
            Сначала добавьте клиента — проекты привязаны к клиентам.
          </p>
          <form action={createClient} className="flex gap-2">
            <input
              name="name"
              required
              placeholder="Название клиента"
              className="flex-1 rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button type="submit" className="rounded bg-accent px-4 py-2 text-sm font-medium text-white">
              Добавить
            </button>
          </form>
        </Card>
      ) : (
        <Card className="mb-8">
          <h2 className="mb-4 text-sm font-medium text-fg-muted">Новый проект</h2>
          <form action={createProject} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              name="name"
              required
              placeholder="Название проекта"
              className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent sm:col-span-2"
            />
            <select
              name="clientId"
              required
              className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              name="status"
              defaultValue="PENDING"
              className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            >
              <option value="PENDING">Ожидается</option>
              <option value="PAID">Оплачен</option>
              <option value="OVERDUE">Просрочен</option>
            </select>
            <input
              name="amount"
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="Сумма"
              className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <select
              name="currency"
              defaultValue={settings.baseCurrency}
              className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            >
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              name="paymentDate"
              type="date"
              className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <input
              name="hoursSpent"
              type="number"
              min="0"
              step="0.5"
              placeholder="Потраченные часы"
              className="rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="rounded bg-accent px-4 py-2 text-sm font-medium text-white sm:col-span-2"
            >
              Добавить проект
            </button>
          </form>

          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-fg-muted">Добавить нового клиента</summary>
            <form action={createClient} className="mt-3 flex gap-2">
              <input
                name="name"
                required
                placeholder="Название клиента"
                className="flex-1 rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
              />
              <button type="submit" className="rounded border border-border px-4 py-2 text-sm">
                Добавить
              </button>
            </form>
          </details>
        </Card>
      )}

      <Card>
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Все проекты</h2>
        {projects.length === 0 ? (
          <EmptyState>Проектов пока нет.</EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {projects.map((p) => {
              const overdue = isOverdue(p, now);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-[180px] flex-1">
                    <div className="text-sm font-medium text-fg">{p.name}</div>
                    <div className="text-xs text-fg-muted">
                      {p.clientName}
                      {p.paymentDate ? ` · ${formatDate(p.paymentDate)}` : ""}
                      {p.hoursSpent > 0 ? ` · ${p.hoursSpent} ч` : ""}
                    </div>
                    {overdue && <div className="mt-1 text-xs text-warning">Просрочено больше 14 дней</div>}
                  </div>
                  <div className="figure text-sm font-medium text-fg">
                    {formatMoney(p.amount, p.currency)}
                  </div>
                  <StatusSelect projectId={p.id} status={p.status} />
                  <form action={deleteProject}>
                    <input type="hidden" name="id" value={p.id} />
                    <button type="submit" className="text-xs text-fg-muted hover:text-warning">
                      Удалить
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="mt-8">
        <h2 className="mb-4 text-sm font-medium text-fg-muted">Экспорт и импорт</h2>
        <div className="flex flex-wrap items-center gap-6">
          <a href="/api/export" className="text-sm font-medium text-fg underline underline-offset-4">
            Скачать все данные в CSV
          </a>
          <form action="/api/import" method="post" encType="multipart/form-data" className="flex items-center gap-2">
            <input
              type="file"
              name="file"
              accept=".csv,text/csv"
              required
              className="text-sm text-fg-muted"
            />
            <button type="submit" className="rounded border border-border px-3 py-2 text-sm">
              Импортировать проекты
            </button>
          </form>
        </div>
      </Card>
    </div>
  );
}
