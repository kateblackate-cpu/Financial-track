// Описание редактируемых полей каждой сущности.
// Один реестр используется и формами (рендер), и server action (разбор и валидация),
// поэтому любое поле можно править в интерфейсе, а сохранение работает одинаково.

export type FieldType =
  | "text"
  | "textarea"
  | "money" // ввод в евро, хранение в центах; пусто = неизвестно
  | "int"
  | "float"
  | "prob" // ввод в %, хранение 0..1; пусто = не оценена
  | "date"
  | "bool"
  | "select"
  | "ref"
  | "refmulti";

export type RefName =
  | "contact"
  | "deal"
  | "contract"
  | "invoice"
  | "payment"
  | "service"
  | "project"
  | "goal"
  | "initiative"
  | "task";

export interface Option {
  value: string;
  label: string;
}

export interface FieldSpec {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: Option[];
  ref?: RefName;
  help?: string;
  wide?: boolean;
  virtual?: boolean; // не пишется в БД напрямую (обрабатывается хуком)
}

export const DEAL_STAGES: Option[] = [
  { value: "NEW", label: "New" },
  { value: "QUALIFIED", label: "Qualified" },
  { value: "CALL", label: "Call" },
  { value: "PROPOSAL", label: "Proposal" },
  { value: "NEGOTIATION", label: "Negotiation" },
  { value: "WON", label: "Won" },
  { value: "LOST", label: "Lost" },
];

export const TASK_STATUSES: Option[] = [
  { value: "BACKLOG", label: "Backlog" },
  { value: "READY", label: "Ready" },
  { value: "IN_PROGRESS", label: "В работе" },
  { value: "BLOCKED", label: "Blocked" },
  { value: "DONE", label: "Done" },
  { value: "CANCELLED", label: "Отменена" },
];

export const PARAM_STATUSES: Option[] = [
  { value: "CONFIRMED", label: "Подтверждено" },
  { value: "ASSUMPTION", label: "Допущение" },
  { value: "ESTIMATE", label: "Оценка" },
  { value: "TARGET", label: "Цель" },
];

const GOAL_STATUSES: Option[] = [
  { value: "ACTIVE", label: "Активна" },
  { value: "ACHIEVED", label: "Достигнута" },
  { value: "PAUSED", label: "Пауза" },
  { value: "DROPPED", label: "Отменена" },
];

