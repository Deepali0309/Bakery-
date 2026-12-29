import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  type CurrencyCode,
  type EntryType,
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  getTodayISO,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type PaymentMethod,
  RECURRING_FREQUENCIES,
  type RecurringFrequency,
  type RecurringItemInput,
  type RecurringItemRecord,
} from '../types/bakery';

interface RecurringModalProps {
  open: boolean;
  editing: RecurringItemRecord | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (input: RecurringItemInput, editingId: string | null) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function RecurringModal({
  open,
  editing,
  currency,
  onClose,
  onSave,
  onDelete,
}: RecurringModalProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<EntryType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[3]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bank Transfer');
  const [frequency, setFrequency] = useState<RecurringFrequency>('Monthly');
  const [nextDueDate, setNextDueDate] = useState(getTodayISO());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setTitle(editing.title);
      setType(editing.type);
      setAmount(editing.amount.toString());
      setCategory(editing.category);
      setPaymentMethod(editing.paymentMethod);
      setFrequency(editing.frequency);
      setNextDueDate(editing.nextDueDate);
    } else {
      setTitle('');
      setType('expense');
      setAmount('');
      setCategory('Rent & Lease');
      setPaymentMethod('Bank Transfer');
      setFrequency('Monthly');
      setNextDueDate(getTodayISO());
    }
  }, [open, editing]);

  if (!open) return null;

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmount = Number(amount);
    if (!title.trim()) {
      setError('Enter a name for this recurring item.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          type,
          amount: parsedAmount,
          category,
          paymentMethod,
          frequency,
          nextDueDate,
          active: editing ? editing.active : true,
        },
        editing?.id ?? null
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save schedule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rec-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4]">
          <h2 id="rec-modal-title" className="font-display text-lg font-semibold text-[#1C1917]">
            {editing ? 'Edit Recurring Item' : 'New Recurring Schedule'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#78716C] hover:text-[#1C1917] rounded-lg hover:bg-[#F5F5F4] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="px-6 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F5F5F4] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setType('income');
                setCategory(INCOME_CATEGORIES[2]);
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                type === 'income' ? 'bg-white text-[#166534] border border-[#E7E5E4]' : 'text-[#57534E]'
              }`}
            >
              Income
            </button>
            <button
              type="button"
              onClick={() => {
                setType('expense');
                setCategory('Rent & Lease');
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                type === 'expense' ? 'bg-white text-[#B91C1C] border border-[#E7E5E4]' : 'text-[#57534E]'
              }`}
            >
              Expense
            </button>
          </div>

          <div>
            <label htmlFor="rec-title" className="block text-xs font-medium text-[#57534E] mb-1.5">
              Title
            </label>
            <input
              id="rec-title"
              type="text"
              required
              maxLength={FIELD_LIMITS.recurringTitle.max}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'income' ? 'e.g. Harbor Cafe Standing Order' : 'e.g. Kitchen Lease'}
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-amount" className="block text-xs font-medium text-[#57534E] mb-1.5">
                Amount ({currency})
              </label>
              <input
                id="rec-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
              />
            </div>

            <div>
              <label htmlFor="rec-freq" className="block text-xs font-medium text-[#57534E] mb-1.5">
                Frequency
              </label>
              <select
                id="rec-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
              >
                {RECURRING_FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-cat" className="block text-xs font-medium text-[#57534E] mb-1.5">
                Category
              </label>
              <select
                id="rec-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rec-method" className="block text-xs font-medium text-[#57534E] mb-1.5">
                Method
              </label>
              <select
                id="rec-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="rec-due" className="block text-xs font-medium text-[#57534E] mb-1.5">
              Next Due Date
            </label>
            <input
              id="rec-due"
              type="date"
              required
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-[#B91C1C]">
              {error}
            </p>
          )}

          <div className="pt-4 border-t border-[#E7E5E4] flex items-center justify-between gap-2">
            <div>
              {editing && onDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await onDelete(editing.id);
                      onClose();
                    } finally {
                      setSaving(false);
                    }
                  }}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[#57534E] border border-[#D6D3D1] rounded-lg hover:bg-[#F5F5F4] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-[#166534] rounded-lg hover:bg-[#14532D] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Schedule'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
