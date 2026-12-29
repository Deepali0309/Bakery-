import type { Timestamp } from 'firebase/firestore';

export type EntryType = 'income' | 'expense';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD';
export type PaymentMethod = 'Cash' | 'Card' | 'Bank Transfer' | 'Online Order' | 'Check';
export type RecurringFrequency = 'Weekly' | 'Biweekly' | 'Monthly';
export type PeriodFilter = 'month' | '30d' | 'quarter' | 'year' | 'all';
export type NavTab = 'overview' | 'transactions' | 'categories' | 'recurring';

// Mirrored verbatim from firebase-blueprint.json
export const FIELD_LIMITS = {
  bakeryName: { min: 1, max: 80 },
  description: { min: 1, max: 120 },
  category: { min: 1, max: 50 },
  reference: { min: 0, max: 40 },
  notes: { min: 0, max: 300 },
  recurringTitle: { min: 1, max: 80 },
  amount: { min: 0.01, max: 10000000 },
  monthlyProfitTarget: { min: 0, max: 10000000 },
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  idPattern: /^[a-zA-Z0-9_\-]+$/,
} as const;

export const CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'USD', label: 'US Dollar ($)', symbol: '$' },
  { code: 'EUR', label: 'Euro (€)', symbol: '€' },
  { code: 'GBP', label: 'British Pound (£)', symbol: '£' },
  { code: 'INR', label: 'Indian Rupee (₹)', symbol: '₹' },
  { code: 'CAD', label: 'Canadian Dollar (CA$)', symbol: 'CA$' },
  { code: 'AUD', label: 'Australian Dollar (A$)', symbol: 'A$' },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Card',
  'Cash',
  'Bank Transfer',
  'Online Order',
  'Check',
];

export const RECURRING_FREQUENCIES: RecurringFrequency[] = [
  'Weekly',
  'Biweekly',
  'Monthly',
];

export const INCOME_CATEGORIES: string[] = [
  'Counter Sales',
  'Custom Cakes',
  'Wholesale Orders',
  'Farmers Market',
  'Catering & Events',
  'Coffee & Beverages',
  'Online Pre-Orders',
  'Other Income',
];

export const EXPENSE_CATEGORIES: string[] = [
  'Ingredients & Flour',
  'Dairy & Eggs',
  'Staff Wages',
  'Rent & Lease',
  'Utilities & Gas',
  'Packaging & Boxes',
  'Equipment & Maintenance',
  'Delivery & Fuel',
  'Marketing & Signage',
  'Licenses & Insurance',
  'Other Expense',
];

export interface BakeryProfile {
  ownerId: string;
  bakeryName: string;
  currency: CurrencyCode;
  monthlyProfitTarget: number;
  sampleDataSeeded: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: EntryType;
  amount: number;
  date: string;
  description: string;
  category: string;
  paymentMethod: PaymentMethod;
  reference: string;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TransactionInput {
  type: EntryType;
  amount: number;
  date: string;
  description: string;
  category: string;
  paymentMethod: PaymentMethod;
  reference: string;
  notes: string;
}

export interface CategoryBudgetRecord {
  id: string;
  ownerId: string;
  category: string;
  type: EntryType;
  monthlyLimit: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RecurringItemRecord {
  id: string;
  ownerId: string;
  title: string;
  type: EntryType;
  amount: number;
  category: string;
  paymentMethod: PaymentMethod;
  frequency: RecurringFrequency;
  nextDueDate: string;
  active: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RecurringItemInput {
  title: string;
  type: EntryType;
  amount: number;
  category: string;
  paymentMethod: PaymentMethod;
  frequency: RecurringFrequency;
  nextDueDate: string;
  active: boolean;
}

export function formatMoney(amount: number, currency: CurrencyCode, compact = false): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: compact ? 0 : 2,
      maximumFractionDigits: compact ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetDateISO(daysDelta: number, baseISO?: string): string {
  const base = baseISO ? new Date(`${baseISO}T12:00:00`) : new Date();
  base.setDate(base.getDate() + daysDelta);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function advanceDueDate(dateISO: string, frequency: RecurringFrequency): string {
  if (frequency === 'Weekly') return offsetDateISO(7, dateISO);
  if (frequency === 'Biweekly') return offsetDateISO(14, dateISO);
  const dt = new Date(`${dateISO}T12:00:00`);
  dt.setMonth(dt.getMonth() + 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(dateISO: string): string {
  const dt = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return dateISO;
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatChartDate(dateISO: string): string {
  const dt = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return dateISO;
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function isDateInPeriod(dateISO: string, period: PeriodFilter): boolean {
  if (period === 'all') return true;
  const dt = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return false;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (period === 'month') {
    return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
  }
  if (period === '30d') {
    const cutoff = new Date(startOfToday);
    cutoff.setDate(cutoff.getDate() - 29);
    return dt >= cutoff && dt <= new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  }
  if (period === 'quarter') {
    const qStartMonth = Math.floor(now.getMonth() / 3) * 3;
    const qStart = new Date(now.getFullYear(), qStartMonth, 1);
    return dt >= qStart && dt <= new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  }
  if (period === 'year') {
    return dt.getFullYear() === now.getFullYear();
  }
  return true;
}

export function getPeriodLabel(period: PeriodFilter): string {
  switch (period) {
    case 'month':
      return 'This Month';
    case '30d':
      return 'Last 30 Days';
    case 'quarter':
      return 'This Quarter';
    case 'year':
      return 'This Year';
    case 'all':
      return 'All Time';
  }
}

export function slugifyCategoryId(category: string): string {
  const cleaned = category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned || 'category';
}

export function exportTransactionsCSV(
  transactions: TransactionRecord[],
  bakeryName: string,
  currency: CurrencyCode
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = ['Date', 'Type', 'Description', 'Category', 'Payment Method', 'Reference', `Amount (${currency})`, 'Notes'];
  const rows = transactions.map((tx) => [
    tx.date,
    tx.type === 'income' ? 'Income' : 'Expense',
    tx.description,
    tx.category,
    tx.paymentMethod,
    tx.reference,
    tx.type === 'income' ? tx.amount.toFixed(2) : (-tx.amount).toFixed(2),
    tx.notes,
  ]);
  const csvContent = [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = bakeryName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'bakery';
  a.href = url;
  a.download = `${safeName}-ledger-${getTodayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
