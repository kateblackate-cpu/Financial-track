// Ручное заполнение пустой базы начальными данными (обычно не нужно:
// приложение само загрузит их при первом открытии).
import { PrismaClient } from "@prisma/client";
import { seedInitialData } from "../src/lib/seed";

const prisma = new PrismaClient();

async function main() {
  const meta = await prisma.appMeta.findUnique({ where: { id: 1 } });
  if (meta?.seededAt) {
    console.log("База уже заполнена — пропускаю. Для сброса используйте Settings → «Вернуть начальные данные».");
    return;
  }
  await seedInitialData(prisma);
  console.log("Начальные данные загружены.");
}

main().finally(() => prisma.$disconnect());
