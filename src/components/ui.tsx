import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card p-6 ${className}`}>{children}</div>;
}

export function HeroNumber({
  value,
  label,
  sub,
  warning = false,
}: {
  value: string;
  label: string;
  sub?: string;
  warning?: boolean;
}) {
  return (
    <div>
      <div
        className={
          "hero-number text-5xl sm:text-6xl font-semibold " + (warning ? "text-warning" : "text-fg")
        }
      >
        {value}
      </div>
      <div className="mt-2 text-sm text-fg-muted">{label}</div>
      {sub && <div className="mt-1 text-xs text-fg-muted">{sub}</div>}
    </div>
  );
}

export function WarningBanner({ children }: { children: ReactNode }) {
  return (
    <div className="rounded border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
      {children}
    </div>
  );
}

export function StatRow({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between py-2">
      <span className="text-sm text-fg-muted">{label}</span>
      <span className={"figure text-base " + (muted ? "text-fg-muted" : "text-fg font-medium")}>{value}</span>
    </div>
  );
}

export function ProgressBar({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-2 w-full rounded-full bg-accent-soft overflow-hidden">
      <div className="h-full rounded-full bg-accent" style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-xl font-medium mb-6">{children}</h1>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="text-sm text-fg-muted py-8 text-center">{children}</p>;
}
