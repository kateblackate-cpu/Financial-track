// Начальные данные K+ Business OS.
// Источники: Kplus_Business_OS_Spec.md (ТЗ v1.0) и Kplus_Financial_Forecast_2027 (лист Inputs / Pipeline / Forecast).
// Ничего не выдумываем: неизвестные суммы — null, допущения помечены статусом.
import type { PrismaClient, ParamStatus, Readiness, TaskStatus } from "@prisma/client";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const eur = (n: number) => Math.round(n * 100);

type P = [key: string, label: string, value: number | null, unit: string, status: ParamStatus, note: string | null, group: string];

export const PARAMETERS: P[] = [
  // Финансы
  ["personal_cost", "Личные обязательные расходы / мес.", 1400, "eur", "CONFIRMED", "Сообщено владельцем", "finance"],
  ["business_cost", "Бизнес-расходы / мес.", 200, "eur", "ASSUMPTION", "ChatGPT, Claude, Figma, Adobe, домен — заменить фактом", "finance"],
  ["social_rate", "Социальные отчисления (URSSAF)", 0.26, "ratio", "ASSUMPTION", "Гипотеза; уточнить режим URSSAF", "finance"],
  ["income_tax_rate", "Резерв под подоходный налог (IR)", null, "ratio", "ASSUMPTION", "Не рассчитан; заполнить после уточнения с бухгалтером", "finance"],
  ["bank_balance", "Текущий остаток на счёте", null, "eur", "CONFIRMED", "Неизвестен. Не подменять нулём — внесите фактический остаток", "finance"],
  ["starting_reserve", "Начальный свободный резерв", 0, "eur", "CONFIRMED", "Подтверждено владельцем", "finance"],
  ["historical_revenue", "Историческая выручка / мес. (2026)", 1500, "eur", "ESTIMATE", "Середина диапазона €1000–2000; оценка, не помесячный факт", "finance"],
  ["revenue_target_min", "Цель выручки / мес. — минимум", 5000, "eur", "TARGET", "Цель до налогов, не прогноз", "targets"],
  ["revenue_target_max", "Цель выручки / мес. — максимум", 6000, "eur", "TARGET", "Цель до налогов, не прогноз", "targets"],
  ["net_target_min", "Желаемый чистый доход — минимум", 3000, "eur", "TARGET", null, "targets"],
  ["net_target_max", "Желаемый чистый доход — максимум", 5000, "eur", "TARGET", null, "targets"],
  ["annual_target", "Рабочий годовой ориентир", 65000, "eur", "TARGET", "Коммерческий план, не прогноз", "targets"],
  ["reserve_target_1", "Цель резерва — 1 месяц личных расходов", 1400, "eur", "TARGET", null, "targets"],
  ["reserve_target_2", "Цель резерва — 3 месяца", 4200, "eur", "TARGET", null, "targets"],
  ["reserve_target_3", "Цель резерва — 6 месяцев", 8400, "eur", "TARGET", null, "targets"],
  // Вероятности
  ["prob_early", "Вероятность: ранняя стадия", 0.15, "ratio", "ASSUMPTION", "Редактируемая гипотеза", "probability"],
  ["prob_proposal", "Вероятность: предложение", 0.4, "ratio", "ASSUMPTION", "Редактируемая гипотеза", "probability"],
  ["prob_final", "Вероятность: финальные переговоры", 0.75, "ratio", "ASSUMPTION", "Редактируемая гипотеза", "probability"],
  // Ёмкость
  ["weekly_hours", "Рабочие часы / нед.", 35, "hours", "ASSUMPTION", "Плановое допущение", "capacity"],
  ["vacation_weeks", "Отпуск / год", 4, "weeks", "CONFIRMED", "Подтверждено владельцем", "capacity"],
  ["hours_client", "Часы: клиентские", 17, "hours", "ASSUMPTION", null, "capacity"],
  ["hours_sales", "Часы: продажи / партнёрства", 7, "hours", "ASSUMPTION", null, "capacity"],
  ["hours_brand", "Часы: личный бренд", 5, "hours", "ASSUMPTION", null, "capacity"],
  ["hours_product", "Часы: Product Lab", 4, "hours", "ASSUMPTION", null, "capacity"],
  ["hours_admin", "Часы: финансы / админ", 2, "hours", "ASSUMPTION", null, "capacity"],
  ["workload_min", "Фактическая загрузка — минимум", 20, "hours", "ESTIMATE", "Оценка 20–40+ ч/нед.", "capacity"],
  ["workload_max", "Фактическая загрузка — максимум", 40, "hours", "ESTIMATE", null, "capacity"],
  // Аудитория
  ["ig_followers", "Instagram: подписчики", 2300, "count", "CONFIRMED", null, "audience"],
  ["ig_reach_total", "Instagram: общий охват", 60000, "count", "ESTIMATE", "Период неизвестен", "audience"],
  ["stories_min", "Stories: просмотры — минимум", 100, "count", "CONFIRMED", null, "audience"],
  ["stories_max", "Stories: просмотры — максимум", 200, "count", "CONFIRMED", null, "audience"],
  ["barter_requests", "Входящие коллаборации (бартер)", 3, "count", "CONFIRMED", "Не денежная выручка", "audience"],
  ["new_clients_2026", "Новые клиенты 2026", 10, "count", "ESTIMATE", "До 10; преимущественно рекомендации", "audience"],
];

