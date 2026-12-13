import { Tabs } from "./ui";

export function CrmTabs({ active }: { active: string }) {
  return (
    <Tabs
      active={active}
      items={[
        { key: "deals", label: "Сделки", href: "/crm" },
        { key: "contacts", label: "Контакты", href: "/crm/contacts" },
        { key: "contracts", label: "Договоры", href: "/crm/contracts" },
      ]}
    />
  );
}
