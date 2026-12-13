import Link from "next/link";
import { setTaskStatus, postponeTask, toggleFocus, repeatTask } from "@/app/actions/tasks";
import { dateShort, hours } from "@/lib/format";
import { toISO } from "@/lib/calc";
import { Tag } from "./ui";

export interface TaskForRow {
  id: string;
  code: string | null;
  title: string;
  result: string | null;
  status: "BACKLOG" | "READY" | "IN_PROGRESS" | "BLOCKED" | "DONE" | "CANCELLED";
  kind: "STRATEGIC" | "CLIENT" | "ADMIN";
  dueDate: Date | null;
  estimateMinutes: number | null;
  actualMinutes: number;
  trigger: string | null;
  evidence: string | null;
  blockedReason: string | null;
  nextAction: string | null;
  focusWeek: Date | null;
  initiative?: { code: string; title: string } | null;
  project?: { title: string } | null;
  dependsOn: { id: string; code: string | null; status: string }[];
}

const STATUS_LABEL: Record<TaskForRow["status"], string> = {
  BACKLOG: "Backlog",
  READY: "Ready",
  IN_PROGRESS: "В работе",
  BLOCKED: "Blocked",
  DONE: "Done",
  CANCELLED: "Отменена",
};

export function TaskRow({ t, back, today, week, showFocus = true }: { t: TaskForRow; back: string; today: string; week: string; showFocus?: boolean }) {
  const due = toISO(t.dueDate);
  const overdue = due && due < today && t.status !== "DONE" && t.status !== "CANCELLED";
  const unmet = t.dependsOn.filter((d) => d.status !== "DONE" && d.status !== "CANCELLED");
  const inFocus = t.focusWeek && toISO(t.focusWeek) === week;
  const closed = t.status === "DONE" || t.status === "CANCELLED";
  return (
    <div className={`border-b border-line py-3 ${closed ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
            {t.code && <span className="num font-medium text-fg">{t.code}</span>}
            {t.initiative && <span>{t.initiative.title}</span>}
            {t.project && <span>Проект: {t.project.title}</span>}
            <span className={`tag ${t.status === "BLOCKED" ? "tag-risk" : t.status === "DONE" ? "tag-success" : "tag-unknown"}`}>{STATUS_LABEL[t.status]}</span>
            {t.kind === "CLIENT" && <Tag kind="signed">Клиент</Tag>}
            {inFocus && <span className="tag tag-fact">Тройка недели</span>}
          </div>
          <Link href={`/tasks/${t.id}`} className="mt-1 block hover:underline">
            {t.title}
          </Link>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
            {t.result && <span>→ {t.result}</span>}
            <span className={overdue ? "text-risk" : ""}>{due ? `срок ${dateShort(due)}${overdue ? " · просрочено" : ""}` : t.trigger ? "по событию" : "без срока"}</span>
            <span>
              {t.estimateMinutes != null ? `оценка ${hours(t.estimateMinutes)}` : "оценка —"}
              {t.actualMinutes > 0 && ` · факт ${hours(t.actualMinutes)}`}
            </span>
            {t.trigger && <span>⟳ {t.trigger}</span>}
            {unmet.length > 0 && <span>ждёт: {unmet.map((d) => d.code ?? "задача").join(", ")}</span>}
            {t.status === "BLOCKED" && t.blockedReason && <span className="text-risk">блок: {t.blockedReason}</span>}
            {t.status === "DONE" && t.evidence && <span>результат: {t.evidence}</span>}
            {t.nextAction && !closed && <span>далее: {t.nextAction}</span>}
          </div>
        </div>
        {!closed && (
          <div className="flex flex-wrap items-start gap-1">
            {showFocus && t.kind === "STRATEGIC" && (
              <form action={toggleFocus}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="week" value={week} />
                <input type="hidden" name="_back" value={back} />
                <button className="btn btn-ghost btn-sm" title="Тройка недели">
                  {inFocus ? "★" : "☆"}
                </button>
              </form>
            )}
            {(t.status === "READY" || t.status === "BLOCKED" || (t.status === "BACKLOG" && unmet.length === 0)) && (
              <form action={setTaskStatus}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="status" value="IN_PROGRESS" />
                <input type="hidden" name="_back" value={back} />
                <button className="btn btn-ghost btn-sm">Начать</button>
              </form>
            )}
          </div>
        )}
      </div>
      {!closed && (
        <div className="mt-2 flex flex-wrap gap-4">
          {unmet.length === 0 && (
            <details>
              <summary className="text-xs underline underline-offset-2">Завершить</summary>
              <form action={setTaskStatus} className="mt-2 grid gap-2 sm:grid-cols-4">
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="status" value="DONE" />
                <input type="hidden" name="_back" value={back} />
                <input name="evidence" required placeholder="Результат или ссылка *" className="field sm:col-span-2" defaultValue={t.evidence ?? ""} />
                <input name="minutes" inputMode="numeric" placeholder="Минут потрачено" className="field" />
                <input name="nextAction" placeholder="Следующий шаг" className="field" />
                <div className="sm:col-span-4">
                  <button className="btn btn-sm">Отметить выполненной</button>
                </div>
              </form>
            </details>
          )}
          <details>
            <summary className="text-xs underline underline-offset-2">Перенести</summary>
            <form action={postponeTask} className="mt-2 grid gap-2 sm:grid-cols-4">
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="_back" value={back} />
              <input type="date" name="dueDate" required className="field" defaultValue={due ?? ""} />
              <input name="reason" required placeholder="Причина переноса *" className="field sm:col-span-2" />
              <button className="btn btn-sm">Перенести</button>
            </form>
          </details>
          {t.status !== "BLOCKED" && (
            <details>
              <summary className="text-xs underline underline-offset-2">Блок</summary>
              <form action={setTaskStatus} className="mt-2 flex flex-wrap gap-2">
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="status" value="BLOCKED" />
                <input type="hidden" name="_back" value={back} />
                <input name="reason" required placeholder="Причина *" className="field max-w-xs" />
                <button className="btn btn-sm">Заблокировать</button>
              </form>
            </details>
          )}
          {t.initiative?.code === "F" && (
            <form action={repeatTask}>
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="_back" value={back} />
              <button className="text-xs underline underline-offset-2">Повторить через неделю</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
