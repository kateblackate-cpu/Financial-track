import { clearDemoData } from "@/app/actions/data";

export function DemoBanner() {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-surface px-4 py-3">
      <p className="text-sm text-fg-muted">
        Сейчас вы видите демо-данные, чтобы посмотреть, как работает приложение.
      </p>
      <form action={clearDemoData}>
        <button
          type="submit"
          className="text-sm font-medium text-fg underline decoration-border underline-offset-4 hover:decoration-fg"
        >
          Очистить демо и начать со своих данных
        </button>
      </form>
    </div>
  );
}
