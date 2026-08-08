"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/dashboard", label: "Дашборд" },
  { href: "/projects", label: "Проекты" },
  { href: "/expenses", label: "Расходы" },
  { href: "/split", label: "Разделение" },
  { href: "/personal", label: "Личные деньги" },
  { href: "/cushion", label: "Подушка" },
  { href: "/scenarios", label: "Что если" },
  { href: "/clients", label: "Клиенты" },
  { href: "/settings", label: "Настройки" },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <nav className="border-b border-border bg-surface">
      <div className="mx-auto max-w-5xl overflow-x-auto">
        <ul className="flex gap-1 px-4 whitespace-nowrap">
          {ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={
                    "inline-block px-3 py-3 text-sm border-b-2 transition-colors " +
                    (active
                      ? "border-accent text-fg font-medium"
                      : "border-transparent text-fg-muted hover:text-fg")
                  }
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
