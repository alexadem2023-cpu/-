import {useEffect, useRef, useState} from 'react';
import {
  ensureDefaultExpenseCategories,
  subscribeToExpenseCategories,
  subscribeToMonthExpenses,
  subscribeToRecurringExpenses,
  syncMonthlyRecurringExpenses,
} from '../services/expenseService';
import {
  Expense,
  ExpenseCategory,
  RecurringExpense,
  UserAccount,
} from '../types/models';
import {getCurrentMonthKey} from '../utils/attendance';

export function useExpenseCategories(
  adminUser: UserAccount | null,
  enabled: boolean
) {
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(enabled);
  const ensuredRef = useRef<string | null>(null);

  useEffect(() => {
    const cafeId = adminUser?.cafeId;
    if (!enabled || !cafeId) {
      setCategories([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    if (adminUser && ensuredRef.current !== cafeId) {
      ensuredRef.current = cafeId;
      void ensureDefaultExpenseCategories(adminUser).catch(() => {
        ensuredRef.current = null;
      });
    }

    const unsub = subscribeToExpenseCategories(
      cafeId,
      (list) => {
        setCategories(list);
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => unsub();
  }, [adminUser, enabled]);

  return {categories, loading};
}

export function useMonthExpenses(
  cafeId: string | undefined,
  monthKey: string = getCurrentMonthKey(),
  enabled: boolean = true
) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled || !cafeId || !monthKey) {
      setExpenses([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToMonthExpenses(
      cafeId,
      monthKey,
      (list) => {
        setExpenses(list);
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => unsub();
  }, [cafeId, monthKey, enabled]);

  return {expenses, loading};
}

export function useRecurringExpenses(
  cafeId: string | undefined,
  enabled: boolean
) {
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setRecurringExpenses([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToRecurringExpenses(
      cafeId,
      (list) => {
        setRecurringExpenses(list);
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => unsub();
  }, [cafeId, enabled]);

  return {recurringExpenses, loading};
}

export function useAutoSyncRecurring(params: {
  adminUser: UserAccount | null;
  recurringExpenses: RecurringExpense[];
  monthKey?: string;
  enabled: boolean;
}) {
  const {
    adminUser,
    recurringExpenses,
    monthKey = getCurrentMonthKey(),
    enabled,
  } = params;
  const syncedSignatureRef = useRef<string>('');

  useEffect(() => {
    if (!enabled || !adminUser || recurringExpenses.length === 0) return;
    const activeIds = recurringExpenses
      .filter((r) => r.isActive)
      .map((r) => r.id)
      .sort()
      .join(',');
    if (!activeIds) return;

    const sig = `${adminUser.cafeId}_${monthKey}_${activeIds}`;
    if (syncedSignatureRef.current === sig) return;
    syncedSignatureRef.current = sig;

    void syncMonthlyRecurringExpenses({
      adminUser,
      recurringList: recurringExpenses,
      monthKey,
      respectDayOfMonth: true,
    }).catch(() => {
      syncedSignatureRef.current = '';
    });
  }, [adminUser, recurringExpenses, monthKey, enabled]);
}
