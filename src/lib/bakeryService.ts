import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  advanceDueDate,
  type BakeryProfile,
  type CategoryBudgetRecord,
  type CurrencyCode,
  type EntryType,
  FIELD_LIMITS,
  offsetDateISO,
  type RecurringItemInput,
  type RecurringItemRecord,
  slugifyCategoryId,
  type TransactionInput,
  type TransactionRecord,
} from '../types/bakery';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function sanitizeTransactionInput(input: TransactionInput): TransactionInput {
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0 || amount > FIELD_LIMITS.amount.max) {
    throw new Error('Amount must be greater than 0 and up to 10,000,000.');
  }
  const description = clampString(input.description, FIELD_LIMITS.description.max);
  if (!description) {
    throw new Error('Please enter a description or counterparty name.');
  }
  const category = clampString(input.category, FIELD_LIMITS.category.max);
  if (!category) {
    throw new Error('Please choose a category.');
  }
  if (!FIELD_LIMITS.datePattern.test(input.date)) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }
  return {
    type: input.type,
    amount,
    date: input.date,
    description,
    category,
    paymentMethod: input.paymentMethod,
    reference: clampString(input.reference, FIELD_LIMITS.reference.max),
    notes: clampString(input.notes, FIELD_LIMITS.notes.max),
  };
}

export function sanitizeRecurringInput(input: RecurringItemInput): RecurringItemInput {
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0 || amount > FIELD_LIMITS.amount.max) {
    throw new Error('Amount must be greater than 0 and up to 10,000,000.');
  }
  const title = clampString(input.title, FIELD_LIMITS.recurringTitle.max);
  if (!title) {
    throw new Error('Please enter a name for this recurring item.');
  }
  const category = clampString(input.category, FIELD_LIMITS.category.max);
  if (!category) {
    throw new Error('Please choose a category.');
  }
  if (!FIELD_LIMITS.datePattern.test(input.nextDueDate)) {
    throw new Error('Next due date must use YYYY-MM-DD format.');
  }
  return {
    title,
    type: input.type,
    amount,
    category,
    paymentMethod: input.paymentMethod,
    frequency: input.frequency,
    nextDueDate: input.nextDueDate,
    active: Boolean(input.active),
  };
}