export const ENTITIES = {
  contact: {
    model: "contact",
    label: "Контакт",
    fields: [
      { name: "name", label: "Имя", type: "text", required: true },
      { name: "company", label: "Компания", type: "text" },
      { name: "role", label: "Роль", type: "text" },
      { name: "country", label: "Страна", type: "text" },
      { name: "channel", label: "Канал", type: "text", help: "Instagram, email, рекомендация…" },
      { name: "source", label: "Источник", type: "text" },
      { name: "lastContactAt", label: "Последний контакт", type: "date" },
      { name: "marketingConsent", label: "Согласие на рассылку", type: "bool" },
      { name: "notes", label: "Заметки", type: "textarea", wide: true },
    ],
  },
  deal: {
    model: "deal",
    label: "Сделка",
    fields: [
      { name: "title", label: "Название", type: "text", required: true, wide: true },
      {
        name: "kind",
        label: "Тип",
        type: "select",
        options: [
          { value: "CLIENT", label: "Клиент" },
          { value: "PARTNERSHIP", label: "Brand partnership" },
          { value: "DIGITAL", label: "Digital" },
        ],
      },
      { name: "contactId", label: "Контакт", type: "ref", ref: "contact" },
      { name: "serviceId", label: "Услуга", type: "ref", ref: "service" },
      { name: "stage", label: "Этап", type: "select", options: DEAL_STAGES },
      { name: "amountMinCents", label: "Сумма min, €", type: "money", help: "Пусто = неизвестно" },
      { name: "amountMaxCents", label: "Сумма max, €", type: "money" },
      { name: "probability", label: "Вероятность, %", type: "prob", help: "Пусто = не оценена" },
      { name: "expectedClose", label: "Ожидаемое закрытие", type: "date" },
      { name: "nextAction", label: "Следующий шаг", type: "text", wide: true },
      { name: "nextDate", label: "Дата шага", type: "date" },
      { name: "source", label: "Источник", type: "text" },
      { name: "wonConfirmation", label: "Подтверждение (для Won)", type: "text", help: "Договор / письмо клиента" },
      { name: "lostReason", label: "Причина проигрыша", type: "text" },
      { name: "notes", label: "Заметки", type: "textarea", wide: true },
    ],
  },
  contract: {
    model: "contract",
    label: "Договор",
    fields: [
      { name: "title", label: "Название", type: "text", required: true, wide: true },
      { name: "dealId", label: "Сделка", type: "ref", ref: "deal" },
      { name: "contactId", label: "Контакт", type: "ref", ref: "contact" },
      { name: "amountCents", label: "Сумма, €", type: "money", help: "Для регулярного — за период" },
      { name: "recurring", label: "Регулярный", type: "bool" },
      { name: "periodMonths", label: "Период, мес.", type: "int" },
      { name: "startDate", label: "Начало", type: "date" },
      { name: "endDate", label: "Окончание", type: "date" },
      { name: "paymentTerms", label: "Условия оплаты", type: "text" },
      {
        name: "status",
        label: "Статус",
        type: "select",
        options: [
          { value: "DRAFT", label: "Черновик" },
          { value: "ACTIVE", label: "Действует" },
          { value: "COMPLETED", label: "Завершён" },
          { value: "CANCELLED", label: "Отменён" },
        ],
      },
      { name: "notes", label: "Заметки", type: "textarea", wide: true },
    ],
  },
  invoice: {
    model: "invoice",
    label: "Счёт",
    fields: [
      { name: "number", label: "Номер", type: "text", required: true },
      { name: "contactId", label: "Клиент", type: "ref", ref: "contact" },
      { name: "contractId", label: "Договор", type: "ref", ref: "contract" },
      { name: "amountCents", label: "Сумма без VAT, €", type: "money", required: true },
      { name: "vatCents", label: "VAT, €", type: "money", help: "Пусто = не уточнён" },
      { name: "issueDate", label: "Дата выставления", type: "date" },
      { name: "dueDate", label: "Срок оплаты", type: "date" },
      {
        name: "status",
        label: "Статус",
        type: "select",
        options: [
          { value: "DRAFT", label: "Черновик" },
          { value: "SENT", label: "Выставлен" },
          { value: "CANCELLED", label: "Отменён" },
        ],
        help: "Оплачен/частично — вычисляется по поступлениям",
      },
      { name: "notes", label: "Заметки", type: "textarea", wide: true },
    ],
  },
  transaction: {
    model: "transaction",
    label: "Операция",
    fields: [
      { name: "date", label: "Дата", type: "date", required: true },
      {
        name: "type",
        label: "Тип",
        type: "select",
        required: true,
        options: [
          { value: "INCOME", label: "Поступление от клиента" },
          { value: "EXPENSE", label: "Расход" },
          { value: "TAX", label: "Налог / URSSAF" },
          { value: "TRANSFER", label: "Перевод между своими счетами" },
        ],
      },
      { name: "amountCents", label: "Сумма, €", type: "money", required: true, help: "Для поступлений — без VAT" },
      { name: "vatCents", label: "VAT, €", type: "money" },
      {
        name: "direction",
        label: "Направление перевода",
        type: "select",
        options: [
          { value: "to_reserve", label: "В резерв" },
          { value: "from_reserve", label: "Из резерва" },
          { value: "other", label: "Другое" },
        ],
      },
      { name: "contactId", label: "Контакт", type: "ref", ref: "contact" },
      { name: "invoiceId", label: "Счёт", type: "ref", ref: "invoice", help: "Оплата уменьшит остаток счёта" },
      { name: "paymentId", label: "Строка графика", type: "ref", ref: "payment", help: "Закрывает ожидаемый платёж" },
      { name: "category", label: "Категория", type: "text", help: "personal, software, URSSAF…" },
      { name: "description", label: "Описание", type: "text", wide: true },
      { name: "reconciled", label: "Сверено с банком", type: "bool" },
    ],
  },
  payment: {
    model: "paymentSchedule",
    label: "Ожидаемый платёж",
    fields: [
      { name: "label", label: "Описание", type: "text", required: true, wide: true },
      { name: "dealId", label: "Сделка", type: "ref", ref: "deal" },
      { name: "contractId", label: "Договор", type: "ref", ref: "contract", help: "Действующий договор = подписано" },
      { name: "date", label: "Дата оплаты", type: "date", required: true },
      { name: "amountCents", label: "Сумма, €", type: "money", required: true },
      { name: "probability", label: "Вероятность, %", type: "prob", help: "Пусто = не оценена" },
      {
        name: "status",
        label: "Статус",
        type: "select",
        options: [
          { value: "EXPECTED", label: "Не подтверждено" },
          { value: "CONFIRMED", label: "Подписано" },
          { value: "PAID", label: "Оплачено" },
          { value: "CANCELLED", label: "Отказ" },
        ],
      },
      { name: "nextAction", label: "Следующее действие", type: "text", wide: true },
      { name: "notes", label: "Заметки", type: "textarea", wide: true },
    ],
  },
  plannedExpense: {
    model: "plannedExpense",
    label: "Плановый расход",
    fields: [
      { name: "label", label: "Название", type: "text", required: true },
      {
        name: "category",
        label: "Категория",
        type: "select",
        options: [
          { value: "business", label: "Бизнес" },
          { value: "personal", label: "Личное" },
          { value: "tax", label: "Налог / CFE" },
        ],
      },
      { name: "amountCents", label: "Сумма, €", type: "money", required: true },
      { name: "recurring", label: "Ежемесячно", type: "bool" },
      { name: "date", label: "Дата (для разового)", type: "date" },
      { name: "status", label: "Статус", type: "select", options: PARAM_STATUSES },
    ],
  },
  service: {
    model: "service",
    label: "Услуга",
    fields: [
      { name: "name", label: "Название", type: "text", required: true },
      { name: "category", label: "Категория", type: "text", required: true },
      { name: "audience", label: "Аудитория", type: "text" },
      { name: "scope", label: "Scope", type: "textarea", wide: true },
      { name: "exclusions", label: "Exclusions", type: "text", wide: true },
      { name: "priceMinCents", label: "Цена min, €", type: "money" },
      { name: "priceMaxCents", label: "Цена max, €", type: "money" },
      { name: "priceNote", label: "Цена (текст)", type: "text" },
      { name: "hours", label: "Часы (оценка)", type: "float" },
      {
        name: "readiness",
        label: "Готовность",
        type: "select",
        options: [
          { value: "IDEA", label: "Идея" },
          { value: "DRAFT", label: "Черновик" },
          { value: "READY", label: "Готово" },
          { value: "LIVE", label: "Продаётся" },
          { value: "BACKLOG", label: "Backlog" },
        ],
      },
      { name: "templateUrl", label: "Ссылка на шаблон", type: "text" },
      { name: "nextStep", label: "Следующий шаг", type: "text", wide: true },
    ],
  },
  project: {
    model: "project",
    label: "Проект",
    fields: [
      { name: "title", label: "Название", type: "text", required: true, wide: true },
      { name: "contactId", label: "Клиент", type: "ref", ref: "contact" },
      { name: "contractId", label: "Договор", type: "ref", ref: "contract" },
      { name: "deadline", label: "Дедлайн", type: "date" },
      { name: "budgetHours", label: "Бюджет часов", type: "float" },
      {
        name: "status",
        label: "Статус",
        type: "select",
        options: [
          { value: "PLANNED", label: "Запланирован" },
          { value: "ACTIVE", label: "Активен" },
          { value: "ON_HOLD", label: "Пауза" },
          { value: "DONE", label: "Завершён" },
          { value: "CANCELLED", label: "Отменён" },
        ],
      },
      { name: "stages", label: "Этапы / deliverables", type: "textarea", wide: true },
      { name: "notes", label: "Заметки", type: "textarea", wide: true },
    ],
  },
  goal: {
    model: "goal",
    label: "Цель",
    fields: [
      { name: "title", label: "Название", type: "text", required: true, wide: true },
      { name: "metric", label: "Метрика", type: "text", required: true },
      { name: "baseline", label: "Baseline", type: "text" },
      { name: "target", label: "Target", type: "text", required: true },
      { name: "deadline", label: "Срок", type: "date" },
      {
        name: "direction",
        label: "Направление",
        type: "select",
        options: ["finance", "sales", "product", "visibility", "partnerships"].map((v) => ({ value: v, label: v })),
      },
      { name: "status", label: "Статус", type: "select", options: GOAL_STATUSES },
      { name: "notes", label: "Заметки", type: "textarea", wide: true },
    ],
  },
  initiative: {
    model: "initiative",
    label: "Инициатива",
    fields: [
      { name: "code", label: "Код", type: "text", required: true },
      { name: "title", label: "Название", type: "text", required: true, wide: true },
      { name: "goalId", label: "Цель", type: "ref", ref: "goal" },
      { name: "period", label: "Период", type: "text" },
      { name: "successCriterion", label: "Критерий успеха", type: "text", wide: true },
      { name: "priority", label: "Приоритет (1 — высший)", type: "int" },
      { name: "hoursBudget", label: "Бюджет часов", type: "float" },
      { name: "status", label: "Статус", type: "select", options: GOAL_STATUSES },
      { name: "notes", label: "Заметки", type: "textarea", wide: true },
    ],
  },
  task: {
    model: "task",
    label: "Задача",
    fields: [
      { name: "title", label: "Задача (глагол + результат)", type: "text", required: true, wide: true },
      { name: "result", label: "Ожидаемый результат", type: "text" },
      { name: "initiativeId", label: "Инициатива", type: "ref", ref: "initiative" },
      { name: "projectId", label: "Клиентский проект", type: "ref", ref: "project" },
      {
        name: "kind",
        label: "Тип",
        type: "select",
        options: [
          { value: "STRATEGIC", label: "Стратегическая" },
          { value: "CLIENT", label: "Клиентское обязательство" },
          { value: "ADMIN", label: "Админ" },
        ],
      },
      { name: "status", label: "Статус", type: "select", options: TASK_STATUSES },
      { name: "dueDate", label: "Срок", type: "date" },
      { name: "postponeReason", label: "Причина переноса", type: "text", virtual: true, help: "Обязательна, если срок сдвигается позже" },
      { name: "estimateMinutes", label: "Оценка, мин", type: "int" },
      { name: "dependsOn", label: "Зависит от", type: "refmulti", ref: "task", wide: true },
      { name: "trigger", label: "Запускается по событию", type: "text", wide: true },
      { name: "evidence", label: "Результат / ссылка (для Done)", type: "text", wide: true },
      { name: "blockedReason", label: "Причина блокировки", type: "text", wide: true },
      { name: "nextAction", label: "Следующее действие", type: "text", wide: true },
    ],
  },
  timeLog: {
    model: "timeLog",
    label: "Время",
    fields: [
      { name: "taskId", label: "Задача", type: "ref", ref: "task" },
      { name: "date", label: "Дата", type: "date", required: true },
      { name: "minutes", label: "Минуты", type: "int", required: true },
      { name: "billable", label: "Оплачиваемое", type: "bool" },
      { name: "category", label: "Категория", type: "text", help: "client, sales, brand, product, admin" },
      { name: "note", label: "Заметка", type: "text" },
    ],
  },
  experiment: {
    model: "experiment",
    label: "Эксперимент",
    fields: [
      { name: "title", label: "Название", type: "text", required: true, wide: true },
      { name: "hypothesis", label: "Гипотеза", type: "textarea", required: true, wide: true },
      { name: "metric", label: "Метрика", type: "text", required: true },
      { name: "threshold", label: "Пороги решения", type: "textarea", wide: true },
      { name: "sample", label: "Выборка", type: "text" },
      { name: "budgetCents", label: "Бюджет, €", type: "money" },
      { name: "priceCents", label: "Цена, €", type: "money" },
      { name: "deadline", label: "Дедлайн", type: "date" },
      { name: "visitors", label: "Уникальные посетители", type: "int" },
      { name: "purchases", label: "Покупки", type: "int" },
      { name: "refunds", label: "Возвраты", type: "int" },
      {
        name: "decision",
        label: "Решение",
        type: "select",
        options: [
          { value: "go", label: "Go" },
          { value: "extend", label: "Доп. тест" },
          { value: "revise", label: "Пересмотреть" },
          { value: "no-go", label: "No-go" },
        ],
      },
      { name: "evidence", label: "Доказательства", type: "textarea", wide: true },
    ],
  },
  content: {
    model: "content",
    label: "Публикация",
    fields: [
      { name: "topic", label: "Тема", type: "text", required: true, wide: true },
      {
        name: "format",
        label: "Формат",
        type: "select",
        required: true,
        options: ["story", "reel", "post", "carousel", "linkedin"].map((v) => ({ value: v, label: v })),
      },
      {
        name: "pillar",
        label: "Рубрика",
        type: "select",
        options: [
          { value: "lifestyle", label: "Lifestyle" },
          { value: "expertise", label: "Expertise" },
          { value: "commercial", label: "Commercial" },
        ],
      },
      {
        name: "audience",
        label: "Аудитория",
        type: "select",
        options: [
          { value: "founder", label: "Founder" },
          { value: "creator", label: "Creator" },
          { value: "both", label: "Both" },
        ],
      },
      { name: "cta", label: "CTA", type: "text" },
      { name: "date", label: "Дата", type: "date" },
      {
        name: "status",
        label: "Статус",
        type: "select",
        options: [
          { value: "idea", label: "Идея" },
          { value: "planned", label: "Запланировано" },
          { value: "published", label: "Опубликовано" },
        ],
      },
      { name: "link", label: "Ссылка", type: "text", wide: true },
      { name: "reach", label: "Охват", type: "int" },
      { name: "saves", label: "Сохранения", type: "int" },
      { name: "shares", label: "Репосты", type: "int" },
      { name: "clicks", label: "Переходы", type: "int" },
      { name: "inquiries", label: "Запросы", type: "int" },
    ],
  },
  partnership: {
    model: "partnership",
    label: "Партнёрство",
    fields: [
      { name: "brand", label: "Бренд", type: "text", required: true },
      { name: "contactId", label: "Контакт", type: "ref", ref: "contact" },
      { name: "dealId", label: "Сделка", type: "ref", ref: "deal" },
      { name: "format", label: "Формат", type: "text", help: "Stories, Reel, UGC, бартер…" },
      { name: "cashFeeCents", label: "Гонорар, €", type: "money", help: "Пусто = неизвестно" },
      { name: "giftedValueCents", label: "Стоимость бартера, €", type: "money", help: "Не выручка" },
      { name: "usageRights", label: "Права использования", type: "text" },
      { name: "exclusivity", label: "Эксклюзивность", type: "text" },
      { name: "deadline", label: "Дедлайн", type: "date" },
      { name: "disclosure", label: "Маркировка рекламы", type: "text" },
      {
        name: "status",
        label: "Статус",
        type: "select",
        options: [
          { value: "inbound", label: "Входящее" },
          { value: "negotiating", label: "Переговоры" },
          { value: "agreed", label: "Согласовано" },
          { value: "delivered", label: "Опубликовано" },
          { value: "paid", label: "Оплачено" },
          { value: "declined", label: "Отказ" },
        ],
      },
      { name: "notes", label: "Заметки", type: "textarea", wide: true },
    ],
  },
  monthlyTarget: {
    model: "monthlyTarget",
    label: "Цель месяца",
    fields: [
      { name: "month", label: "Месяц (YYYY-MM)", type: "text", required: true },
      { name: "targetCents", label: "Цель, €", type: "money", required: true },
      { name: "note", label: "Заметка", type: "text" },
    ],
  },
  kpiTarget: {
    model: "kpiTarget",
    label: "KPI",
    fields: [
      { name: "metric", label: "Метрика", type: "text", required: true },
      { name: "month", label: "Месяц (YYYY-MM)", type: "text", required: true },
      { name: "target", label: "Цель", type: "text", required: true },
    ],
  },
  parameter: {
    model: "parameter",
    label: "Допущение",
    fields: [
      { name: "value", label: "Значение", type: "float", help: "Для ставок — доля: 0.26 = 26%. Пусто = неизвестно" },
      { name: "status", label: "Статус", type: "select", options: PARAM_STATUSES },
      { name: "note", label: "Источник / комментарий", type: "text", wide: true },
    ],
  },
} satisfies Record<string, { model: string; label: string; fields: FieldSpec[] }>;

