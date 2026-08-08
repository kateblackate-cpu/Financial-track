export type ProjectStatus = "PENDING" | "PAID" | "OVERDUE";

export interface ProjectData {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  amount: number;
  currency: string;
  paymentDate: Date | null;
  status: ProjectStatus;
  hoursSpent: number;
}

export interface ExpenseData {
  id: string;
  name: string;
  amount: number;
  currency: string;
  recurring: boolean;
  date: Date;
}

export interface DividendData {
  id: string;
  amount: number;
  currency: string;
  date: Date;
}

export interface BasketPercentages {
  life: number;
  cushion: number;
  invest: number;
  development: number;
  free: number;
}

export interface SettingsData {
  baseCurrency: string;
  exchangeRates: Record<string, number>;
  taxRatePercent: number;
  salaryAmount: number;
  cushionGoalMonths: number;
  baskets: BasketPercentages;
}
