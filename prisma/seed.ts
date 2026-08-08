import { PrismaClient } from "@prisma/client";
import { seedDemoData } from "../src/lib/seed-demo";

const prisma = new PrismaClient();

async function main() {
  await prisma.dividend.deleteMany();
  await prisma.project.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.client.deleteMany();
  await prisma.settings.deleteMany();

  await seedDemoData(prisma, new Date());

  console.log("Демо-данные загружены.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
