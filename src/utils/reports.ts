import {
  DailySummary,
  Expense,
  InventoryItem,
  LanguageCode,
  Order,
  PayrollSlip,
  Product,
  ProductCategory,
  StockMovement,
} from '../types/models';
import {getLocalizedName} from './formatters';
import {roundQty, roundTND} from './units';

export interface ProductSalesRow {
  productId: string;
  name: string;
  categoryId: string;
  quantity: number;
  revenue: number;
  cogs: number;
}

export interface CategorySalesRow {
  categoryId: string;
  name: string;
  quantity: number;
  revenue: number;
}

export interface WorkerSalesRow {
  workerUid: string;
  workerUsername: string;
  ordersCount: number;
  revenue: number;
}

export interface HourlySalesRow {
  hour: number;
  label: string;
  ordersCount: number;
  revenue: number;
}

export interface ExpenseCategoryBreakdownRow {
  categoryId: string;
  name: string;
  amount: number;
  count: number;
}

export interface InventoryMovementSummaryRow {
  itemId: string;
  itemName: string;
  unit: string;
  quantity: number;
  estimatedCost: number;
}

export interface ReportSummaryBundle {
  completedOrdersCount: number;
  cancelledOrdersCount: number;
  totalSales: number;
  cancelledAmount: number;
  totalCogs: number;
  grossProfit: number;
  totalExpenses: number;
  paidPayrollTotal: number;
  netProfit: number;
  totalItemsSold: number;
  averageOrderValue: number;
  byProduct: ProductSalesRow[];
  byCategory: CategorySalesRow[];
  byWorker: WorkerSalesRow[];
  byHour: HourlySalesRow[];
  expensesByCategory: ExpenseCategoryBreakdownRow[];
  consumptionRows: InventoryMovementSummaryRow[];
  wasteRows: InventoryMovementSummaryRow[];
  lowStockItems: InventoryItem[];
  negativeStockItems: InventoryItem[];
  inventoryValuation: number;
  usedDailySummariesCount: number;
}

