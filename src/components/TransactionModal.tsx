import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  type CurrencyCode,
  type EntryType,
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  formatMoney,
  getTodayISO,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type PaymentMethod,
  type TransactionInput,
  type TransactionRecord,
} from '../types/bakery';

interface TransactionModalProps {
  open: boolean;
  editing: TransactionRecord | null;
  defaultType?: EntryType;
  currency: CurrencyCode;
  customCategories: string[];
  onClose: () => void;
  onSave: (input: TransactionInput, editingId: string | null) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function TransactionModal({
  open,
  editing,
  defaultType = 'income',
  currency,
  customCategories,
  onClose,
  onSave,
  onDelete,
}: TransactionModalProps) {
  const [type, setType] = useState<EntryType>(defaultType);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(INCOME_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    if (editing) {
      setType(editing.type);
      setAmount(editing.amount.toString());
      setDate(editing.date);
      setDescription(editing.description);
      const baseList = editing.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const merged = Array.from(new Set([...baseList, ...customCategories]));
      if (merged.includes(editing.category)) {
        setCategory(editing.category);
        setCustomCategory('');
      } else {
        setCategory('__custom__');
        setCustomCategory(editing.category);
      }
      setPaymentMethod(editing.paymentMethod);
      setReference(editing.reference);
      setNotes(editing.notes);
    } else {
      setType(defaultType);
      setAmount('');
      setDate(getTodayISO());
      setDescription('');
      setCategory(defaultType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setCustomCategory('');
      setPaymentMethod('Card');
      setReference('');
      setNotes('');
    }
  }, [open, editing, defaultType, customCategories]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const baseCategories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const availableCategories = Array.from(new Set([...baseCategories, ...customCategories]));

  const handleTypeSwitch = (next: EntryType) => {
    setType(next);
    const list = next === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (category !== '__custom__' && !list.includes(category)) {
      setCategory(list[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > FIELD_LIMITS.amount.max) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    const finalCategory = (category === '__custom__' ? customCategory : category).trim();
    if (!finalCategory) {
      setError('Choose or enter a category.');
      return;
    }
    if (!description.trim()) {
      setError('Enter a short description.');
      return;
    }
    if (!FIELD_LIMITS.datePattern.test(date)) {
      setError('Enter a valid date.');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          type,
          amount: parsedAmount,
          date,
          description: description.trim(),
          category: finalCategory,
          paymentMethod,
          reference: reference.trim(),
          notes: notes.trim(),
        },
        editing?.id ?? null
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editing || !onDelete) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete(editing.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#E7E5E4] rounded-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4]">
          <h2 id="tx-modal-title" className="font-display text-lg font-semibold text-[#1C1917]">
            {editing ? 'Edit Entry' : 'Add Ledger Entry'}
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

        <form onSubmit={(e) => void handleSubmit(e)} className="px-6 py-5 space-y-5 overflow-y-auto">
          {/* Type segmented switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F5F5F4] rounded-lg" role="group" aria-label="Entry type">
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                type === 'income'
                  ? 'bg-white text-[#166534] border border-[#E7E5E4]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Income
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                type === 'expense'
                  ? 'bg-white text-[#B91C1C] border border-[#E7E5E4]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Expense
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-amount" className="block text-xs font-medium text-[#57534E] mb-1.5">
                Amount ({currency})
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={FIELD_LIMITS.amount.max}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#166534]"
              />
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-[#57534E] mb-1.5">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-desc" className="block text-xs font-medium text-[#57534E] mb-1.5">
              Description or Counterparty
            </label>
            <input
              id="tx-desc"
              type="text"
              required
              maxLength={FIELD_LIMITS.description.max}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                type === 'income'
                  ? 'e.g. Saturday Farmers Market Sales'
                  : 'e.g. Bread Flour Delivery (10 Bags)'
              }
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#166534]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-category" className="block text-xs font-medium text-[#57534E] mb-1.5">
                Category
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">Custom category...</option>
              </select>
            </div>

            <div>
              <label htmlFor="tx-method" className="block text-xs font-medium text-[#57534E] mb-1.5">
                Payment Method
              </label>
              <select
                id="tx-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {category === '__custom__' && (
            <div>
              <label htmlFor="tx-custom-cat" className="block text-xs font-medium text-[#57534E] mb-1.5">
                Custom Category Name
              </label>
              <input
                id="tx-custom-cat"
                type="text"
                required
                maxLength={FIELD_LIMITS.category.max}
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="e.g. Pop-up Stall"
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#166534]"
              />
            </div>
          )}

          <div>
            <label htmlFor="tx-ref" className="block text-xs font-medium text-[#57534E] mb-1.5">
              Invoice / Receipt Reference (optional)
            </label>
            <input
              id="tx-ref"
              type="text"
              maxLength={FIELD_LIMITS.reference.max}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. INV-1042"
              className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#166534]"
            />
          </div>

          <div>
            <label htmlFor="tx-notes" className="block text-xs font-medium text-[#57534E] mb-1.5">
              Notes (optional)
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              maxLength={FIELD_LIMITS.notes.max}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any details about quantities, supplier, or event..."
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#166534] resize-none"
            />
            <p className="mt-1 text-right text-[11px] font-mono tabular-nums text-[#78716C]">
              {notes.length}/{FIELD_LIMITS.notes.max}
            </p>
          </div>

          {error && (
            <p role="alert" className="text-sm text-[#B91C1C]">
              {error}
            </p>
          )}

          <div className="pt-4 border-t border-[#E7E5E4] flex items-center justify-between gap-3">
            <div>
              {editing && onDelete && (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDelete()}
                      disabled={saving}
                      className="px-3 py-2 text-xs font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] whitespace-nowrap cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[#57534E] border border-[#D6D3D1] rounded-lg hover:bg-[#F5F5F4] transition-colors whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-[#166534] rounded-lg hover:bg-[#14532D] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                {saving
                  ? 'Saving...'
                  : editing
                  ? 'Save Changes'
                  : amount && Number(amount) > 0
                  ? `Add ${type === 'income' ? '+' : '-'}${formatMoney(Number(amount), currency)}`
                  : 'Save Entry'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
