import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Download,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import {
  type BakeryProfile,
  exportTransactionsCSV,
  formatMoney,
  formatShortDate,
  PAYMENT_METHODS,
  type TransactionRecord,
} from '../types/bakery';

interface TransactionsViewProps {
  profile: BakeryProfile;
  transactions: TransactionRecord[];
  onEditEntry: (tx: TransactionRecord) => void;
  onDeleteEntry: (id: string) => Promise<void>;
  onAddEntry: (defaultType: 'income' | 'expense') => void;
}

type SortKey = 'date' | 'amount' | 'description';

export function TransactionsView({
  profile,
  transactions,
  onEditEntry,
  onDeleteEntry,
  onAddEntry,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [visibleCount, setVisibleCount] = useState(25);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) set.add(tx.category);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (methodFilter !== 'all' && tx.paymentMethod !== methodFilter) return false;
      if (q) {
        const hay = `${tx.description} ${tx.category} ${tx.reference} ${tx.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'date') cmp = a.date.localeCompare(b.date);
      else if (sortKey === 'amount') cmp = a.amount - b.amount;
      else cmp = a.description.localeCompare(b.description);
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [transactions, search, typeFilter, categoryFilter, methodFilter, sortKey, sortAsc]);

  const totals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') inc += tx.amount;
      else exp += tx.amount;
    }
    return { inc, exp, net: inc - exp };
  }, [filtered]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((prev) => !prev);
    else {
      setSortKey(key);
      setSortAsc(key === 'description');
    }
  };

  const handleQuickDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteEntry(id);
    } finally {
      setDeletingId(null);
    }
  };

  const shown = filtered.slice(0, visibleCount);

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <section className="bg-white border border-[#E7E5E4] rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(25);
              }}
              placeholder="Search description, category, ref..."
              aria-label="Search transactions"
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAFAF9] border border-[#E7E5E4] rounded-lg text-[#1C1917] placeholder:text-[#A8A29E] focus:bg-white focus:border-[#166534]"
            />
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-[#F5F5F4] rounded-lg self-start"
            role="group"
            aria-label="Filter by type"
          >
            {(['all', 'income', 'expense'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTypeFilter(t);
                  setVisibleCount(25);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white text-[#1C1917] border border-[#E7E5E4]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {t === 'all' ? 'All' : t === 'income' ? 'Income' : 'Expenses'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2 text-xs bg-white border border-[#E7E5E4] rounded-lg text-[#44403C] focus:border-[#166534]"
          >
            <option value="all">All categories</option>
            {uniqueCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            aria-label="Filter by payment method"
            className="px-3 py-2 text-xs bg-white border border-[#E7E5E4] rounded-lg text-[#44403C] focus:border-[#166534]"
          >
            <option value="all">All methods</option>
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportTransactionsCSV(filtered, profile.bakeryName, profile.currency)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] bg-white border border-[#D6D3D1] rounded-lg hover:bg-[#F5F5F4] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </section>

      {/* Filtered Totals Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-2 text-xs text-[#57534E]">
        <span>
          Showing <span className="font-mono tabular-nums font-medium text-[#1C1917]">{filtered.length}</span>{' '}
          {filtered.length === 1 ? 'entry' : 'entries'}
        </span>
        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
          <span className="text-[#166534]">+{formatMoney(totals.inc, profile.currency)}</span>
          <span aria-hidden="true" className="text-[#D6D3D1]">·</span>
          <span className="text-[#B91C1C]">-{formatMoney(totals.exp, profile.currency)}</span>
          <span aria-hidden="true" className="text-[#D6D3D1]">·</span>
          <span className="font-medium text-[#1C1917]">
            Net {totals.net >= 0 ? '+' : ''}
            {formatMoney(totals.net, profile.currency)}
          </span>
        </div>
      </div>

      {/* Ledger Table */}
      <section className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#1C1917]">No matching transactions</p>
            <p className="mt-1 text-xs text-[#78716C]">
              Try adjusting your search or filters, or add a new ledger entry.
            </p>
            <button
              type="button"
              onClick={() => onAddEntry('income')}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#166534] rounded-lg hover:bg-[#14532D] transition-colors whitespace-nowrap cursor-pointer"
            >
              Add Entry
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E5E4] bg-[#FAFAF9] text-xs font-medium text-[#78716C]">
                    <th className="py-3 px-5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('date')}
                        className="inline-flex items-center gap-1 hover:text-[#1C1917] cursor-pointer"
                      >
                        Date
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('description')}
                        className="inline-flex items-center gap-1 hover:text-[#1C1917] cursor-pointer"
                      >
                        Description
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">Category</th>
                    <th className="py-3 px-4 whitespace-nowrap">Method</th>
                    <th className="py-3 px-4 whitespace-nowrap">Ref</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('amount')}
                        className="inline-flex items-center justify-end gap-1 hover:text-[#1C1917] cursor-pointer"
                      >
                        Amount
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4] text-sm">
                  {shown.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FAFAF9] transition-colors">
                      <td className="py-3 px-5 font-mono tabular-nums text-xs text-[#57534E] whitespace-nowrap">
                        {formatShortDate(tx.date)}
                      </td>
                      <td className="py-3 px-4 max-w-[260px]">
                        <p className="font-medium text-[#1C1917] truncate">{tx.description}</p>
                        {tx.notes && (
                          <p className="text-xs text-[#78716C] truncate mt-0.5">{tx.notes}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#57534E] whitespace-nowrap">
                        {tx.category}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#78716C] whitespace-nowrap">
                        {tx.paymentMethod}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#78716C] whitespace-nowrap">
                        {tx.reference || '—'}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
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
                          {formatMoney(tx.amount, profile.currency)}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditEntry(tx)}
                            aria-label={`Edit ${tx.description}`}
                            className="p-1.5 text-[#78716C] hover:text-[#1C1917] hover:bg-[#F5F5F4] rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === tx.id}
                            onClick={() => void handleQuickDelete(tx.id)}
                            aria-label={`Delete ${tx.description}`}
                            className="p-1.5 text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filtered.length > visibleCount && (
              <div className="p-4 border-t border-[#E7E5E4] text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 25)}
                  className="px-4 py-2 text-xs font-medium text-[#1C1917] border border-[#D6D3D1] rounded-lg hover:bg-[#F5F5F4] transition-colors cursor-pointer"
                >
                  Show more ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
