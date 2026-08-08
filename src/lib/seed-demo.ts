import type { PrismaClient } from "@prisma/client";

/**
 * Демо-данные строятся относительно текущей даты (а не зашиты на конкретные
 * числа), чтобы после деплоя они всегда выглядели как "последние месяцы",
 * а не как данные из прошлого.
 */
function dateInMonth(now: Date, monthOffset: number, day: number): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthOffset, day));
}

export async function seedDemoData(prisma: PrismaClient, now: Date = new Date()) {
  const nordic = await prisma.client.create({ data: { name: "Nordic Studio" } });
  const acme = await prisma.client.create({ data: { name: "Acme Retail" } });
  const smallBiz = await prisma.client.create({ data: { name: "Small Biz Co" } });

  await prisma.project.createMany({
    data: [
      // Nordic Studio — самый выгодный клиент
      {
        name: "Brand identity",
        clientId: nordic.id,
        amount: 3200,
        currency: "EUR",
        paymentDate: dateInMonth(now, -3, 15),
        status: "PAID",
        hoursSpent: 40,
      },
      {
        name: "Website revamp",
        clientId: nordic.id,
        amount: 4000,
        currency: "EUR",
        paymentDate: dateInMonth(now, -2, 20),
        status: "PAID",
        hoursSpent: 50,
      },
      {
        name: "Retainer — прошлый месяц",
        clientId: nordic.id,
        amount: 2500,
        currency: "EUR",
        paymentDate: dateInMonth(now, -1, 10),
        status: "PAID",
        hoursSpent: 30,
      },
      {
        name: "Retainer — этот месяц",
        clientId: nordic.id,
        amount: 2500,
        currency: "EUR",
        paymentDate: dateInMonth(now, 0, 25),
        status: "PENDING",
        hoursSpent: 20,
      },
      // Acme Retail — средний клиент, с просроченным инвойсом
      {
        name: "Landing page",
        clientId: acme.id,
        amount: 1800,
        currency: "USD",
        paymentDate: dateInMonth(now, -3, 5),
        status: "PAID",
        hoursSpent: 30,
      },
      {
        name: "Email campaign",
        clientId: acme.id,
        amount: 1200,
        currency: "USD",
        paymentDate: dateInMonth(now, -2, 18),
        status: "PAID",
        hoursSpent: 25,
      },
      {
        name: "Product photos edit",
        clientId: acme.id,
        amount: 900,
        currency: "USD",
        paymentDate: dateInMonth(now, -1, 22),
        status: "PAID",
        hoursSpent: 20,
      },
      {
        name: "Catalog design",
        clientId: acme.id,
        amount: 1500,
        currency: "USD",
        paymentDate: dateInMonth(now, -1, 15),
        status: "PENDING",
        hoursSpent: 35,
      },
      // Small Biz Co — на самом деле убыточный по часам
      {
        name: "Logo tweaks",
        clientId: smallBiz.id,
        amount: 300,
        currency: "EUR",
        paymentDate: dateInMonth(now, -3, 28),
        status: "PAID",
        hoursSpent: 15,
      },
      {
        name: "Support hours",
        clientId: smallBiz.id,
        amount: 250,
        currency: "EUR",
        paymentDate: dateInMonth(now, -2, 25),
        status: "PAID",
        hoursSpent: 18,
      },
      {
        name: "Misc fixes",
        clientId: smallBiz.id,
        amount: 200,
        currency: "EUR",
        paymentDate: dateInMonth(now, -1, 28),
        status: "PAID",
        hoursSpent: 22,
      },
    ],
  });

  await prisma.expense.createMany({
    data: [
      { name: "Adobe Creative Cloud", amount: 60, currency: "EUR", recurring: true, date: dateInMonth(now, -12, 1) },
      { name: "Коворкинг", amount: 150, currency: "EUR", recurring: true, date: dateInMonth(now, -12, 1) },
      { name: "Бухгалтер", amount: 120, currency: "EUR", recurring: true, date: dateInMonth(now, -12, 1) },
      { name: "Хостинг и домены", amount: 25, currency: "EUR", recurring: true, date: dateInMonth(now, -12, 1) },
      { name: "Ноутбук для работы", amount: 800, currency: "EUR", recurring: false, date: dateInMonth(now, -3, 10) },
      { name: "Курс по маркетингу", amount: 150, currency: "EUR", recurring: false, date: dateInMonth(now, -1, 5) },
    ],
  });

  await prisma.dividend.createMany({
    data: [{ amount: 500, currency: "EUR", date: dateInMonth(now, -2, 28) }],
  });

  await prisma.settings.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      baseCurrency: "EUR",
      exchangeRates: { EUR: 1, USD: 0.92 },
      taxRatePercent: 22,
      salaryAmount: 2200,
      cushionGoalMonths: 6,
      basketLife: 50,
      basketCushion: 20,
      basketInvest: 15,
      basketDevelopment: 10,
      basketFree: 5,
      isDemo: true,
    },
    update: {},
  });
}
