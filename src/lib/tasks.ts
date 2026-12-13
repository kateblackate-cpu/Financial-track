import { prisma } from "./prisma";
import { tasksToPromote } from "./calc";

/** Переводит в READY задачи, у которых все prerequisites выполнены. Возвращает коды. */
export async function promoteReadyTasks(): Promise<string[]> {
  const tasks = await prisma.task.findMany({
    where: { archivedAt: null },
    select: { id: true, code: true, title: true, status: true, trigger: true, dependsOn: { select: { id: true } } },
  });
  const ids = tasksToPromote(tasks.map((t) => ({ id: t.id, status: t.status, trigger: t.trigger, dependsOn: t.dependsOn.map((d) => d.id) })));
  if (ids.length) await prisma.task.updateMany({ where: { id: { in: ids } }, data: { status: "READY" } });
  return tasks.filter((t) => ids.includes(t.id)).map((t) => t.code ?? t.title.slice(0, 30));
}

export async function recomputeTaskMinutes(taskId: string) {
  const agg = await prisma.timeLog.aggregate({ where: { taskId, archivedAt: null }, _sum: { minutes: true } });
  await prisma.task.update({ where: { id: taskId }, data: { actualMinutes: agg._sum.minutes ?? 0 } });
}
