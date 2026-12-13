"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export const NAV = [
  { href: "/today", label: "Today" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/roadmap", label: "Goals & Roadmap" },
  { href: "/finance", label: "Finance" },
  { href: "/crm", label: "CRM & Sales" },
  { href: "/projects", label: "Client Projects" },
  { href: "/services", label: "Services" },
  { href: "/lab", label: "Product Lab" },
  { href: "/visibility", label: "Visibility" },
  { href: "/partnerships", label: "Brand Partnerships" },
  { href: "/review", label: "Weekly Review" },
  { href: "/settings", label: "Settings" },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <nav className="hidden w-56 shrink-0 border-r border-border bg-surface md:block">
      <div className="sticky top-0 flex h-screen flex-col px-4 py-6">
        <Link href="/today" className="serif mb-8 text-xl">
          K+ <span className="text-fg-muted">Business OS</span>
        </Link>
        <ul className="flex-1 space-y-0.5">
          {NAV.map((i) => (
            <li key={i.href}>
              <Link
                href={i.href}
                className={`block px-2 py-1.5 text-sm ${isActive(pathname, i.href) ? "bg-bg font-medium text-fg" : "text-fg-muted hover:text-fg"}`}
              >
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
        <form action="/search" className="mt-4">
          <input name="q" placeholder="Поиск: контакты, задачи" className="field text-xs" />
        </form>
      </div>
    </nav>
  );
}

const MOBILE = [
  { href: "/today", label: "Today" },
  { href: "/finance", label: "Finance" },
  { href: "/crm", label: "CRM" },
];

export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/20 md:hidden" onClick={() => setOpen(false)}>
          <div className="absolute bottom-14 left-0 right-0 border-t border-border bg-surface p-4" onClick={(e) => e.stopPropagation()}>
            <form action="/search" className="mb-3" onSubmit={() => setOpen(false)}>
              <input name="q" placeholder="Поиск: контакты, задачи" className="field" />
            </form>
            <ul className="grid grid-cols-2 gap-1">
              {NAV.filter((i) => !MOBILE.some((m) => m.href === i.href)).map((i) => (
                <li key={i.href}>
                  <Link href={i.href} onClick={() => setOpen(false)} className="block px-2 py-2 text-sm">
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <nav className="fixed bottom-0 left-0 right-0 z-50 grid h-14 grid-cols-4 border-t border-border bg-surface md:hidden">
        {MOBILE.map((i) => (
          <Link key={i.href} href={i.href} className={`flex items-center justify-center text-sm ${isActive(pathname, i.href) ? "font-medium" : "text-fg-muted"}`}>
            {i.label}
          </Link>
        ))}
        <button onClick={() => setOpen((o) => !o)} className="text-sm text-fg-muted">
          More
        </button>
      </nav>
    </>
  );
}