// Лист Forecast, колонка «Цель €» (2027).
export const MONTHLY_TARGETS: Record<string, number> = {
  "2027-01": 3000, "2027-02": 4000, "2027-03": 5000, "2027-04": 5000, "2027-05": 5500, "2027-06": 6000,
  "2027-07": 6000, "2027-08": 5000, "2027-09": 6000, "2027-10": 6500, "2027-11": 6500, "2027-12": 6500,
};

// ТЗ §8: KPI (цель, не прогноз).
export const KPI_TARGETS: [string, string, string, string][] = [
  ["Квалифицированные запросы", "3", "4", "6"],
  ["Новые оплачиваемые проекты", "1", "1–2", "2"],
  ["Новые регулярные контракты (накопительно)", "0–1", "1", "2"],
  ["Digital продажи", "тест", "10", "20"],
  ["Оплачиваемые коллаборации", "0–1", "1", "1"],
  ["Новые релевантные контакты", "10", "10", "10"],
  ["Профессиональные кейсы", "2", "1", "1"],
];

type S = [name: string, category: string, min: number | null, max: number | null, priceNote: string | null, scope: string, nextStep: string, readiness: Readiness];

export const SERVICES: S[] = [
  ["Private Consultation", "Consulting", 250, 350, null, "60–75 мин + краткий итог", "Открыть бронирование", "DRAFT"],
  ["Brand Diagnostic", "Consulting", 650, 950, null, "10–15 слайдов, приоритеты", "Сделать шаблон", "DRAFT"],
  ["Strategic Brand Audit", "Strategy", 1500, 2500, null, "Глубокий анализ + 90-дневная карта", "По запросу", "IDEA"],
  ["Strategy & Direction Sprint", "Strategy", 2500, 4000, null, "Позиционирование, visual direction, founder image; не SMM", "Оформить оффер", "IDEA"],
  ["Brand Identity / Studio", "Studio", 4000, 15000, "€4000–15000+", "Стратегия, айдентика, digital, комплексные проекты", "Обновить кейсы", "LIVE"],
  ["Creative Advisory", "Advisory", 1500, 3000, "€1500–3000 / мес.", "Регулярные решения и ревью, 3 месяца; без безлимитного дизайна", "One-pager (план B)", "IDEA"],
  ["Fractional Creative Director", "Advisory", 3500, 6000, "€3500–6000+ / мес.", "Управление креативным направлением и командой", "По запросу", "IDEA"],
  ["AI Campaign Pilot", "AI", 750, 1200, null, "Концепция + 3 изображения", "Service page (план D)", "IDEA"],
  ["AI Editorial Campaign", "AI", 1800, 3000, null, "Концепция + 6–8 изображений", "Service page (план D)", "IDEA"],
  ["AI Campaign System", "AI", 3500, 6000, "€3500–6000+", "10–15 изображений и адаптации", "Service page (план D)", "IDEA"],
  ["AI Motion / Hybrid", "AI", null, null, "Индивидуально", "Видео, реальный продукт в AI-среде", "По запросу", "IDEA"],
  ["Brand Clarity Workbook", "Digital", 29, 39, "€29 предзаказ / €39", "Самостоятельная диагностика; первый MVP", "Тест предзаказа (план E)", "IDEA"],
  ["Другие digital products", "Digital", 29, 89, null, "Founder checklist, audit framework, personal brand workbook, brief toolkit", "Backlog — не начинать до решения по первому", "BACKLOG"],
];

