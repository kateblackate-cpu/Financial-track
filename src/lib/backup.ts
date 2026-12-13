import { prisma } from "./prisma";
import { wipeAllData } from "./seed";

// Порядок важен: родительские записи раньше дочерних.
const MODELS = [
  "parameter", "monthlyTarget", "kpiTarget", "plannedExpense", "contact", "service", "deal", "contract", "invoice",
  "paymentSchedule", "transaction", "project", "goal", "initiative", "task", "timeLog", "experiment", "content",
  "partnership", "weeklyReview", "appMeta",
] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = prisma as any;

export async function exportAll() {
  const out: Record<string, unknown> = { format: "kplus-business-os", version: 1, exportedAt: new Date().toISOString() };
  for (const m of MODELS) out[m] = await db[m].findMany();
  out.taskDeps = await prisma.$queryRawUnsafe<{ A: string; B: string }[]>('SELECT "A", "B" FROM "_TaskDeps"');
  return out;
}

export async function restoreAll(data: Record<string, unknown>) {
  if (data.format !== "kplus-business-os") throw new Error("Это не файл экспорта K+ Business OS");
  await wipeAllData(prisma);
  await prisma.$transaction(
    async (tx) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const t = tx as any;
      for (const m of MODELS) {
        const rows = (data[m] as Record<string, unknown>[] | undefined) ?? [];
        if (rows.length) await t[m].createMany({ data: rows });
      }
      for (const d of (data.taskDeps as { A: string; B: string }[] | undefined) ?? []) {
        await tx.$executeRawUnsafe('INSERT INTO "_TaskDeps" ("A","B") VALUES ($1,$2)', d.A, d.B);
      }
    },
    { timeout: 60000 },
  );
}
