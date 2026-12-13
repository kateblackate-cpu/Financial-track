import { NextRequest, NextResponse } from "next/server";
import { exportAll } from "@/lib/backup";
import { toCsv } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import { todayParis } from "@/lib/calc";

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
const e = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2));

export async function GET(req: NextRequest) {
  const format = req.nextUrl.searchParams.get("format") ?? "json";
  const what = req.nextUrl.searchParams.get("what") ?? "transactions";
  const stamp = todayParis();
  if (format === "json") {
    const data = await exportAll();
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="kplus-backup-${stamp}.json"` },
    });
  }
  let csv = "";
  if (what === "transactions") {
    const rows = await prisma.transaction.findMany({ where: { archivedAt: null }, orderBy: { date: "asc" }, include: { contact: true, invoice: true } });
    csv = toCsv(["date", "type", "amount_eur", "vat_eur", "direction", "contact", "invoice", "category", "description", "reconciled"],
      rows.map((t) => [iso(t.date), t.type, e(t.amountCents), e(t.vatCents), t.direction, t.contact?.name, t.invoice?.number, t.category, t.description, t.reconciled ? "yes" : "no"]));
  } else if (what === "deals") {
    const rows = await prisma.deal.findMany({ where: { archivedAt: null }, include: { contact: true, service: true } });
    csv = toCsv(["title", "contact", "service", "stage", "amount_min", "amount_max", "probability", "next_action", "next_date", "lost_reason"],
      rows.map((d) => [d.title, d.contact?.name, d.service?.name, d.stage, e(d.amountMinCents), e(d.amountMaxCents), d.probability ?? "", d.nextAction, iso(d.nextDate), d.lostReason]));
  } else if (what === "tasks") {
    const rows = await prisma.task.findMany({ where: { archivedAt: null }, include: { initiative: true }, orderBy: [{ initiativeId: "asc" }, { sortOrder: "asc" }] });
    csv = toCsv(["code", "initiative", "title", "result", "status", "due_date", "estimate_min", "actual_min", "evidence"],
      rows.map((t) => [t.code, t.initiative?.code, t.title, t.result, t.status, iso(t.dueDate), t.estimateMinutes ?? "", t.actualMinutes, t.evidence]));
  } else if (what === "pipeline") {
    const rows = await prisma.paymentSchedule.findMany({ where: { archivedAt: null }, orderBy: { date: "asc" } });
    csv = toCsv(["date", "label", "amount_eur", "probability", "weighted_eur", "status", "next_action"],
      rows.map((p) => [iso(p.date), p.label, e(p.amountCents), p.probability ?? "", p.probability == null ? "" : e(Math.round(p.amountCents * p.probability)), p.status, p.nextAction]));
  }
  return new NextResponse("﻿" + csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="kplus-${what}-${stamp}.csv"` },
  });
}
