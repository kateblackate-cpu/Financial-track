import { prisma } from "./prisma";
import { seedDemoData } from "./seed-demo";
import type {
  ProjectData,
  ExpenseData,
  DividendData,
  SettingsData,
  BasketPercentages,
} from "./types";

export async function getSettingsRow() {
  const existing = await prisma.settings.findUnique({ where: { id: 1 } });
  if (existing) return existing;

  // Первый запуск на пустой базе — наполняем демо-данными, чтобы все
  // экраны сразу были живыми (см. README, "Первый запуск").
  try {
    await seedDemoData(prisma, new Date());
  } catch {
    // Кто-то уже успел засеять базу параллельным запросом — это ок.
  }
  return prisma.settings.findUniqueOrThrow({ where: { id: 1 } });
}

export function toSettingsData(row: Awaited<ReturnType<typeof getSettingsRow>>): SettingsData {
  const baskets: BasketPercentages = {
    life: row.basketLife,
    cushion: row.basketCushion,
    invest: row.basketInvest,
    development: row.basketDevelopment,
    free: row.basketFree,
  };
  return {
    baseCurrency: row.baseCurrency,
    exchangeRates: (row.exchangeRates as Record<string, number>) ?? {},
    taxRatePercent: row.taxRatePercent,
    salaryAmount: row.salaryAmount,
    cushionGoalMonths: row.cushionGoalMonths,
    baskets,
  };
}

export async function getSettings(): Promise<SettingsData> {
  const row = await getSettingsRow();
  return toSettingsData(row);
}

export async function getClients() {
  return prisma.client.findMany({ orderBy: { name: "asc" } });
}

export async function getProjects(): Promise<ProjectData[]> {
  const rows = await prisma.project.findMany({
    include: { client: true },
    orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
  });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    clientId: p.clientId,
    clientName: p.client.name,
    amount: p.amount,
    currency: p.currency,
    paymentDate: p.paymentDate,
    status: p.status,
    hoursSpent: p.hoursSpent,
  }));
}

export async function getExpenses(): Promise<ExpenseData[]> {
  const rows = await prisma.expense.findMany({ orderBy: { date: "desc" } });
  return rows.map((e) => ({
    id: e.id,
    name: e.name,
    amount: e.amount,
    currency: e.currency,
    recurring: e.recurring,
    date: e.date,
  }));
}

export async function getDividends(): Promise<DividendData[]> {
  const rows = await prisma.dividend.findMany({ orderBy: { date: "desc" } });
  return rows.map((d) => ({ id: d.id, amount: d.amount, currency: d.currency, date: d.date }));
}

export async function getAllData() {
  const [settingsRow, clients, projects, expenses, dividends] = await Promise.all([
    getSettingsRow(),
    getClients(),
    getProjects(),
    getExpenses(),
    getDividends(),
  ]);
  return {
    settings: toSettingsData(settingsRow),
    isDemo: settingsRow.isDemo,
    clients,
    projects,
    expenses,
    dividends,
  };
}
