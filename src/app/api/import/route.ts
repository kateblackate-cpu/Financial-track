import { NextRequest, NextResponse } from "next/server";
import { parseCsv } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import type { ProjectStatus } from "@prisma/client";

function parseStatus(value: string | undefined): ProjectStatus {
  const s = (value ?? "").trim().toUpperCase();
  return s === "PAID" || s === "OVERDUE" ? s : "PENDING";
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.redirect(new URL("/projects?import=error", request.url));
  }

  const text = await file.text();
  const rows = parseCsv(text);
  if (rows.length === 0) {
    return NextResponse.redirect(new URL("/projects?import=empty", request.url));
  }

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const hasHeader = header.includes("name") && header.includes("amount");
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const col = (key: string, fallbackIndex: number) => {
    const idx = hasHeader ? header.indexOf(key) : fallbackIndex;
    return idx;
  };

  const typeIdx = col("type", -1);
  const nameIdx = col("name", 0);
  const clientIdx = col("client", 1);
  const amountIdx = col("amount", 2);
  const currencyIdx = col("currency", 3);
  const dateIdx = col("date", 4);
  const statusIdx = col("status", 5);
  const hoursIdx = col("hours", 6);

  const clientCache = new Map<string, string>();
  const existingClients = await prisma.client.findMany();
  for (const c of existingClients) clientCache.set(c.name.toLowerCase(), c.id);

  let imported = 0;

  for (const row of dataRows) {
    if (typeIdx >= 0 && row[typeIdx] && row[typeIdx].trim().toLowerCase() !== "project") continue;

    const name = row[nameIdx]?.trim();
    const amount = Number(row[amountIdx]);
    if (!name || !Number.isFinite(amount)) continue;

    const clientName = row[clientIdx]?.trim() || "Без клиента";
    let clientId = clientCache.get(clientName.toLowerCase());
    if (!clientId) {
      const created = await prisma.client.create({ data: { name: clientName } });
      clientId = created.id;
      clientCache.set(clientName.toLowerCase(), clientId);
    }

    const currency = (row[currencyIdx]?.trim() || "EUR").toUpperCase();
    const dateRaw = row[dateIdx]?.trim();
    const paymentDate = dateRaw ? new Date(dateRaw) : null;
    const status = parseStatus(row[statusIdx]);
    const hoursSpent = Number(row[hoursIdx]) || 0;

    await prisma.project.create({
      data: { name, clientId, amount, currency, paymentDate, status, hoursSpent },
    });
    imported++;
  }

  return NextResponse.redirect(new URL(`/projects?import=${imported}`, request.url));
}
