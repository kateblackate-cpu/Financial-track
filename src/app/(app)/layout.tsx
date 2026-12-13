import { Suspense } from "react";
import Link from "next/link";
import { Sidebar, MobileNav } from "@/components/Nav";
import { Flash } from "@/components/Flash";
import { logout } from "@/app/actions/auth";
import { ensureSeeded } from "@/lib/data";

// Экраны читают живые данные из базы — не кэшируем.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await ensureSeeded();
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2 md:px-8">
          <Link href="/today" className="serif text-lg md:hidden">
            K+
          </Link>
          <span className="hidden text-xs text-fg-muted md:block">K+ Bureau · EUR · Europe/Paris</span>
          <div className="flex items-center gap-3">
            <details className="relative">
              <summary className="btn btn-sm" aria-label="Быстрый ввод">
                + Добавить
              </summary>
              <div className="absolute right-0 z-30 mt-1 w-56 border border-border bg-surface py-1 shadow-sm">
                {[
                  ["transaction", "Поступление / расход"],
                  ["deal", "Сделка / лид"],
                  ["task", "Задача"],
                  ["contact", "Контакт"],
                  ["invoice", "Счёт"],
                  ["payment", "Ожидаемый платёж"],
                  ["content", "Публикация"],
                  ["partnership", "Запрос бренда"],
                ].map(([e, l]) => (
                  <Link key={e} href={`/new?entity=${e}`} className="block px-3 py-1.5 text-sm hover:bg-bg">
                    {l}
                  </Link>
                ))}
              </div>
            </details>
            <form action={logout}>
              <button className="text-xs text-fg-muted hover:text-fg">Выйти</button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-12">
          <Suspense>
            <Flash />
          </Suspense>
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
