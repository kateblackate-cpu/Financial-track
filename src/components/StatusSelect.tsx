"use client";

import { useRef } from "react";
import { updateProjectStatus } from "@/app/actions/projects";

const LABELS: Record<string, string> = {
  PENDING: "Ожидается",
  PAID: "Оплачен",
  OVERDUE: "Просрочен",
};

export function StatusSelect({ projectId, status }: { projectId: string; status: string }) {
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} action={updateProjectStatus}>
      <input type="hidden" name="id" value={projectId} />
      <select
        name="status"
        defaultValue={status}
        onChange={() => formRef.current?.requestSubmit()}
        className="rounded border border-border bg-surface px-2 py-1 text-sm outline-none focus:border-accent"
      >
        {Object.entries(LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </form>
  );
}