export function buildReportData(params: {
  orders: Order[];
  dailySummaries: DailySummary[];
  useDailySummariesForTotals: boolean;
  products: Product[];
  categories: ProductCategory[];
  inventoryItems: InventoryItem[];
  stockMovements: StockMovement[];
  expenses: Expense[];
  paidPayrollSlips: PayrollSlip[];
  language: LanguageCode;
  uncategorizedLabel: string;
}): ReportSummaryBundle {
  const {
    orders,
    dailySummaries,
    useDailySummariesForTotals,
    products,
    categories,
    inventoryItems,
    stockMovements,
    expenses,
    paidPayrollSlips,
    language,
    uncategorizedLabel,
  } = params;

  const productMap = new Map(products.map((p) => [p.id, p]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const invMap = new Map(inventoryItems.map((i) => [i.id, i]));

  const productAgg = new Map<string, ProductSalesRow>();
  const categoryAgg = new Map<string, CategorySalesRow>();
  const workerAgg = new Map<string, WorkerSalesRow>();
  const hourAgg = new Map<number, HourlySalesRow>();

  let ordersTotalSales = 0;
  let ordersTotalCogs = 0;
  let ordersCompletedCount = 0;
  let ordersCancelledCount = 0;
  let ordersCancelledAmount = 0;
  let ordersItemsSold = 0;

  // Track dateKeys covered by pre-aggregated dailySummaries
  const summaryByDateKey = new Map(dailySummaries.map((s) => [s.dateKey, s]));

  // Always compute per-date order totals as fallback for pre-Phase-5 orders without summaries
  const orderTotalsByDate = new Map<
    string,
    {
      sales: number;
      cogs: number;
      completedCount: number;
      cancelledCount: number;
      cancelledAmount: number;
      itemsSold: number;
    }
  >();

  for (const order of orders) {
    const dEntry = orderTotalsByDate.get(order.dateKey) || {
      sales: 0,
      cogs: 0,
      completedCount: 0,
      cancelledCount: 0,
      cancelledAmount: 0,
      itemsSold: 0,
    };

    if (order.status === 'cancelled') {
      ordersCancelledCount += 1;
      ordersCancelledAmount = roundTND(ordersCancelledAmount + order.totalAmount);
      dEntry.cancelledCount += 1;
      dEntry.cancelledAmount = roundTND(dEntry.cancelledAmount + order.totalAmount);
      orderTotalsByDate.set(order.dateKey, dEntry);
      continue;
    }

    ordersCompletedCount += 1;
    ordersTotalSales = roundTND(ordersTotalSales + order.totalAmount);
    dEntry.completedCount += 1;
    dEntry.sales = roundTND(dEntry.sales + order.totalAmount);

    // Worker breakdown
    const wExisting = workerAgg.get(order.workerUid) || {
      workerUid: order.workerUid,
      workerUsername: order.workerUsername || '—',
      ordersCount: 0,
      revenue: 0,
    };
    wExisting.ordersCount += 1;
    wExisting.revenue = roundTND(wExisting.revenue + order.totalAmount);
    workerAgg.set(order.workerUid, wExisting);

    // Hourly breakdown
    if (order.createdAt) {
      const hr = order.createdAt.getHours();
      const hExisting = hourAgg.get(hr) || {
        hour: hr,
        label: `${String(hr).padStart(2, '0')}:00`,
        ordersCount: 0,
        revenue: 0,
      };
      hExisting.ordersCount += 1;
      hExisting.revenue = roundTND(hExisting.revenue + order.totalAmount);
      hourAgg.set(hr, hExisting);
    }

    // Items / Product / Category / COGS
    for (const item of order.items) {
      const qty = Number(item.quantity || 0);
      ordersItemsSold += qty;
      dEntry.itemsSold += qty;

      const prod = productMap.get(item.productId);
      const unitCogs =
        typeof item.costAtSale === 'number'
          ? Number(item.costAtSale)
          : prod
            ? Number(prod.computedCost || 0)
            : 0;
      const lineCogs = roundTND(unitCogs * qty);
      ordersTotalCogs = roundTND(ordersTotalCogs + lineCogs);
      dEntry.cogs = roundTND(dEntry.cogs + lineCogs);

      const catId = prod?.categoryId || 'uncategorized';
      const pName = getLocalizedName(item, language);
      const pRow = productAgg.get(item.productId) || {
        productId: item.productId,
        name: pName,
        categoryId: catId,
        quantity: 0,
        revenue: 0,
        cogs: 0,
      };
      pRow.quantity += qty;
      pRow.revenue = roundTND(pRow.revenue + item.lineTotal);
      pRow.cogs = roundTND(pRow.cogs + lineCogs);
      productAgg.set(item.productId, pRow);

      const catObj = categoryMap.get(catId);
      const catName = catObj ? getLocalizedName(catObj, language) : uncategorizedLabel;
      const cRow = categoryAgg.get(catId) || {
        categoryId: catId,
        name: catName,
        quantity: 0,
        revenue: 0,
      };
      cRow.quantity += qty;
      cRow.revenue = roundTND(cRow.revenue + item.lineTotal);
      categoryAgg.set(catId, cRow);
    }

    orderTotalsByDate.set(order.dateKey, dEntry);
  }

  let totalSales = ordersTotalSales;
  let totalCogs = ordersTotalCogs;
  let completedOrdersCount = ordersCompletedCount;
  let cancelledOrdersCount = ordersCancelledCount;
  let cancelledAmount = ordersCancelledAmount;
  let totalItemsSold = ordersItemsSold;
  let usedDailySummariesCount = 0;

  if (useDailySummariesForTotals && dailySummaries.length > 0) {
    const allDates = new Set<string>([
      ...Array.from(summaryByDateKey.keys()),
      ...Array.from(orderTotalsByDate.keys()),
    ]);
    totalSales = 0;
    totalCogs = 0;
    completedOrdersCount = 0;
    cancelledOrdersCount = 0;
    cancelledAmount = 0;
    totalItemsSold = 0;

    for (const dateKey of allDates) {
      const sum = summaryByDateKey.get(dateKey);
      if (sum) {
        usedDailySummariesCount += 1;
        totalSales = roundTND(totalSales + sum.totalSales);
        totalCogs = roundTND(totalCogs + sum.totalCost);
        completedOrdersCount += sum.completedOrdersCount;
        cancelledOrdersCount += sum.cancelledOrdersCount;
        cancelledAmount = roundTND(cancelledAmount + sum.cancelledAmount);
        totalItemsSold += sum.totalItemsSold;
      } else {
        const fallback = orderTotalsByDate.get(dateKey);
        if (fallback) {
          totalSales = roundTND(totalSales + fallback.sales);
          totalCogs = roundTND(totalCogs + fallback.cogs);
          completedOrdersCount += fallback.completedCount;
          cancelledOrdersCount += fallback.cancelledCount;
          cancelledAmount = roundTND(cancelledAmount + fallback.cancelledAmount);
          totalItemsSold += fallback.itemsSold;
        }
      }
    }
  }

  // Expenses breakdown
  let totalExpenses = 0;
  const expCatAgg = new Map<string, ExpenseCategoryBreakdownRow>();
  for (const exp of expenses) {
    totalExpenses = roundTND(totalExpenses + exp.amount);
    const catName =
      language === 'en'
        ? exp.categoryNameEn || exp.categoryNameAr
        : language === 'fr'
        ? exp.categoryNameFr || exp.categoryNameAr
        : exp.categoryNameAr;
    const row = expCatAgg.get(exp.categoryId) || {
      categoryId: exp.categoryId,
      name: catName || uncategorizedLabel,
      amount: 0,
      count: 0,
    };
    row.amount = roundTND(row.amount + exp.amount);
    row.count += 1;
    expCatAgg.set(exp.categoryId, row);
  }

  // Paid payroll salaries directly from payroll collection
  const paidPayrollTotal = roundTND(
    paidPayrollSlips.reduce((sum, s) => sum + Number(s.netSalary || 0), 0)
  );

  const grossProfit = roundTND(totalSales - totalCogs);
  const netProfit = roundTND(totalSales - totalCogs - totalExpenses - paidPayrollTotal);
  const averageOrderValue =
    completedOrdersCount > 0 ? roundTND(totalSales / completedOrdersCount) : 0;

  // Inventory consumption (sale) and waste (waste)
  const consumptionMap = new Map<string, InventoryMovementSummaryRow>();
  const wasteMap = new Map<string, InventoryMovementSummaryRow>();

  for (const mv of stockMovements) {
    if (mv.type !== 'sale' && mv.type !== 'waste') continue;
    const qtyAbs = roundQty(Math.abs(mv.quantityDelta));
    if (qtyAbs <= 0) continue;
    const invItem = invMap.get(mv.itemId);
    const estCost = invItem ? roundTND(qtyAbs * invItem.unitCost) : 0;
    const targetMap = mv.type === 'sale' ? consumptionMap : wasteMap;
    const existing = targetMap.get(mv.itemId) || {
      itemId: mv.itemId,
      itemName: mv.itemName,
      unit: mv.unit,
      quantity: 0,
      estimatedCost: 0,
    };
    existing.quantity = roundQty(existing.quantity + qtyAbs);
    existing.estimatedCost = roundTND(existing.estimatedCost + estCost);
    targetMap.set(mv.itemId, existing);
  }

  const lowStockItems = inventoryItems.filter(
    (it) => it.currentQty >= 0 && it.currentQty <= it.minThreshold
  );
  const negativeStockItems = inventoryItems.filter((it) => it.currentQty < 0);
  const inventoryValuation = roundTND(
    inventoryItems.reduce(
      (sum, it) => sum + Math.max(0, Number(it.currentQty || 0)) * Number(it.unitCost || 0),
      0
    )
  );

  return {
    completedOrdersCount,
    cancelledOrdersCount,
    totalSales,
    cancelledAmount,
    totalCogs,
    grossProfit,
    totalExpenses,
    paidPayrollTotal,
    netProfit,
    totalItemsSold,
    averageOrderValue,
    byProduct: Array.from(productAgg.values()).sort((a, b) => b.revenue - a.revenue),
    byCategory: Array.from(categoryAgg.values()).sort((a, b) => b.revenue - a.revenue),
    byWorker: Array.from(workerAgg.values()).sort((a, b) => b.revenue - a.revenue),
    byHour: Array.from(hourAgg.values()).sort((a, b) => b.revenue - a.revenue),
    expensesByCategory: Array.from(expCatAgg.values()).sort((a, b) => b.amount - a.amount),
    consumptionRows: Array.from(consumptionMap.values()).sort(
      (a, b) => b.estimatedCost - a.estimatedCost
    ),
    wasteRows: Array.from(wasteMap.values()).sort(
      (a, b) => b.estimatedCost - a.estimatedCost
    ),
    lowStockItems,
    negativeStockItems,
    inventoryValuation,
    usedDailySummariesCount,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates UTF-8 CSV with BOM (\uFEFF) so Arabic/French Excel opens cleanly.
 */
export function buildCsvContent(headers: string[], rows: (string | number)[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadHtmlReportFile(filename: string, htmlContent: string): void {
  const blob = new Blob([htmlContent], {type: 'text/html;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
