import { Tabs } from "./ui";

export function FinanceTabs({ active }: { active: string }) {
  return (
    <Tabs
      active={active}
      items={[
        { key: "overview", label: "Прогноз", href: "/finance" },
        { key: "transactions", label: "Операции", href: "/finance/transactions" },
        { key: "invoices", label: "Счета", href: "/finance/invoices" },
        { key: "pipeline", label: "Pipeline / график платежей", href: "/finance/pipeline" },
        { key: "import", label: "Импорт CSV", href: "/finance/import" },
      ]}
    />
  );
}
