import { login } from "@/app/actions/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const hasError = params.error === "1";
  const next = params.next ?? "/dashboard";

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <form action={login} className="w-full max-w-sm card p-8">
        <h1 className="text-lg font-medium mb-1">Freelance Money Calculator</h1>
        <p className="text-sm text-fg-muted mb-6">Введите пароль, чтобы продолжить.</p>

        <input type="hidden" name="next" value={next} />

        <label className="block text-sm text-fg-muted mb-1" htmlFor="password">
          Пароль
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoFocus
          className="w-full rounded border border-border bg-surface px-3 py-2 mb-3 outline-none focus:border-accent"
        />

        {hasError && (
          <p className="text-sm mb-3 text-warning">Неверный пароль. Попробуйте ещё раз.</p>
        )}

        <button type="submit" className="w-full rounded bg-accent text-white py-2 text-sm font-medium">
          Войти
        </button>
      </form>
    </main>
  );
}