type G = { key: string; title: string; metric: string; baseline: string; target: string; deadline: string; direction: string; notes?: string };

export const GOALS: G[] = [
  { key: "revenue", title: "Стабильная выручка €5000–6000 в месяц", metric: "Средняя месячная выручка (факт, без VAT)", baseline: "€1000–2000 (оценка 2026)", target: "€5000–6000 / мес.; Q1 ориентир €2500–4000", deadline: "2027-12-31", direction: "finance", notes: "Квартальные ориентиры: Q1 €2500–4000; Q2 €4000–6000; Q3 €5000–7000; Q4 €6000–9000. Цель, не прогноз." },
  { key: "recurring", title: "Регулярные контракты", metric: "Новые регулярные контракты (накопительно)", baseline: "Atlas Art €800/мес., продление не подтверждено", target: "2 к концу марта 2027", deadline: "2027-03-31", direction: "sales" },
  { key: "reserve", title: "Финансовая подушка", metric: "Резерв по фактическим переводам", baseline: "€0", target: "€1400 → €4200 → €8400", deadline: "2027-12-31", direction: "finance", notes: "Отдельно налоговый и бизнес-резерв." },
  { key: "product", title: "Масштабируемый digital-продукт", metric: "Решение go/no-go по Brand Clarity Workbook", baseline: "Нет продукта", target: "Решение до 31 января; ≥10 предзаказов для go", deadline: "2027-01-31", direction: "product" },
  { key: "visibility", title: "Репутация и входящие запросы", metric: "Квалифицированные запросы / мес.", baseline: "Не измерялось", target: "3 → 4 → 6 (янв–мар)", deadline: "2027-03-31", direction: "visibility" },
  { key: "partnerships", title: "Первая оплаченная коллаборация", metric: "Оплачиваемые коллаборации", baseline: "3 входящих, бартер", target: "1 оплаченная в Q1", deadline: "2027-03-31", direction: "partnerships" },
];

type T = { c: string; t: string; r: string; due: string | null; est: number | null; deps?: string[]; trigger?: string };
type I = { code: string; goal: string; title: string; period: string; priority: number; success: string; hours: number | null; notes?: string; tasks: T[] };

