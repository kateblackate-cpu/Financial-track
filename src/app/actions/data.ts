"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export async function clearDemoData() {
  await prisma.dividend.deleteMany();
  await prisma.project.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.client.deleteMany();
  await prisma.settings.update({ where: { id: 1 }, data: { isDemo: false } });
  revalidatePath("/", "layout");
}
