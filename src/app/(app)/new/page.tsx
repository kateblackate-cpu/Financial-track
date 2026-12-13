import { getRefOptions } from "@/lib/data";
import { ENTITIES, isEntity } from "@/lib/entities";
import { todayParis } from "@/lib/calc";
import { PageHeader } from "@/components/ui";
import { EntityForm } from "@/components/EntityForm";
import { notFound } from "next/navigation";

const BACK: Record<string, string> = {
  transaction: "/finance/transactions", deal: "/crm", task: "/roadmap", contact: "/crm/contacts", invoice: "/finance/invoices",
  payment: "/finance/pipeline", content: "/visibility", partnership: "/partnerships",
};

export default async function NewPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const entity = sp.entity ?? "";
  if (!isEntity(entity) || entity === "parameter") notFound();
  const refs = await getRefOptions();
  const today = new Date(`${todayParis()}T00:00:00Z`);
  const all: Record<string, Record<string, unknown>> = {
    transaction: { date: today, type: "INCOME" },
    deal: { stage: "NEW", kind: "CLIENT", nextDate: today, serviceId: sp.serviceId },
    task: { status: "READY", kind: sp.projectId ? "CLIENT" : "STRATEGIC", initiativeId: sp.initiativeId, projectId: sp.projectId },
    payment: { status: "EXPECTED" },
    invoice: { status: "SENT", issueDate: today },
    content: { status: "idea" },
    partnership: { status: "inbound" },
  };
  const defaults = all[entity] ?? {};
  return (
    <div>
      <PageHeader title={`Новая запись: ${ENTITIES[entity].label.toLowerCase()}`} />
      <div className="card max-w-3xl p-4">
        <EntityForm entity={entity} refs={refs} back={BACK[entity] ?? "/today"} defaults={defaults as Record<string, unknown>} />
      </div>
    </div>
  );
}