export const INITIATIVES: I[] = [
  {
    code: "A", goal: "revenue", title: "Cash Flow: существующие возможности", period: "14–20 декабря", priority: 1, hours: 5.5,
    success: "Aēstec next step, Atlas scope, 30-дневный бюджет",
    tasks: [
      { c: "A1", t: "Aēstec: открыть текущую переписку и выписать согласованный scope, вопросы и бюджет", r: "Карточка сделки", due: "2026-12-15", est: 30 },
      { c: "A2", t: "Сформировать две версии предложения для Aēstec в диапазоне €1500–3000 с исключениями и этапами", r: "PDF", due: "2026-12-16", est: 60, deps: ["A1"] },
      { c: "A3", t: "Проверить, что предложение не дублирует отправленное; отправить или уточнить статус", r: "Запись контакта", due: "2026-12-16", est: 15, deps: ["A2"] },
      { c: "A4", t: "Назначить follow-up через 3–5 рабочих дней при отсутствии ответа", r: "Дата в CRM", due: "2026-12-17", est: 5, deps: ["A3"] },
      { c: "A5", t: "Aēstec: зафиксировать scope, договор, предоплату и сроки", r: "График платежей", due: null, est: 45, deps: ["A3"], trigger: "При согласии Aēstec" },
      { c: "A6", t: "Atlas Art: посчитать часы и фактическую ставку по €800, уточнить ожидаемые задачи января", r: "Расчёт", due: "2026-12-15", est: 30 },
      { c: "A7", t: "Подготовить вариант регулярного scope Atlas Art с лимитом часов и отдельным AI upsell", r: "Предложение", due: "2026-12-18", est: 60, deps: ["A6"] },
      { c: "A8", t: "Helios: проверить незакрытые задачи и счета; не создавать искусственный ретейнер", r: "Обновлённая карточка", due: "2026-12-17", est: 20 },
      { c: "A9", t: "Внести реальные счета, остаток денег и обязательные платежи следующих 30 дней", r: "Cash flow", due: "2026-12-15", est: 45 },
    ],
  },
  {
    code: "B", goal: "recurring", title: "Creative Advisory: новый регулярный контракт", period: "Январь", priority: 2, hours: 8.5,
    success: "Квалифицированные обращения на advisory; договор с предоплатой",
    tasks: [
      { c: "B1", t: "Выбрать один профиль: founder premium beauty/wellness/lifestyle с действующим бизнесом и командой", r: "ICP на полстраницы", due: "2027-01-05", est: 30 },
      { c: "B2", t: "Сформулировать три проблемы, которые решает advisory, и результаты первых 90 дней", r: "Оффер", due: "2027-01-06", est: 45, deps: ["B1"] },
      { c: "B3", t: "Определить пакеты €1500 и €2500, лимиты встреч/часов, exclusions и предоплату", r: "One-pager", due: "2027-01-07", est: 60, deps: ["B2"] },
      { c: "B4", t: "Выбрать два релевантных кейса и оформить доказательства с разрешением клиента", r: "Ссылки", due: "2027-01-13", est: 90, deps: ["B1"] },
      { c: "B5", t: "Добавить CTA на сайт и в профиль; подготовить форму с бюджетом, задачей, сроком", r: "Работающий вход", due: "2027-01-09", est: 60, deps: ["B3"] },
      { c: "B6", t: "Выбрать 5 знакомых подрядчиков/бывших клиентов, которые могут рекомендовать founder", r: "Список в CRM", due: "2027-01-08", est: 30, deps: ["B1"] },
      { c: "B7", t: "Написать персональные сообщения с профилем клиента и ссылкой на оффер; не массовая рассылка", r: "До 5 отправленных контактов", due: "2027-01-10", est: 45, deps: ["B3", "B6"] },
      { c: "B8", t: "Опубликовать кейс и экспертный пост с CTA; отметить источник каждого запроса", r: "2 публикации", due: "2027-01-16", est: 120, deps: ["B4", "B5"] },
      { c: "B9", t: "При запросе: квалификация → 20-мин call → предложение за 2 рабочих дня → follow-up → договор → предоплата", r: "Сделка в CRM", due: null, est: null, deps: ["B5"], trigger: "При входящем запросе на advisory" },
      { c: "B10", t: "Проверить, есть ли квалифицированные обращения; если нет — пересмотреть аудиторию/дистрибуцию, а не дизайн PDF", r: "Решение", due: "2027-01-24", est: 30, deps: ["B7"] },
    ],
  },
  {
    code: "C", goal: "revenue", title: "Consulting & Diagnostic", period: "Декабрь–январь", priority: 2, hours: 6,
    success: "Консультация продаётся онлайн; diagnostic-шаблон готов",
    tasks: [
      { c: "C1", t: "Написать описание консультации: кому подходит/не подходит, результат и цену €250", r: "Карточка услуги", due: "2026-12-22", est: 30 },
      { c: "C2", t: "Настроить форму, календарь и оплату; проверить тестовое бронирование", r: "Рабочий путь клиента", due: "2026-12-29", est: 90, deps: ["C1"] },
      { c: "C3", t: "Создать 5-блочную анкету: Clarity, Perception, Distinction, Coherence, Experience", r: "Шаблон", due: "2026-12-23", est: 45 },
      { c: "C4", t: "Создать шаблон итогов консультации и 10–15-слайдовый diagnostic", r: "Файлы", due: "2027-01-15", est: 120, deps: ["C3"] },
      { c: "C5", t: "Опубликовать один пример проблемы и CTA на консультацию", r: "Публикация", due: "2027-01-12", est: 45, deps: ["C2"] },
      { c: "C6", t: "После первых трёх продаж сравнить часы, обратную связь и эффективную ставку", r: "Решение по цене", due: null, est: 30, deps: ["C2"], trigger: "После первых трёх продаж консультации" },
    ],
  },
  {
    code: "D", goal: "revenue", title: "AI Campaigns", period: "Январь", priority: 3, hours: 5,
    success: "2 оформленных кейса, service page, первый пилот",
    tasks: [
      { c: "D1", t: "Выбрать 2 кейса (например, Atlas Art при разрешении); отделить реальные работы от spec work", r: "Список", due: "2027-01-11", est: 20 },
      { c: "D2", t: "Оформить brief, concept, процесс, финалы, ограничения и результат без выдуманных метрик", r: "2 кейса", due: "2027-01-14", est: 120, deps: ["D1"] },
      { c: "D3", t: "Создать пакеты Pilot/Editorial/System с итерациями, форматами, правами и сроками", r: "Service page", due: "2027-01-15", est: 60, deps: ["D2"] },
      { c: "D4", t: "Подготовить пример upsell после брендинга и сезонной кампании для действующего клиента", r: "2 шаблона", due: "2027-01-16", est: 30, deps: ["D3"] },
      { c: "D5", t: "Опубликовать один AI-кейс в Instagram и адаптировать в LinkedIn", r: "2 публикации", due: "2027-01-17", est: 60, deps: ["D2"] },
      { c: "D6", t: "При запросе уточнить исходники, точность продукта, использование, бюджет; согласовать пилот и оплату", r: "Сделка", due: null, est: null, deps: ["D3"], trigger: "При входящем запросе на AI-кампанию" },
      { c: "D7", t: "После первой кампании измерить часы генерации, ретуши, правок и маржу", r: "Обновлённая цена", due: null, est: null, deps: ["D6"], trigger: "После первой AI-кампании" },
    ],
  },
  {
    code: "E", goal: "product", title: "Digital Product Lab: Brand Clarity Workbook", period: "Январь–февраль", priority: 5, hours: 20,
    success: "Решение go/no-go по данным предзаказа",
    notes: "Лимит 15–20 часов на MVP; €50–100 бюджета только при свободных деньгах. Не начинать второй продукт до решения по первому.",
    tasks: [
      { c: "E1", t: "Сформулировать одну проблему founders и обещание результата", r: "Hypothesis", due: "2026-12-30", est: 30 },
      { c: "E2", t: "Провести 5 коротких разговоров с целевой аудиторией; записать их формулировки", r: "5 заметок", due: "2027-01-09", est: 90, deps: ["E1"] },
      { c: "E3", t: "Создать оглавление из 5 блоков и 2 демонстрационные страницы", r: "Preview", due: "2027-01-16", est: 120, deps: ["E2"] },
      { c: "E4", t: "Создать страницу с ценой €29, датой доставки и условиями возврата; настроить аналитику и тест оплаты", r: "Landing", due: "2027-01-19", est: 120, deps: ["E3"] },
      { c: "E5", t: "Запустить 7-дневный тест через релевантные Stories, пост, личные контакты с согласием", r: "Визиты и предзаказы", due: "2027-01-27", est: 90, deps: ["E4"] },
      { c: "E6", t: "Зафиксировать посетителей, покупки, возвраты и вопросы; принять go/no-go по порогам", r: "Решение go/no-go", due: "2027-01-30", est: 30, deps: ["E5"] },
      { c: "E7", t: "При go: написать задания, сверстать 15–20 страниц, проверить на 2–3 тестировщиках", r: "PDF", due: "2027-02-13", est: 420, deps: ["E6"], trigger: "Только при решении go (при no-go — возвраты/доставка по условиям предзаказа)" },
      { c: "E8", t: "Настроить автоматическую доставку, чек, письмо с инструкцией, follow-up с консультацией", r: "Тестовая покупка", due: "2027-02-17", est: 90, deps: ["E7"] },
      { c: "E9", t: "Запустить по €39; еженедельно измерять продажи, конверсию, возвраты и поддержку", r: "Отчёт", due: "2027-02-20", est: 30, deps: ["E8"] },
      { c: "E10", t: "После 4 недель решить: улучшать продукт, дистрибуцию или остановить", r: "Решение", due: "2027-03-20", est: 30, deps: ["E9"] },
    ],
  },
  {
    code: "F", goal: "visibility", title: "Visibility & Reputation", period: "Еженедельно", priority: 4, hours: 5,
    success: "Еженедельный цикл: 1 экспертный + 1 editorial материал; метрики и запросы записаны",
    notes: "Редакционный ориентир 45% lifestyle, 35% expertise, 20% commercial — не строгая квота. Цикл повторяется: используйте «Повторить через неделю».",
    tasks: [
      { c: "F1", t: "Выбрать один инсайт из текущей работы и одну lifestyle-тему", r: "2 темы", due: "2027-01-05", est: 15 },
      { c: "F2", t: "Сделать один экспертный Reel/post с доказательством и CTA для founders", r: "Опубликованный материал", due: "2027-01-07", est: 90, deps: ["F1"] },
      { c: "F3", t: "Сделать один editorial/lifestyle материал для fashion/beauty/lifestyle", r: "Публикация", due: "2027-01-08", est: 90, deps: ["F1"] },
      { c: "F4", t: "Использовать Stories органично 3–5 дней, связать с существующим контент-планом", r: "Ссылки", due: "2027-01-09", est: 60 },
      { c: "F5", t: "Адаптировать экспертный материал в LinkedIn при наличии времени", r: "Пост", due: "2027-01-09", est: 30, deps: ["F2"] },
      { c: "F6", t: "Внести охваты, сохранения, переходы и реальные запросы через 7 дней", r: "Метрики", due: "2027-01-14", est: 15, deps: ["F2"] },
      { c: "F7", t: "Найти одно релевантное мероприятие или знакомство с founder/PR/brand manager; при ресурсе посетить и сделать follow-up", r: "Контакт", due: "2027-01-10", est: null },
    ],
  },
  {
    code: "G", goal: "partnerships", title: "Brand Partnerships", period: "Январь–март", priority: 3, hours: 5,
    success: "Первая оплаченная коллаборация в Q1",
    tasks: [
      { c: "G1", t: "Снять Insights за одинаковый период: география, reach, non-followers, median Reel reach, Stories", r: "Snapshot", due: "2027-01-19", est: 30 },
      { c: "G2", t: "Выбрать 3–5 сильных editorial работ и сформировать media kit на английском", r: "PDF", due: "2027-01-23", est: 120, deps: ["G1"] },
      { c: "G3", t: "Добавить отдельный контакт Brand partnerships в профиль/сайт", r: "Ссылка", due: "2027-01-20", est: 15 },
      { c: "G4", t: "Создать rate card: Stories €100–150, post €200–350, Reel €300–500, Reel+Stories €400–600, UGC €250–450, concept+production от €750", r: "Шаблон", due: "2027-01-21", est: 30 },
      { c: "G5", t: "Проверить три прежних входящих предложения; если актуальны — уточнить бюджет на оплачиваемый формат", r: "CRM", due: "2027-01-22", est: 30 },
      { c: "G6", t: "Выбрать 5 релевантных PR/brand contacts из реального окружения", r: "Список", due: "2027-02-05", est: 30 },
      { c: "G7", t: "При новом запросе выяснить deliverables, бюджет, usage, exclusivity, сроки, маркировку рекламы", r: "Карточка", due: null, est: 15, trigger: "При новом запросе от бренда" },
      { c: "G8", t: "Отправить предложение, согласовать договор и оплату; после публикации отправить отчёт", r: "Завершённая сделка", due: null, est: null, deps: ["G7"], trigger: "После квалификации запроса бренда" },
      { c: "G9", t: "Проверить цель Q1 (первая оплаченная коллаборация); при отсутствии спроса проверить UGC/creative production отдельно", r: "Решение", due: "2027-03-31", est: 30 },
    ],
  },
];

