import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Pause,
  Pencil,
  Play,
  Plus,
} from 'lucide-react';
import {
  type BakeryProfile,
  formatMoney,
  formatShortDate,
  getTodayISO,
  type RecurringItemRecord,
} from '../types/bakery';

interface RecurringViewProps {
  profile: BakeryProfile;
  items: RecurringItemRecord[];
  onAddNew: () => void;
  onEdit: (item: RecurringItemRecord) => void;
  onToggleActive: (id: string, active: boolean) => Promise<void>;
  onRecordNow: (item: RecurringItemRecord) => Promise<void>;
}

export function RecurringView({
  profile,
  items,
  onAddNew,
  onEdit,
  onToggleActive,
  onRecordNow,
}: RecurringViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const today = getTodayISO();

  const monthlyEquivalent = (item: RecurringItemRecord) => {
    if (item.frequency === 'Weekly') return (item.amount * 52) / 12;
    if (item.frequency === 'Biweekly') return (item.amount * 26) / 12;
    return item.amount;
  };

  const activeItems = items.filter((i) => i.active);
  const estIncome = activeItems
    .filter((i) => i.type === 'income')
    .reduce((acc, i) => acc + monthlyEquivalent(i), 0);
  const estExpense = activeItems
    .filter((i) => i.type === 'expense')
    .reduce((acc, i) => acc + monthlyEquivalent(i), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#78716C]">
            Estimated monthly recurring ·{' '}
            <span className="font-mono tabular-nums text-[#166534]">
              +{formatMoney(estIncome, profile.currency)}
            </span>{' '}
            income ·{' '}
            <span className="font-mono tabular-nums text-[#B91C1C]">
              -{formatMoney(estExpense, profile.currency)}
            </span>{' '}
            expense
          </p>
        </div>

        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#166534] rounded-lg hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New Schedule
        </button>
      </div>

      {items.length === 0 ? (
        <section className="bg-white border border-[#E7E5E4] rounded-xl p-12 text-center">
          <div className="mx-auto w-11 h-11 rounded-xl bg-[#F5F5F4] flex items-center justify-center text-[#57534E] mb-4">
            <CalendarClock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            No recurring bills or standing orders yet
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E] max-w-md mx-auto">
            Add regular bakery costs like kitchen rent, electricity, or wholesale cafe orders and
            record them into the ledger in one click.
          </p>
          <button
            type="button"
            onClick={onAddNew}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#166534] rounded-lg hover:bg-[#14532D] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add First Schedule
          </button>
        </section>
      ) : (
        <section className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
          <ul className="divide-y divide-[#E7E5E4]">
            {items.map((item) => {
              const isDue = item.active && item.nextDueDate <= today;
              const isBusy = busyId === item.id;
              return (
                <li
                  key={item.id}
                  className={`px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    item.active ? '' : 'opacity-60 bg-[#FAFAF9]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#1C1917]">{item.title}</span>
                      {!item.active && <span className="text-xs text-[#78716C]">· Paused</span>}
                      {isDue && <span className="text-xs font-medium text-[#B45309]">· Due now</span>}
                    </div>
                    <p className="mt-1 text-xs text-[#78716C]">
                      {item.category} · {item.frequency} · {item.paymentMethod} · Next due{' '}
                      <span className="font-mono tabular-nums text-[#44403C]">
                        {formatShortDate(item.nextDueDate)}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <span
                      className={`font-mono tabular-nums text-sm font-medium inline-flex items-center gap-1 ${
                        item.type === 'income' ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {item.type === 'income' ? (
                        <ArrowUpRight className="w-3.5 h-3.5" aria-label="Income" />
                      ) : (
                        <ArrowDownLeft className="w-3.5 h-3.5" aria-label="Expense" />
                      )}
                      {item.type === 'income' ? '+' : '-'}
                      {formatMoney(item.amount, profile.currency)}
                    </span>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyId(item.id);
                        try {
                          await onRecordNow(item);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-[#166534] border border-[#BBF7D0] bg-[#F0FDF4] rounded-lg hover:bg-[#DCFCE7] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isBusy ? 'Posting...' : 'Record Now'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyId(item.id);
                        try {
                          await onToggleActive(item.id, !item.active);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      aria-label={item.active ? `Pause ${item.title}` : `Resume ${item.title}`}
                      className="p-1.5 text-[#78716C] hover:text-[#1C1917] hover:bg-[#F5F5F4] rounded-md transition-colors cursor-pointer"
                    >
                      {item.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      className="p-1.5 text-[#78716C] hover:text-[#1C1917] hover:bg-[#F5F5F4] rounded-md transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
