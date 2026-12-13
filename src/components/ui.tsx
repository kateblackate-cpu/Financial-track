import Link from "next/link";
import type { ReactNode } from "react";

export type Nature = "fact" | "signed" | "forecast" | "target" | "assume" | "unknown" | "success" | "risk";

const TAG_LABEL: Record<Nature, string> = {
  fact: "Факт",
  signed: "Подписано",
  forecast: "Прогноз",
  target: "Цель",
  assume: "Допущение",
  unknown: "Неизвестно",
  success: "OK",
  risk: "Риск",
};

export function Tag({ kind, children }: { kind: Nature; children?: ReactNode }) {
  return <span className={`tag tag-${kind}`}>{children ?? TAG_LABEL[kind]}</span>;
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
      <div>
        <h1 className="serif text-3xl leading-tight">{title}</h1>
        {sub && <div className="mt-1 text-fg-muted">{sub}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, children, actions, id }: { title: string; children: ReactNode; actions?: ReactNode; id?: string }) {
  return (
    <section className="mb-8" id={id}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="eyebrow">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card p-4 ${className}`}>{children}</div>;
}

/** Карточка показателя. href — источник цифры (все карточки кликабельны). */
export function Stat({
  label,
  value,
  nature,
  sub,
  href,
  tone,
}: {
  label: string;
  value: string;
  nature?: Nature;
  sub?: ReactNode;
  href?: string;
  tone?: "risk" | "success";
}) {
  const valueClass =
    tone === "risk" ? "text-risk" : tone === "success" ? "text-success" : nature === "forecast" ? "v-forecast" : nature === "target" ? "v-target" : "";
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="eyebrow">{label}</span>
        {nature && <Tag kind={nature} />}
      </div>
      <div className={`num serif mt-2 text-2xl ${valueClass}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-fg-muted">{sub}</div>}
    </>
  );
  return href ? (
    <Link href={href} className="card block p-4 transition-colors hover:border-ink">
      {inner}
    </Link>
  ) : (
    <div className="card p-4">{inner}</div>
  );
}

export function Progress({ ratio, tone }: { ratio: number | null; tone?: "success" | "risk" }) {
  const pct = ratio == null ? 0 : Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <div className="h-1.5 w-full bg-line">
      <div className={`h-full ${tone === "risk" ? "bg-risk" : tone === "success" ? "bg-success" : "bg-ink"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Alert({ tone, children }: { tone: "risk" | "assume" | "info" | "success"; children: ReactNode }) {
  const cls =
    tone === "risk"
      ? "border-risk/30 bg-risk-soft text-risk"
      : tone === "assume"
        ? "border-assume/30 bg-assume-soft text-assume"
        : tone === "success"
          ? "border-success/30 bg-success-soft text-success"
          : "border-border bg-surface text-fg";
  return <div className={`mb-3 border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="border border-dashed border-border px-4 py-6 text-center text-sm text-fg-muted">{children}</div>;
}

export function Tabs({ items, active }: { items: { href: string; label: string; key: string }[]; active: string }) {
  return (
    <div className="mb-6 flex gap-1 overflow-x-auto border-b border-border">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${i.key === active ? "border-ink text-fg" : "border-transparent text-fg-muted hover:text-fg"}`}
        >
          {i.label}
        </Link>
      ))}
    </div>
  );
}
