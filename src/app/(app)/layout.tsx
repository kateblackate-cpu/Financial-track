import { Nav } from "@/components/Nav";
import { logout } from "@/app/actions/auth";

// Все экраны здесь читают живые данные из базы (и меняются CRUD-действиями
// на других экранах), поэтому их нельзя кэшировать как статические страницы.
export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <span className="text-sm font-medium text-fg-muted">Freelance Money Calculator</span>
          <form action={logout}>
            <button type="submit" className="text-sm text-fg-muted hover:text-fg">
              Выйти
            </button>
          </form>
        </div>
      </header>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
