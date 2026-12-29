import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  type BakeryProfile,
  CURRENCIES,
  type CurrencyCode,
  FIELD_LIMITS,
} from '../types/bakery';

interface SettingsModalProps {
  open: boolean;
  profile: BakeryProfile;
  onClose: () => void;
  onSave: (updates: {
    bakeryName: string;
    currency: CurrencyCode;
    monthlyProfitTarget: number;
  }) => Promise<void>;
}

export function SettingsModal({ open, profile, onClose, onSave }: SettingsModalProps) {
  const [bakeryName, setBakeryName] = useState(profile.bakeryName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [monthlyProfitTarget, setMonthlyProfitTarget] = useState(String(profile.monthlyProfitTarget));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setBakeryName(profile.bakeryName);
    setCurrency(profile.currency);
    setMonthlyProfitTarget(String(profile.monthlyProfitTarget));
    setError(null);
  }, [open, profile]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!bakeryName.trim()) {
      setError('Enter your bakery name.');
      return;
    }
    const target = Number(monthlyProfitTarget);
    if (!Number.isFinite(target) || target < 0 || target > FIELD_LIMITS.monthlyProfitTarget.max) {
      setError('Enter a valid monthly profit target (0 or higher).');
      return;
    }
    setSaving(true);
    try {
      await onSave({ bakeryName: bakeryName.trim(), currency, monthlyProfitTarget: target });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4]">
          <h2 id="settings-modal-title" className="font-display text-lg font-semibold text-[#1C1917]">
            Bakery Settings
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
          <div>
            <label htmlFor="set-name" className="block text-xs font-medium text-[#57534E] mb-1.5">
              Bakery Name
            </label>
            <input
              id="set-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.bakeryName.max}
              value={bakeryName}
              onChange={(e) => setBakeryName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
            />
          </div>

          <div>
            <label htmlFor="set-currency" className="block text-xs font-medium text-[#57534E] mb-1.5">
              Currency
            </label>
            <select
              id="set-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="set-target" className="block text-xs font-medium text-[#57534E] mb-1.5">
              Monthly Net Profit Target ({currency})
            </label>
            <input
              id="set-target"
              type="number"
              step="1"
              min="0"
              max={FIELD_LIMITS.monthlyProfitTarget.max}
              value={monthlyProfitTarget}
              onChange={(e) => setMonthlyProfitTarget(e.target.value)}
              className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D6D3D1] rounded-lg text-[#1C1917] focus:border-[#166534]"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-[#B91C1C]">
              {error}
            </p>
          )}

          <div className="pt-4 border-t border-[#E7E5E4] flex items-center justify-end gap-2">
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
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
