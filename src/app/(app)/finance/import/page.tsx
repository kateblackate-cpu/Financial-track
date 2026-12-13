import { PageHeader, Section } from "@/components/ui";
import { FinanceTabs } from "@/components/FinanceTabs";
import { CsvImport } from "@/components/CsvImport";

export default function ImportPage() {
  return (
    <div>
      <PageHeader title="Finance" sub="Импорт выписки: предпросмотр → проверка дубликатов → подтверждение. Ничего не записывается без подтверждения." />
      <FinanceTabs active="import" />
      <Section title="Импорт CSV">
        <CsvImport />
      </Section>
    </div>
  );
}
