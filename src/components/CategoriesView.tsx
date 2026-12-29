import { useMemo, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import {
  type BakeryProfile,
  type CategoryBudgetRecord,
  EXPENSE_CATEGORIES,
  formatMoney,
  getPeriodLabel,
  INCOME_CATEGORIES,
  isDateInPeriod,
  type PeriodFilter,
  type TransactionRecord,
} from '../types/bakery';

interface CategoriesViewProps {
  profile: BakeryProfile;
  allTransactions: TransactionRecord[];
  periodTransactions: TransactionRecord[];
  budgets: CategoryBudgetRecord[];
  period: PeriodFilter;
  onSaveBudget: (category: string, type: 'income' | 'expense', monthlyLimit: number) => Promise<void>;
}

export function CategoriesView({
  profile,
  allTransactions,
  periodTransactions,
  budgets,
  period,
  onSaveBudget,
}: CategoriesViewProps) {
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [draftLimit, setDraftLimit] = useState('');
  const [savingCat, setSavingCat] = useState<string | null>(null);

  const budgetByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of budgets) {
      if (b.type === 'expense') map.set(b.category, b.monthlyLimit);
    }
    return map;
  }, [budgets]);

  // Monthly expense totals specifically for budget tracking
  const monthExpenseByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of allTransactions) {
      if (tx.type === 'expense' && isDateInPeriod(tx.date, 'month')) {
        map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
      }
    }
    return map;
  }, [allTransactions]);

  const incomeRows = useMemo(() => {
    const totals = new Map<string, { amount: number; count: number }>();
    for (const cat of INCOME_CATEGORIES) totals.set(cat, { amount: 0, count: 0 });
    let grand = 0;
    for (const tx of periodTransactions) {
      if (tx.type === 'income') {
        const cur = totals.get(tx.category) ?? { amount: 0, count: 0 };
        cur.amount += tx.amount;
        cur.count += 1;
        totals.set(tx.category, cur);
        grand += tx.amount;
      }
    }
    return Array.from(totals.entries())
      .map(([category, stats]) => ({
        category,
        amount: stats.amount,
        count: stats.count,
        share: grand > 0 ? (stats.amount / grand) * 100 : 0,
      }))
      .filter((r) => r.count > 0 || INCOME_CATEGORIES.includes(r.category))
      .sort((a, b) => b.amount - a.amount);
  }, [periodTransactions]);

  const expenseRows = useMemo(() => {
    const totals = new Map<string, { amount: number; count: number }>();
    for (const cat of EXPENSE_CATEGORIES) totals.set(cat, { amount: 0, count: 0 });
    let grand = 0;
    for (const tx of periodTransactions) {
      if (tx.type === 'expense') {
        const cur = totals.get(tx.category) ?? { amount: 0, count: 0 };
        cur.amount += tx.amount;
        cur.count += 1;
        totals.set(tx.category, cur);
        grand += tx.amount;
      }
    }
    return Array.from(totals.entries())
      .map(([category, stats]) => ({
        category,
        amount: stats.amount,
        count: stats.count,
        share: grand > 0 ? (stats.amount / grand) * 100 : 0,
        budget: budgetByCategory.get(category) ?? 0,
        thisMonthSpend: monthExpenseByCat.get(category) ?? 0,
      }))
      .filter((r) => r.count > 0 || r.budget > 0 || EXPENSE_CATEGORIES.includes(r.category))
      .sort((a, b) => b.amount - a.amount);
  }, [periodTransactions, budgetByCategory, monthExpenseByCat]);

  const startEdit = (category: string, currentLimit: number) => {
    setEditingCat(category);
    setDraftLimit(currentLimit > 0 ? String(currentLimit) : '');
  };

  const commitBudget = async (category: string) => {
    const parsed = draftLimit.trim() === '' ? 0 : Number(draftLimit);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setSavingCat(category);
    try {
      await onSaveBudget(category, 'expense', parsed);
      setEditingCat(null);
    } finally {
      setSavingCat(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      {/* Income Sources */}
      <section className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7E5E4]">
          <h2 className="font-display text-base font-semibold text-[#1C1917]">Income Sources</h2>
          <p className="text-xs text-[#78716C] mt-0.5">{getPeriodLabel(period)} breakdown</p>
        </div>
        <ul className="divide-y divide-[#E7E5E4]">
          {incomeRows.map((row) => (
            <li key={row.category} className="px-6 py-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium text-[#1C1917]">{row.category}</span>
                <span className="font-mono tabular-nums text-sm font-medium text-[#166534] whitespace-nowrap">
                  {formatMoney(row.amount, profile.currency)}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full bg-[#F5F5F4] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#166534] rounded-full"
                  style={{ width: `${Math.min(100, row.share)}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-[#78716C] tabular-nums">
                {row.count} {row.count === 1 ? 'entry' : 'entries'} · {row.share.toFixed(1)}% of income
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Expense Categories & Monthly Budgets */}
      <section className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7E5E4]">
          <h2 className="font-display text-base font-semibold text-[#1C1917]">
            Expense Categories &amp; Budgets
          </h2>
          <p className="text-xs text-[#78716C] mt-0.5">
            {getPeriodLabel(period)} spend · Monthly budgets compare against this month
          </p>
        </div>
        <ul className="divide-y divide-[#E7E5E4]">
          {expenseRows.map((row) => {
            const isEditing = editingCat === row.category;
            const budgetPct = row.budget > 0 ? (row.thisMonthSpend / row.budget) * 100 : 0;
            const overBudget = row.budget > 0 && row.thisMonthSpend > row.budget;

            return (
              <li key={row.category} className="px-6 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-[#1C1917]">{row.category}</span>
                  <span className="font-mono tabular-nums text-sm font-medium text-[#B91C1C] whitespace-nowrap">
                    {formatMoney(row.amount, profile.currency)}
                  </span>
                </div>

                <div className="mt-2 h-1.5 w-full bg-[#F5F5F4] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${overBudget ? 'bg-[#B91C1C]' : 'bg-[#78716C]'}`}
                    style={{
                      width: `${Math.min(100, row.budget > 0 ? budgetPct : row.share)}%`,
                    }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#78716C]">
                  <span className="tabular-nums">
                    {row.count} {row.count === 1 ? 'entry' : 'entries'} · {row.share.toFixed(1)}% share
                    {row.budget > 0 && (
                      <>
                        {' · '}
                        <span className={overBudget ? 'text-[#B91C1C] font-medium' : 'text-[#57534E]'}>
                          {formatMoney(row.thisMonthSpend, profile.currency, true)} /{' '}
                          {formatMoney(row.budget, profile.currency, true)} mo budget
                          {overBudget ? ' (Over)' : ''}
                        </span>
                      </>
                    )}
                  </span>

                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={draftLimit}
                        onChange={(e) => setDraftLimit(e.target.value)}
                        placeholder="Monthly cap"
                        aria-label={`Monthly budget for ${row.category}`}
                        className="w-24 px-2 py-1 text-xs font-mono tabular-nums bg-white border border-[#D6D3D1] rounded-md text-[#1C1917]"
                        autoFocus
                      />
                      <button
                        type="button"
                        disabled={savingCat === row.category}
                        onClick={() => void commitBudget(row.category)}
                        aria-label="Save budget"
                        className="p-1 text-[#166534] hover:bg-[#F0FDF4] rounded cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCat(null)}
                        aria-label="Cancel budget edit"
                        className="p-1 text-[#78716C] hover:bg-[#F5F5F4] rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEdit(row.category, row.budget)}
                      className="inline-flex items-center gap-1 text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      {row.budget > 0 ? 'Edit budget' : 'Set budget'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
