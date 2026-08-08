import { NextResponse } from "next/server";
import { getAllData } from "@/lib/data";
import { toCsv } from "@/lib/csv";

function isoDate(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : "";
}

export async function GET() {
  const { projects, expenses, dividends } = await getAllData();

  const rows: (string | number)[][] = [];

  for (const p of projects) {
    rows.push([
      "project",
      p.name,
      p.clientName,
      p.amount,
      p.currency,
      isoDate(p.paymentDate),
      p.status,
      p.hoursSpent,
      "",
    ]);
  }
  for (const e of expenses) {
    rows.push(["expense", e.name, "", e.amount, e.currency, isoDate(e.date), "", "", e.recurring ? "yes" : "no"]);
  }
  for (const d of dividends) {
    rows.push(["dividend", "Дивиденды", "", d.amount, d.currency, isoDate(d.date), "", "", ""]);
  }

  const csv = toCsv(
    ["type", "name", "client", "amount", "currency", "date", "status", "hours", "recurring"],
    rows
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="money-calculator-export.csv"`,
    },
  });
}