// Тройка недели 14–20 декабря: предложено по правилу приоритизации (cash risk → переговоры).
export const FIRST_WEEK_FOCUS = ["A1", "A6", "A9"];
export const FIRST_WEEK = "2026-12-14";

export async function seedInitialData(prisma: PrismaClient) {
  await prisma.$transaction(
    async (tx) => {
      for (const [i, [key, label, value, unit, status, note, group]] of PARAMETERS.entries()) {
        await tx.parameter.create({ data: { key, label, value, unit, status, note, group, sortOrder: i } });
      }
      for (const [month, v] of Object.entries(MONTHLY_TARGETS)) {
        await tx.monthlyTarget.create({ data: { month, targetCents: eur(v), note: "Лист Forecast: цель, не прогноз" } });
      }
      for (const [i, [metric, jan, feb, mar]] of KPI_TARGETS.entries()) {
        for (const [month, target] of [["2027-01", jan], ["2027-02", feb], ["2027-03", mar]]) {
          await tx.kpiTarget.create({ data: { metric, month, target, sortOrder: i } });
        }
      }

      const services: Record<string, string> = {};
      for (const [i, [name, category, min, max, priceNote, scope, nextStep, readiness]] of SERVICES.entries()) {
        const s = await tx.service.create({
          data: {
            name, category, scope, nextStep, readiness, priceNote, sortOrder: i,
            priceMinCents: min == null ? null : eur(min),
            priceMaxCents: max == null ? null : eur(max),
            exclusions: name === "Creative Advisory" ? "Безлимитный дизайн" : name === "Strategy & Direction Sprint" ? "SMM" : null,
          },
        });
        services[name] = s.id;
      }

      // Контакты — только названные владельцем.
      const atlas = await tx.contact.create({ data: { name: "Atlas Art", company: "Atlas Art", notes: "Текущий клиент, €800/мес. Продление не подтверждено." } });
      const aestec = await tx.contact.create({ data: { name: "Aēstec", company: "Aēstec", notes: "Разовый проект €1500–3000, переговоры." } });
      const helios = await tx.contact.create({ data: { name: "Helios", company: "Helios", notes: "Работа по запросу; сумма неизвестна. Не создавать искусственный ретейнер." } });
      const lestudio = await tx.contact.create({ data: { name: "Le Studio", company: "Le Studio", notes: "Проект завершён; не включать в прогноз." } });

      const atlasContract = await tx.contract.create({
        data: {
          title: "Atlas Art — текущая работа", contactId: atlas.id, amountCents: eur(800), recurring: true, periodMonths: 1,
          status: "ACTIVE", notes: "Активный; продление на 2027 не подтверждено. Платежи 2027 — в графике как неподтверждённые.",
        },
      });
      await tx.contract.create({ data: { title: "Le Studio", contactId: lestudio.id, status: "COMPLETED", notes: "Завершён, не входит в прогноз." } });
      await tx.project.create({ data: { title: "Atlas Art — текущая работа", contractId: atlasContract.id, contactId: atlas.id, status: "ACTIVE", notes: "Часы фиксируйте, чтобы посчитать фактическую ставку (задача A6)." } });

      const aestecDeal = await tx.deal.create({
        data: {
          title: "Aēstec — разовый проект", contactId: aestec.id, serviceId: services["Brand Identity / Studio"],
          amountMinCents: eur(1500), amountMaxCents: eur(3000), stage: "NEGOTIATION", probability: 0.5,
          nextAction: "Согласовать scope и оплату", nextDate: d("2026-12-16"),
          notes: "Вероятность 50% и месяц оплаты — условные допущения из Excel, не измеренные.",
        },
      });
      const atlasDeal = await tx.deal.create({
        data: {
          title: "Atlas Art — продление на Q1 2027", contactId: atlas.id, amountMinCents: eur(2400), amountMaxCents: eur(2400),
          stage: "QUALIFIED", probability: 0.5, nextAction: "Уточнить задачи января и регулярный scope", nextDate: d("2026-12-18"),
          notes: "Не создаёт гарантированных платежей до подтверждения.",
        },
      });
      await tx.deal.create({
        data: {
          title: "Helios — работа по запросу", contactId: helios.id, stage: "QUALIFIED", probability: null,
          nextAction: "Проверить незакрытые задачи и счета", nextDate: d("2026-12-17"), notes: "Сумма неизвестна.",
        },
      });

      // Лист Pipeline: каждая строка — отдельный платёж. Дата внутри месяца условная.
      for (const [m, label] of [["01", "январь"], ["02", "февраль"], ["03", "март"]]) {
        await tx.paymentSchedule.create({
          data: {
            label: `Atlas Art — ${label} 2027`, dealId: atlasDeal.id, date: d(`2027-${m}-15`), amountCents: eur(800),
            probability: 0.5, status: "EXPECTED", nextAction: `Уточнить ${label}`, notes: "Не подтверждено. Месяц и 50% — допущения.",
          },
        });
      }
      await tx.paymentSchedule.create({
        data: {
          label: "Aēstec — разовый проект", dealId: aestecDeal.id, date: d("2027-01-15"), amountCents: eur(2250),
          probability: 0.5, status: "EXPECTED", nextAction: "Согласовать scope и оплату", notes: "Середина €1500–3000; переговоры.",
        },
      });

      for (let i = 1; i <= 3; i++) {
        await tx.partnership.create({
          data: {
            brand: `Входящее предложение ${i} (бренд уточнить)`, format: "Бартер", status: "inbound",
            notes: "Бартер — не денежная выручка. Проверить актуальность и бюджет на оплачиваемый формат (задача G5).",
          },
        });
      }

      await tx.experiment.create({
        data: {
          title: "Brand Clarity Workbook — тест предзаказа",
          hypothesis: "Founders готовы оплатить предзаказ самостоятельной диагностики бренда за €29",
          metric: "Предзаказы / уникальные посетители страницы за 7 дней",
          threshold: "<100 визитов — тест недостаточен; 0–2 покупки — пересмотреть; 3–9 — доп. тест; ≥10 — предварительный go (пороги гипотетические)",
          sample: "≥100 уникальных посетителей",
          budgetCents: eur(100), priceCents: eur(29), deadline: d("2027-01-30"),
        },
      });

      const goals: Record<string, string> = {};
      for (const [i, g] of GOALS.entries()) {
        const row = await tx.goal.create({
          data: { title: g.title, metric: g.metric, baseline: g.baseline, target: g.target, deadline: d(g.deadline), direction: g.direction, notes: g.notes, sortOrder: i },
        });
        goals[g.key] = row.id;
      }

      const taskIds: Record<string, string> = {};
      for (const ini of INITIATIVES) {
        const row = await tx.initiative.create({
          data: {
            code: ini.code, goalId: goals[ini.goal], title: ini.title, period: ini.period, priority: ini.priority,
            successCriterion: ini.success, hoursBudget: ini.hours, notes: ini.notes,
          },
        });
        for (const [i, t] of ini.tasks.entries()) {
          const status: TaskStatus = !t.deps?.length && !t.trigger ? "READY" : "BACKLOG";
          const created = await tx.task.create({
            data: {
              code: t.c, initiativeId: row.id, title: t.t, result: t.r, dueDate: t.due ? d(t.due) : null,
              estimateMinutes: t.est, status, trigger: t.trigger, sortOrder: i,
              focusWeek: FIRST_WEEK_FOCUS.includes(t.c) ? d(FIRST_WEEK) : null,
              dependsOn: t.deps?.length ? { connect: t.deps.map((c) => ({ id: taskIds[c] })) } : undefined,
            },
          });
          taskIds[t.c] = created.id;
        }
      }

      await tx.appMeta.upsert({ where: { id: 1 }, create: { id: 1, seededAt: new Date() }, update: { seededAt: new Date() } });
    },
    { timeout: 60000 },
  );
}

export async function wipeAllData(prisma: PrismaClient) {
  await prisma.$transaction([
    prisma.$executeRawUnsafe('DELETE FROM "_TaskDeps"'),
    prisma.timeLog.deleteMany(),
    prisma.task.deleteMany(),
    prisma.initiative.deleteMany(),
    prisma.goal.deleteMany(),
    prisma.transaction.deleteMany(),
    prisma.invoice.deleteMany(),
    prisma.paymentSchedule.deleteMany(),
    prisma.partnership.deleteMany(),
    prisma.project.deleteMany(),
    prisma.contract.deleteMany(),
    prisma.deal.deleteMany(),
    prisma.contact.deleteMany(),
    prisma.service.deleteMany(),
    prisma.experiment.deleteMany(),
    prisma.content.deleteMany(),
    prisma.weeklyReview.deleteMany(),
    prisma.plannedExpense.deleteMany(),
    prisma.kpiTarget.deleteMany(),
    prisma.monthlyTarget.deleteMany(),
    prisma.parameter.deleteMany(),
    prisma.appMeta.deleteMany(),
  ]);
}
