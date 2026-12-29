import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  CalendarClock,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  PieChart,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import { CategoriesView } from './components/CategoriesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { RecurringModal } from './components/RecurringModal';
import { RecurringView } from './components/RecurringView';
import { SettingsModal } from './components/SettingsModal';
import { SignInScreen } from './components/SignInScreen';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import {
  createRecurringItem,
  createTransaction,
  deleteRecurringItem,
  deleteTransaction,
  ensureBakeryProfile,
  fetchAllBakeryData,
  postRecurringTransaction,
  seedSampleBakeryWeek,
  toggleRecurringActive,
  updateBakerySettings,
  updateRecurringItem,
  updateTransaction,
  upsertCategoryBudget,
} from './lib/bakeryService';
import { auth, googleProvider } from './lib/firebase';
import {
  type BakeryProfile,
  type CategoryBudgetRecord,
  type CurrencyCode,
  type EntryType,
  getTodayISO,
  isDateInPeriod,
  type NavTab,
  type PeriodFilter,
  type RecurringItemInput,
  type RecurringItemRecord,
  type TransactionInput,
  type TransactionRecord,
} from './types/bakery';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'categories', label: 'Categories', icon: PieChart },
  { id: 'recurring', label: 'Recurring', icon: CalendarClock },
];

const PERIOD_OPTIONS: { id: PeriodFilter; label: string }[] = [
  { id: 'month', label: 'This Month' },
  { id: '30d', label: '30 Days' },
  { id: 'quarter', label: 'Quarter' },
  { id: 'year', label: 'Year' },
  { id: 'all', label: 'All' },
];

function BakeryLedgerApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<BakeryProfile | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudgetRecord[]>([]);
  const [recurring, setRecurring] = useState<RecurringItemRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [period, setPeriod] = useState<PeriodFilter>('30d');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<EntryType>('income');
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);

  const [recModalOpen, setRecModalOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<RecurringItemRecord | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const refreshData = useCallback(async (uid: string) => {
    const data = await fetchAllBakeryData(uid);
    setTransactions(data.transactions);
    setBudgets(data.budgets);
    setRecurring(data.recurring);
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setProfile(null);
      setTransactions([]);
      setBudgets([]);
      setRecurring([]);
      return;
    }

    let cancelled = false;
    setDataLoading(true);
    setLoadError(null);

    const boot = async () => {
      try {
        const defaultName = user.displayName ? `${user.displayName.split(' ')[0]}'s Bakery` : 'My Bakery';
        const prof = await ensureBakeryProfile(user.uid, defaultName);
        if (cancelled) return;
        setProfile(prof);
        const data = await fetchAllBakeryData(user.uid);
        if (cancelled) return;
        setTransactions(data.transactions);
        setBudgets(data.budgets);
        setRecurring(data.recurring);
      } catch (err) {
        if (!cancelled) {
          let message = 'Could not load bakery records.';
          if (err instanceof Error) {
            try {
              const parsed = JSON.parse(err.message) as { error?: string };
              message = parsed.error || err.message;
            } catch {
              message = err.message;
            }
          }
          setLoadError(message);
        }
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };

    void boot();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const periodTransactions = useMemo(
    () => transactions.filter((tx) => isDateInPeriod(tx.date, period)),
    [transactions, period]
  );

  const customCategories = useMemo(
    () => Array.from(new Set(transactions.map((t) => t.category))),
    [transactions]
  );

  const openAddTransaction = (defaultType: EntryType = 'income') => {
    setEditingTx(null);
    setTxDefaultType(defaultType);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: TransactionRecord) => {
    setEditingTx(tx);
    setTxDefaultType(tx.type);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = async (input: TransactionInput, editingId: string | null) => {
    if (!user) return;
    if (editingId) {
      await updateTransaction(user.uid, editingId, input);
      showToast('Entry updated.');
    } else {
      await createTransaction(user.uid, input);
      showToast(input.type === 'income' ? 'Income recorded.' : 'Expense recorded.');
    }
    await refreshData(user.uid);
  };

  const handleDeleteTransaction = async (id: string) => {
    if (!user) return;
    await deleteTransaction(user.uid, id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    showToast('Entry deleted.');
  };

  const handleSeedSample = async () => {
    if (!user || !profile || profile.sampleDataSeeded) return;
    setSeeding(true);
    try {
      await seedSampleBakeryWeek(user.uid);
      setProfile({ ...profile, sampleDataSeeded: true });
      await refreshData(user.uid);
      showToast('Sample bakery week loaded.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveBudget = async (category: string, type: EntryType, monthlyLimit: number) => {
    if (!user) return;
    await upsertCategoryBudget(user.uid, category, type, monthlyLimit);
    await refreshData(user.uid);
    showToast(`Budget updated for ${category}.`);
  };

  const handleSaveRecurring = async (input: RecurringItemInput, editingId: string | null) => {
    if (!user) return;
    if (editingId) {
      await updateRecurringItem(user.uid, editingId, input);
      showToast('Schedule updated.');
    } else {
      await createRecurringItem(user.uid, input);
      showToast('Recurring schedule created.');
    }
    await refreshData(user.uid);
  };

  const handleDeleteRecurring = async (id: string) => {
    if (!user) return;
    await deleteRecurringItem(user.uid, id);
    setRecurring((prev) => prev.filter((r) => r.id !== id));
    showToast('Schedule deleted.');
  };

  const handleToggleRecurring = async (id: string, active: boolean) => {
    if (!user) return;
    await toggleRecurringActive(user.uid, id, active);
    setRecurring((prev) => prev.map((r) => (r.id === id ? { ...r, active } : r)));
    showToast(active ? 'Schedule resumed.' : 'Schedule paused.');
  };

  const handleRecordRecurring = async (item: RecurringItemRecord) => {
    if (!user) return;
    await postRecurringTransaction(user.uid, item, getTodayISO());
    await refreshData(user.uid);
    showToast(`Recorded "${item.title}" to ledger.`);
  };

  const handleSaveSettings = async (updates: {
    bakeryName: string;
    currency: CurrencyCode;
    monthlyProfitTarget: number;
  }) => {
    if (!user || !profile) return;
    await updateBakerySettings(user.uid, updates);
    setProfile({ ...profile, ...updates });
    showToast('Bakery settings saved.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center">
        <p className="font-display text-lg font-medium text-[#57534E]">Flour &amp; Ledger</p>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen onSignIn={handleSignIn} loading={signingIn} error={authError} />;
  }

  const currentTitle =
    NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Overview';

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        <div className="px-5 h-16 flex items-center justify-between border-b border-[#E7E5E4]">
          <span className="font-display text-lg font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0">
            Flour &amp; Ledger
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 text-[#78716C] hover:text-[#1C1917] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#F0FDF4] text-[#166534]'
                    : 'text-[#57534E] hover:text-[#1C1917] hover:bg-[#F5F5F4]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-[#E7E5E4] space-y-2">
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-[#F5F5F4] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5 shrink-0" />
          Bakery Settings
        </button>

        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#1C1917] truncate">
              {profile?.bakeryName || user.displayName || 'My Bakery'}
            </p>
            <p className="text-[11px] text-[#78716C] truncate">
              {user.displayName || 'Account'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            aria-label="Sign out"
            title="Sign out"
            className="p-1.5 text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-[#E7E5E4] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1C1917]/30"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-white border-r border-[#E7E5E4] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E7E5E4] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 text-[#57534E] hover:text-[#1C1917] rounded-lg hover:bg-[#F5F5F4]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg font-semibold text-[#1C1917] truncate">
              {currentTitle}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => openAddTransaction('income')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#166534] rounded-lg hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Add Entry
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1240px] w-full mx-auto space-y-6">
          {/* Workspace Period Filter Bar (shown on Overview & Categories) */}
          {(activeTab === 'overview' || activeTab === 'categories') && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#78716C]">
                {profile?.bakeryName ?? 'Bakery Ledger'} · Currency{' '}
                <span className="font-mono text-[#44403C]">{profile?.currency ?? 'USD'}</span>
              </p>

              <div
                className="inline-flex items-center gap-1 p-1 bg-white border border-[#E7E5E4] rounded-lg overflow-x-auto max-w-full"
                role="group"
                aria-label="Time period filter"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPeriod(opt.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      period === opt.id
                        ? 'bg-[#1C1917] text-white'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loadError && (
            <div
              role="alert"
              className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-xl px-5 py-4 text-sm"
            >
              {loadError}
            </div>
          )}

          {dataLoading || !profile ? (
            <div className="space-y-6" aria-label="Loading bakery ledger">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-[#E7E5E4] rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-[#E7E5E4] rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  profile={profile}
                  allTransactions={transactions}
                  periodTransactions={periodTransactions}
                  period={period}
                  seeding={seeding}
                  onAddEntry={openAddTransaction}
                  onEditEntry={openEditTransaction}
                  onViewAllTransactions={() => setActiveTab('transactions')}
                  onSeedSample={handleSeedSample}
                />
              )}

              {activeTab === 'transactions' && (
                <TransactionsView
                  profile={profile}
                  transactions={transactions}
                  onEditEntry={openEditTransaction}
                  onDeleteEntry={handleDeleteTransaction}
                  onAddEntry={openAddTransaction}
                />
              )}

              {activeTab === 'categories' && (
                <CategoriesView
                  profile={profile}
                  allTransactions={transactions}
                  periodTransactions={periodTransactions}
                  budgets={budgets}
                  period={period}
                  onSaveBudget={handleSaveBudget}
                />
              )}

              {activeTab === 'recurring' && (
                <RecurringView
                  profile={profile}
                  items={recurring}
                  onAddNew={() => {
                    setEditingRec(null);
                    setRecModalOpen(true);
                  }}
                  onEdit={(item) => {
                    setEditingRec(item);
                    setRecModalOpen(true);
                  }}
                  onToggleActive={handleToggleRecurring}
                  onRecordNow={handleRecordRecurring}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      {profile && (
        <>
          <TransactionModal
            open={txModalOpen}
            editing={editingTx}
            defaultType={txDefaultType}
            currency={profile.currency}
            customCategories={customCategories}
            onClose={() => setTxModalOpen(false)}
            onSave={handleSaveTransaction}
            onDelete={handleDeleteTransaction}
          />
          <RecurringModal
            open={recModalOpen}
            editing={editingRec}
            currency={profile.currency}
            onClose={() => setRecModalOpen(false)}
            onSave={handleSaveRecurring}
            onDelete={handleDeleteRecurring}
          />
          <SettingsModal
            open={settingsOpen}
            profile={profile}
            onClose={() => setSettingsOpen(false)}
            onSave={handleSaveSettings}
          />
        </>
      )}

      {/* Subtle transient confirmation toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#1C1917] text-white text-xs font-medium rounded-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BakeryLedgerApp />
    </ErrorBoundary>
  );
}
