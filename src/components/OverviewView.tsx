import { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Plus,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  type BakeryProfile,
  formatChartDate,
  formatMoney,
  formatShortDate,
  getPeriodLabel,
  type PeriodFilter,
  type TransactionRecord,
} from '../types/bakery';

interface OverviewViewProps {
  profile: BakeryProfile;
  allTransactions: TransactionRecord[];
  periodTransactions: TransactionRecord[];
  period: PeriodFilter;
  seeding: boolean;
  onAddEntry: (defaultType: 'income' | 'expense') => void;
  onEditEntry: (tx: TransactionRecord) => void;
  onViewAllTransactions: () => void;
  onSeedSample: () => Promise<void>;
}

const EXPENSE_PALETTE = ['#B91C1C', '#DC2626', '#78716C', '#A8A29E', '#44403C', '#D6D3D1'];

export function OverviewView({
  profile,
  allTransactions,
  periodTransactions,
  period,
  seeding,
  onAddEntry,
  onEditEntry,
  onViewAllTransactions,
  onSeedSample,
}: OverviewViewProps) {
  const { currency } = profile;

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    for (const tx of periodTransactions) {
      if (tx.type === 'income') {
        income += tx.amount;
        incomeCount += 1;
      } else {
        expense += tx.amount;
        expenseCount += 1;
      }
    }
    const net = income - expense;
    const margin = income > 0 ? (net / income) * 100 : 0;
    return { income, expense, incomeCount, expenseCount, net, margin };
  }, [periodTransactions]);

  // Group chart series by month for year/all, or by day for shorter periods
  const cashFlowData = useMemo(() => {
    const byBucket = new Map<string, { key: string; label: string; income: number; expense: number }>();
    const groupByMonth = period === 'year' || period === 'all' || period === 'quarter';

    for (const tx of periodTransactions) {
      const key = groupByMonth ? tx.date.slice(0, 7) : tx.date;
      let label = key;
      if (groupByMonth) {
        const [y, m] = key.split('-').map(Number);
        label = new Date(y, (m || 1) - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      } else {
        label = formatChartDate(key);
      }
      const existing = byBucket.get(key) ?? { key, label, income: 0, expense: 0 };
      if (tx.type === 'income') existing.income += tx.amount;
      else existing.expense += tx.amount;
      byBucket.set(key, existing);
    }

    return Array.from(byBucket.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [periodTransactions, period]);

  const expenseBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of periodTransactions) {
      if (tx.type === 'expense') {
        map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
      }
    }
    const sorted = Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const total = sorted.reduce((acc, item) => acc + item.value, 0);
    return sorted.slice(0, 6).map((item, idx) => ({
      ...item,
      share: total > 0 ? (item.value / total) * 100 : 0,
      color: EXPENSE_PALETTE[idx % EXPENSE_PALETTE.length],
    }));
  }, [periodTransactions]);

  const recentEntries = useMemo(() => periodTransactions.slice(0, 8), [periodTransactions]);

  const targetProgress =
    period === 'month' && profile.monthlyProfitTarget > 0
      ? Math.max(0, Math.min(100, (summary.net / profile.monthlyProfitTarget) * 100))
      : null;

  if (allTransactions.length === 0) {
    return (
      <section className="bg-white border border-[#E7E5E4] rounded-xl p-10 sm:p-14 text-center">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#F5F5F4] flex items-center justify-center text-[#166534] mb-5">
          <BookOpen className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#1C1917] [text-wrap:balance]">
          Your bakery ledger is ready
        </h2>
        <p className="mt-2.5 text-sm text-[#57534E] max-w-md mx-auto leading-relaxed">
          Record your first daily sale or supplier invoice to see cash flow charts, profit margins,
          and category breakdowns.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onAddEntry('income')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#166534] rounded-lg hover:bg-[#14532D] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Log First Entry
          </button>
          {!profile.sampleDataSeeded && (
            <button
              type="button"
              onClick={() => void onSeedSample()}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#1C1917] bg-white border border-[#D6D3D1] rounded-lg hover:bg-[#F5F5F4] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              {seeding ? 'Loading Sample Week...' : 'Load Sample Bakery Week'}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-column KPI strip separated by clean hairlines */}
      <section
        aria-label="Financial summary"
        className="bg-white border border-[#E7E5E4] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E7E5E4]"
      >
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-[#78716C]">Total Income</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#166534] tracking-tight">
            {formatMoney(summary.income, currency)}
          </p>
          <p className="mt-1.5 text-xs text-[#78716C]">
            {summary.incomeCount} {summary.incomeCount === 1 ? 'sale' : 'sales'} · {getPeriodLabel(period)}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-[#78716C]">Total Expenses</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#B91C1C] tracking-tight">
            {formatMoney(summary.expense, currency)}
          </p>
          <p className="mt-1.5 text-xs text-[#78716C]">
            {summary.expenseCount} {summary.expenseCount === 1 ? 'cost' : 'costs'} · {getPeriodLabel(period)}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-[#78716C]">
            Net {summary.net >= 0 ? 'Profit' : 'Loss'}
          </p>
          <p
            className={`mt-2 font-mono tabular-nums text-2xl font-semibold tracking-tight ${
              summary.net >= 0 ? 'text-[#1C1917]' : 'text-[#B91C1C]'
            }`}
          >
            {summary.net > 0 ? '+' : ''}
            {formatMoney(summary.net, currency)}
          </p>
          {targetProgress !== null ? (
            <div className="mt-2">
              <div className="h-1.5 w-full bg-[#F5F5F4] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#166534] rounded-full transition-all"
                  style={{ width: `${targetProgress}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-[#78716C] tabular-nums">
                {targetProgress.toFixed(0)}% of {formatMoney(profile.monthlyProfitTarget, currency, true)} target
              </p>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-[#78716C]">Income minus expenses</p>
          )}
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-[#78716C]">Profit Margin</p>
          <p
            className={`mt-2 font-mono tabular-nums text-2xl font-semibold tracking-tight ${
              summary.margin >= 0 ? 'text-[#1C1917]' : 'text-[#B91C1C]'
            }`}
          >
            {summary.income > 0 ? `${summary.margin.toFixed(1)}%` : '—'}
          </p>
          <p className="mt-1.5 text-xs text-[#78716C]">
            {summary.income > 0 ? 'Share of revenue kept' : 'No income in period'}
          </p>
        </div>
      </section>

      {/* Charts row: Cash Flow + Expense Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-8 bg-white border border-[#E7E5E4] rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1C1917]">
                Income vs. Expenses
              </h2>
              <p className="text-xs text-[#78716C] mt-0.5">
                {getPeriodLabel(period)} · Grouped by{' '}
                {period === 'year' || period === 'all' || period === 'quarter' ? 'month' : 'day'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#57534E]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#166534] rounded-xs" aria-hidden="true" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#B91C1C] rounded-xs" aria-hidden="true" />
                Expenses
              </span>
            </div>
          </div>

          {cashFlowData.length === 0 ? (
            <div className="flex-1 min-h-[260px] flex items-center justify-center text-sm text-[#78716C]">
              No entries recorded for {getPeriodLabel(period).toLowerCase()}.
            </div>
          ) : (
            <div className="flex-1 min-h-[260px] w-full">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={cashFlowData} barGap={4} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#E7E5E4" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#78716C', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                    axisLine={{ stroke: '#E7E5E4' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#78716C', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                    tickFormatter={(v) => formatMoney(Number(v), currency, true)}
                  />
                  <Tooltip
                    cursor={{ fill: '#F5F5F4' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E7E5E4',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontFamily: 'IBM Plex Mono',
                      color: '#1C1917',
                    }}
                    formatter={(value, name) => [
                      formatMoney(Number(value), currency),
                      name === 'income' ? 'Income' : 'Expense',
                    ]}
                  />
                  <Bar dataKey="income" name="income" fill="#166534" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="expense" name="expense" fill="#B91C1C" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-4 bg-white border border-[#E7E5E4] rounded-xl p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              Expense Breakdown
            </h2>
            <p className="text-xs text-[#78716C] mt-0.5">Top spending categories</p>
          </div>

          {expenseBreakdown.length === 0 ? (
            <div className="flex-1 min-h-[200px] flex items-center justify-center text-sm text-[#78716C]">
              No expenses in this period.
            </div>
          ) : (
            <div className="flex flex-col flex-1 justify-between gap-4">
              <div className="h-[168px] w-full">
                <ResponsiveContainer width="100%" height={168}>
                  <PieChart>
                    <Pie
                      data={expenseBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {expenseBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E7E5E4',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontFamily: 'IBM Plex Mono',
                      }}
                      formatter={(value) => formatMoney(Number(value), currency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <ul className="space-y-2.5">
                {expenseBreakdown.map((item) => (
                  <li key={item.name} className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="text-[#44403C] truncate">{item.name}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[#1C1917] whitespace-nowrap shrink-0">
                      {formatMoney(item.value, currency)}{' '}
                      <span className="text-[#78716C]">({item.share.toFixed(0)}%)</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Recent Transactions table */}
      <section className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E7E5E4]">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              Recent Transactions
            </h2>
            <p className="text-xs text-[#78716C] mt-0.5">
              Click any entry to inspect, edit, or delete
            </p>
          </div>
          <button
            type="button"
            onClick={onViewAllTransactions}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#78716C]">
            No transactions match {getPeriodLabel(period).toLowerCase()}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7E5E4] text-xs font-medium text-[#78716C] bg-[#FAFAF9]">
                  <th className="py-3 px-6 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Description</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 whitespace-nowrap">Method</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4] text-sm">
                {recentEntries.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => onEditEntry(tx)}
                    className="hover:bg-[#FAFAF9] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-6 font-mono tabular-nums text-xs text-[#57534E] whitespace-nowrap">
                      {formatShortDate(tx.date)}
                    </td>
                    <td className="py-3 px-4 text-[#1C1917] font-medium max-w-[260px] truncate">
                      {tx.description}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#57534E] whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#78716C] whitespace-nowrap">
                      {tx.paymentMethod}
                    </td>
                    <td
                      className={`py-3 px-6 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      <span className="inline-flex items-center justify-end gap-1">
                        {tx.type === 'income' ? (
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-label="Income" />
                        ) : (
                          <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" aria-label="Expense" />
                        )}
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(tx.amount, currency)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
