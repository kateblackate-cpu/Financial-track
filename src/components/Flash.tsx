"use client";

import { useSearchParams, useRouter, usePathname } from "next/navigation";

export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const ok = params.get("ok");
  const err = params.get("err");
  if (!ok && !err) return null;
  const close = () => {
    const next = new URLSearchParams(params.toString());
    next.delete("ok");
    next.delete("err");
    const q = next.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  };
  return (
    <div
      role="status"
      className={`mb-4 flex items-start justify-between gap-4 border px-4 py-3 text-sm ${err ? "border-risk/30 bg-risk-soft text-risk" : "border-border bg-surface"}`}
    >
      <span>{err ?? ok}</span>
      <button onClick={close} className="text-fg-muted hover:text-fg" aria-label="Закрыть">
        ×
      </button>
    </div>
  );
}