export async function ensureBakeryProfile(ownerId: string, fallbackName: string): Promise<BakeryProfile> {
  const profilePath = `bakeries/${ownerId}`;
  const ref = doc(db, 'bakeries', ownerId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as BakeryProfile;
    }
    const cleanName = clampString(fallbackName || 'My Bakery', FIELD_LIMITS.bakeryName.max) || 'My Bakery';
    const newProfile = {
      ownerId,
      bakeryName: cleanName,
      currency: 'USD' as CurrencyCode,
      monthlyProfitTarget: 4500,
      sampleDataSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    const createdSnap = await getDoc(ref);
    return createdSnap.data() as BakeryProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function updateBakerySettings(
  ownerId: string,
  updates: { bakeryName: string; currency: CurrencyCode; monthlyProfitTarget: number }
): Promise<void> {
  const path = `bakeries/${ownerId}`;
  const cleanName = clampString(updates.bakeryName, FIELD_LIMITS.bakeryName.max);
  if (!cleanName) {
    throw new Error('Bakery name cannot be empty.');
  }
  const target = Math.max(0, Math.min(FIELD_LIMITS.monthlyProfitTarget.max, Math.round(updates.monthlyProfitTarget * 100) / 100));
  try {
    await updateDoc(doc(db, 'bakeries', ownerId), {
      bakeryName: cleanName,
      currency: updates.currency,
      monthlyProfitTarget: target,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllBakeryData(ownerId: string): Promise<{
  transactions: TransactionRecord[];
  budgets: CategoryBudgetRecord[];
  recurring: RecurringItemRecord[];
}> {
  const txPath = `bakeries/${ownerId}/transactions`;
  const budgetPath = `bakeries/${ownerId}/budgets`;
  const recPath = `bakeries/${ownerId}/recurring`;

  let transactions: TransactionRecord[] = [];
  let budgets: CategoryBudgetRecord[] = [];
  let recurring: RecurringItemRecord[] = [];

  try {
    const txSnap = await getDocs(
      query(
        collection(db, 'bakeries', ownerId, 'transactions'),
        where('ownerId', '==', ownerId),
        orderBy('date', 'desc'),
        limit(300)
      )
    );
    transactions = txSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TransactionRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, txPath);
  }

  try {
    const bSnap = await getDocs(
      query(collection(db, 'bakeries', ownerId, 'budgets'), where('ownerId', '==', ownerId), limit(50))
    );
    budgets = bSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryBudgetRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, budgetPath);
  }

  try {
    const rSnap = await getDocs(
      query(collection(db, 'bakeries', ownerId, 'recurring'), where('ownerId', '==', ownerId), limit(50))
    );
    recurring = rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecurringItemRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, recPath);
  }

  return { transactions, budgets, recurring };
}

export async function createTransaction(ownerId: string, input: TransactionInput): Promise<string> {
  const clean = sanitizeTransactionInput(input);
  const id = makeDocId('tx');
  const path = `bakeries/${ownerId}/transactions/${id}`;
  try {
    await setDoc(doc(db, 'bakeries', ownerId, 'transactions', id), {
      ownerId,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  ownerId: string,
  transactionId: string,
  input: TransactionInput
): Promise<void> {
  const clean = sanitizeTransactionInput(input);
  const path = `bakeries/${ownerId}/transactions/${transactionId}`;
  try {
    await updateDoc(doc(db, 'bakeries', ownerId, 'transactions', transactionId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(ownerId: string, transactionId: string): Promise<void> {
  const path = `bakeries/${ownerId}/transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, 'bakeries', ownerId, 'transactions', transactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCategoryBudget(
  ownerId: string,
  category: string,
  type: EntryType,
  monthlyLimit: number
): Promise<void> {
  const budgetId = slugifyCategoryId(`${type}_${category}`);
  const cleanCategory = clampString(category, FIELD_LIMITS.category.max);
  const cleanLimit = Math.max(0, Math.min(FIELD_LIMITS.amount.max, Math.round(monthlyLimit * 100) / 100));
  const path = `bakeries/${ownerId}/budgets/${budgetId}`;
  const ref = doc(db, 'bakeries', ownerId, 'budgets', budgetId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        monthlyLimit: cleanLimit,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId,
        category: cleanCategory,
        type,
        monthlyLimit: cleanLimit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createRecurringItem(ownerId: string, input: RecurringItemInput): Promise<string> {
  const clean = sanitizeRecurringInput(input);
  const id = makeDocId('rec');
  const path = `bakeries/${ownerId}/recurring/${id}`;
  try {
    await setDoc(doc(db, 'bakeries', ownerId, 'recurring', id), {
      ownerId,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecurringItem(
  ownerId: string,
  recurringId: string,
  input: RecurringItemInput
): Promise<void> {
  const clean = sanitizeRecurringInput(input);
  const path = `bakeries/${ownerId}/recurring/${recurringId}`;
  try {
    await updateDoc(doc(db, 'bakeries', ownerId, 'recurring', recurringId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleRecurringActive(
  ownerId: string,
  recurringId: string,
  active: boolean
): Promise<void> {
  const path = `bakeries/${ownerId}/recurring/${recurringId}`;
  try {
    await updateDoc(doc(db, 'bakeries', ownerId, 'recurring', recurringId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecurringItem(ownerId: string, recurringId: string): Promise<void> {
  const path = `bakeries/${ownerId}/recurring/${recurringId}`;
  try {
    await deleteDoc(doc(db, 'bakeries', ownerId, 'recurring', recurringId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function postRecurringTransaction(
  ownerId: string,
  item: RecurringItemRecord,
  dateISO: string
): Promise<string> {
  const txId = makeDocId('tx');
  const nextDate = advanceDueDate(item.nextDueDate, item.frequency);
  const path = `bakeries/${ownerId}/transactions/${txId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'bakeries', ownerId, 'transactions', txId), {
      ownerId,
      type: item.type,
      amount: item.amount,
      date: dateISO,
      description: item.title,
      category: item.category,
      paymentMethod: item.paymentMethod,
      reference: `REC-${item.frequency.toUpperCase().slice(0, 3)}`,
      notes: `Recorded from recurring schedule (${item.frequency}).`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'bakeries', ownerId, 'recurring', item.id), {
      nextDueDate: nextDate,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return txId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Explicitly user-triggered one-time sample dataset (8 transactions + 2 recurring items = 10 docs total).
 */
export async function seedSampleBakeryWeek(ownerId: string): Promise<void> {
  const path = `bakeries/${ownerId}`;
  try {
    const batch = writeBatch(db);

    const sampleTransactions: TransactionInput[] = [
      {
        type: 'income',
        amount: 642.5,
        date: offsetDateISO(0),
        description: 'Morning Counter & Pastry Sales',
        category: 'Counter Sales',
        paymentMethod: 'Card',
        reference: 'POS-1048',
        notes: 'Sourdough boules, croissants, and espresso pairing.',
      },
      {
        type: 'income',
        amount: 485.0,
        date: offsetDateISO(-1),
        description: 'Weekend Farmers Market Booth',
        category: 'Farmers Market',
        paymentMethod: 'Cash',
        reference: 'MKT-024',
        notes: 'Sold out 60 country loaves and focaccia slabs.',
      },
      {
        type: 'income',
        amount: 320.0,
        date: offsetDateISO(-2),
        description: 'Three-Tier Vanilla Berry Wedding Cake',
        category: 'Custom Cakes',
        paymentMethod: 'Bank Transfer',
        reference: 'INV-882',
        notes: 'Final balance paid on pickup.',
      },
      {
        type: 'income',
        amount: 510.0,
        date: offsetDateISO(-4),
        description: 'Elm Street Cafe Weekly Bread Order',
        category: 'Wholesale Orders',
        paymentMethod: 'Bank Transfer',
        reference: 'WS-419',
        notes: '40 brioche buns, 25 sourdough loaves.',
      },
      {
        type: 'expense',
        amount: 274.8,
        date: offsetDateISO(-1),
        description: 'Artisan Mill Bread Flour (12 Bags)',
        category: 'Ingredients & Flour',
        paymentMethod: 'Bank Transfer',
        reference: 'AM-7721',
        notes: 'Organic high-protein bread and rye flour.',
      },
      {
        type: 'expense',
        amount: 168.4,
        date: offsetDateISO(-2),
        description: 'Cultured Butter & Pasture Eggs',
        category: 'Dairy & Eggs',
        paymentMethod: 'Card',
        reference: 'DF-309',
        notes: 'Lamination butter blocks for croissants.',
      },
      {
        type: 'expense',
        amount: 94.25,
        date: offsetDateISO(-3),
        description: 'Kraft Pastry Boxes & Wax Sleeves',
        category: 'Packaging & Boxes',
        paymentMethod: 'Card',
        reference: 'PK-118',
        notes: '500 stamped baguette bags and cake boards.',
      },
      {
        type: 'expense',
        amount: 460.0,
        date: offsetDateISO(-5),
        description: 'Part-Time Baker & Counter Shifts',
        category: 'Staff Wages',
        paymentMethod: 'Bank Transfer',
        reference: 'PAY-W12',
        notes: 'Weekly weekend helper payroll.',
      },
    ];

    for (let i = 0; i < sampleTransactions.length; i += 1) {
      const id = `sample_tx_${i + 1}`;
      batch.set(doc(db, 'bakeries', ownerId, 'transactions', id), {
        ownerId,
        ...sampleTransactions[i],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'bakeries', ownerId, 'recurring', 'sample_rec_rent'), {
      ownerId,
      title: 'Bakery Kitchen Rent',
      type: 'expense',
      amount: 1850,
      category: 'Rent & Lease',
      paymentMethod: 'Bank Transfer',
      frequency: 'Monthly',
      nextDueDate: offsetDateISO(12),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'bakeries', ownerId, 'recurring', 'sample_rec_wholesale'), {
      ownerId,
      title: 'Elm Street Cafe Standing Order',
      type: 'income',
      amount: 510,
      category: 'Wholesale Orders',
      paymentMethod: 'Bank Transfer',
      frequency: 'Weekly',
      nextDueDate: offsetDateISO(3),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'bakeries', ownerId), {
      sampleDataSeeded: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