export type EntityName = keyof typeof ENTITIES;

export function isEntity(name: string): name is EntityName {
  return Object.prototype.hasOwnProperty.call(ENTITIES, name);
}

export function getFields(entity: EntityName): FieldSpec[] {
  return ENTITIES[entity].fields as FieldSpec[];
}

// ---------- Разбор значений формы ----------

export function parseNumber(raw: string): number | null {
  const s = raw.replace(/\s/g, "").replace(/ /g, "").replace(",", ".").replace("€", "").replace("%", "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export function parseField(spec: FieldSpec, form: FormData): { value: unknown; error?: string } {
  if (spec.type === "refmulti") {
    return { value: form.getAll(spec.name).map(String).filter(Boolean) };
  }
  if (spec.type === "bool") return { value: form.get(spec.name) === "on" };
  const raw = String(form.get(spec.name) ?? "").trim();
  if (raw === "") {
    if (spec.required) return { value: null, error: `Заполните поле «${spec.label}»` };
    return { value: null };
  }
  switch (spec.type) {
    case "money": {
      const n = parseNumber(raw);
      if (n == null || Number.isNaN(n)) return { value: null, error: `«${spec.label}»: введите число` };
      return { value: Math.round(n * 100) };
    }
    case "int": {
      const n = parseNumber(raw);
      if (n == null || Number.isNaN(n)) return { value: null, error: `«${spec.label}»: введите целое число` };
      return { value: Math.round(n) };
    }
    case "float": {
      const n = parseNumber(raw);
      if (n == null || Number.isNaN(n)) return { value: null, error: `«${spec.label}»: введите число` };
      return { value: n };
    }
    case "prob": {
      const n = parseNumber(raw);
      if (n == null || Number.isNaN(n) || n < 0 || n > 100) return { value: null, error: `«${spec.label}»: от 0 до 100` };
      return { value: n / 100 };
    }
    case "date": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { value: null, error: `«${spec.label}»: неверная дата` };
      return { value: new Date(`${raw}T00:00:00Z`) };
    }
    case "select": {
      if (spec.options && !spec.options.some((o) => o.value === raw)) return { value: null, error: `«${spec.label}»: неверное значение` };
      return { value: raw };
    }
    default:
      return { value: raw };
  }
}

/** Значение из записи БД → строка для defaultValue в форме. */
export function toInputValue(spec: FieldSpec, v: unknown): string {
  if (v == null) return "";
  switch (spec.type) {
    case "money":
      return String((v as number) / 100);
    case "prob":
      return String(Math.round((v as number) * 1000) / 10);
    case "date":
      return v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
    default:
      return String(v);
  }
}
