import {useEffect, useMemo, useState} from 'react';
import {
  fetchDailySummariesByMonth,
  subscribeToMonthDailySummaries,
} from '../services/dailySummaryService';
import {fetchExpensesByMonth} from '../services/expenseService';
import {fetchOrdersForReportRange} from '../services/orderService';
import {fetchPaidPayrollForMonths} from '../services/payrollService';
import {
  DailySummary,
  Expense,
  Order,
  PayrollSlip,
  Product,
} from '../types/models';
import {
  getCurrentMonthKey,
  getMonthDateRange,
  getPrevMonthKey,
} from '../utils/attendance';
import {roundTND} from '../utils/units';

export interface DashboardMonthMetrics {
  currentMonthKey: string;
  prevMonthKey: string;
  monthSales: number;
  monthCogs: number;
  monthExpenses: number;
  monthPaidPayroll: number;
  monthNetProfit: number;
  prevMonthSales: number;
  prevMonthExpenses: number;
  prevMonthNetProfit: number;
  salesChangePercent: number | null;
  loading: boolean;
}

export function useDashboardFinancials(params: {
  cafeId: string | undefined;
  currentMonthExpenses: Expense[];
  currentMonthPayroll: PayrollSlip[];
  products: Product[];
  enabled: boolean;
}): DashboardMonthMetrics {
  const {cafeId, currentMonthExpenses, currentMonthPayroll, products, enabled} = params;
  const currentMonthKey = getCurrentMonthKey();
  const prevMonthKey = getPrevMonthKey(currentMonthKey);

  const [currentSummaries, setCurrentSummaries] = useState<DailySummary[]>([]);
  const [prevSummaries, setPrevSummaries] = useState<DailySummary[]>([]);
  const [prevExpenses, setPrevExpenses] = useState<Expense[]>([]);
  const [prevPaidPayroll, setPrevPaidPayroll] = useState<PayrollSlip[]>([]);
  const [currentFallbackOrders, setCurrentFallbackOrders] = useState<Order[]>([]);
  const [prevFallbackOrders, setPrevFallbackOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setCurrentSummaries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToMonthDailySummaries(
      cafeId,
      currentMonthKey,
      (list) => {
        setCurrentSummaries(list);
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => unsub();
  }, [cafeId, currentMonthKey, enabled]);

  useEffect(() => {
    if (!enabled || !cafeId) return;
    let cancelled = false;

    const loadPrevAndFallback = async () => {
      try {
        const prevRange = getMonthDateRange(prevMonthKey);
        const curRange = getMonthDateRange(currentMonthKey);

        const [pSums, pExps, pPayroll, curOrders, prevOrders] = await Promise.all([
          fetchDailySummariesByMonth(cafeId, prevMonthKey),
          fetchExpensesByMonth(cafeId, prevMonthKey),
          fetchPaidPayrollForMonths(cafeId, [prevMonthKey]),
          fetchOrdersForReportRange({
            cafeId,
            startDateKey: curRange.startDateKey,
            endDateKey: curRange.endDateKey,
          }),
          fetchOrdersForReportRange({
            cafeId,
            startDateKey: prevRange.startDateKey,
            endDateKey: prevRange.endDateKey,
          }),
        ]);

        if (cancelled) return;
        setPrevSummaries(pSums);
        setPrevExpenses(pExps);
        setPrevPaidPayroll(pPayroll);
        setCurrentFallbackOrders(curOrders);
        setPrevFallbackOrders(prevOrders);
      } catch {
        // Non-fatal fallback
      }
    };

    void loadPrevAndFallback();
    return () => {
      cancelled = true;
    };
  }, [cafeId, currentMonthKey, prevMonthKey, enabled]);

  return useMemo(() => {
    const productCostMap = new Map(products.map((p) => [p.id, Number(p.computedCost || 0)]));

    const computeMonthSalesAndCogs = (
      summaries: DailySummary[],
      ordersFallback: Order[]
    ): {sales: number; cogs: number} => {
      const sumByDate = new Map(summaries.map((s) => [s.dateKey, s]));
      const fallbackByDate = new Map<string, {sales: number; cogs: number}>();

      for (const order of ordersFallback) {
        if (order.status !== 'completed') continue;
        const entry = fallbackByDate.get(order.dateKey) || {sales: 0, cogs: 0};
        entry.sales = roundTND(entry.sales + order.totalAmount);
        for (const it of order.items) {
          const unitCost =
            typeof it.costAtSale === 'number'
              ? Number(it.costAtSale)
              : productCostMap.get(it.productId) || 0;
          entry.cogs = roundTND(entry.cogs + unitCost * Number(it.quantity || 0));
        }
        fallbackByDate.set(order.dateKey, entry);
      }

      const allDates = new Set<string>([
        ...Array.from(sumByDate.keys()),
        ...Array.from(fallbackByDate.keys()),
      ]);

      let sales = 0;
      let cogs = 0;
      for (const dk of allDates) {
        const s = sumByDate.get(dk);
        if (s) {
          sales = roundTND(sales + s.totalSales);
          cogs = roundTND(cogs + s.totalCost);
        } else {
          const f = fallbackByDate.get(dk);
          if (f) {
            sales = roundTND(sales + f.sales);
            cogs = roundTND(cogs + f.cogs);
          }
        }
      }
      return {sales, cogs};
    };

    const cur = computeMonthSalesAndCogs(currentSummaries, currentFallbackOrders);
    const prev = computeMonthSalesAndCogs(prevSummaries, prevFallbackOrders);

    const monthExpenses = roundTND(
      currentMonthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0)
    );
    const monthPaidPayroll = roundTND(
      currentMonthPayroll
        .filter((s) => s.monthKey === currentMonthKey && s.status === 'paid')
        .reduce((sum, s) => sum + Number(s.netSalary || 0), 0)
    );
    const monthNetProfit = roundTND(
      cur.sales - cur.cogs - monthExpenses - monthPaidPayroll
    );

    const prevMonthExpenses = roundTND(
      prevExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0)
    );
    const prevPaidPayrollTotal = roundTND(
      prevPaidPayroll.reduce((sum, s) => sum + Number(s.netSalary || 0), 0)
    );
    const prevMonthNetProfit = roundTND(
      prev.sales - prev.cogs - prevMonthExpenses - prevPaidPayrollTotal
    );

    const salesChangePercent =
      prev.sales > 0
        ? Math.round(((cur.sales - prev.sales) / prev.sales) * 1000) / 10
        : null;

    return {
      currentMonthKey,
      prevMonthKey,
      monthSales: cur.sales,
      monthCogs: cur.cogs,
      monthExpenses,
      monthPaidPayroll,
      monthNetProfit,
      prevMonthSales: prev.sales,
      prevMonthExpenses,
      prevMonthNetProfit,
      salesChangePercent,
      loading,
    };
  }, [
    products,
    currentSummaries,
    prevSummaries,
    currentFallbackOrders,
    prevFallbackOrders,
    currentMonthExpenses,
    currentMonthPayroll,
    currentMonthKey,
    prevMonthKey,
    prevExpenses,
    prevPaidPayroll,
    loading,
  ]);
}
