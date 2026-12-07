export type UserRole = 'admin' | 'worker';
export type AccountStatus = 'active' | 'suspended';
export type CafeStatus = 'active' | 'suspended';
export type LanguageCode = 'ar' | 'en' | 'fr';
export type ThemeMode = 'light' | 'dark';

export interface Cafe {
  cafeId: string;
  cafeCode: string;
  name: string;
  currency: 'TND';
  paymentMethod: 'cash_only';
  status: CafeStatus;
  isLegacyEmail: boolean;
  ownerUid: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface OwnerAccount {
  uid: string;
  createdAt: Date | null;
}

export interface CafeCodeLookup {
  cafeCode: string;
  cafeId: string;
  status: CafeStatus;
  isLegacyEmail: boolean;
  updatedAt: Date | null;
}

export interface UserAccount {
  uid: string;
  cafeId: string;
  fullName: string;
  username: string;
  email?: string;
  role: UserRole;
  phone: string;
  monthlySalary: number;
  shiftId: string;
  restDays: number[]; // 0 (Sunday) .. 6 (Saturday)
  status: AccountStatus;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AdminInvite {
  email: string;
  invitedBy: string;
  createdAt: Date | null;
  expiresAt: Date | null;
  status: 'pending';
}

export interface Shift {
  id: string;
  cafeId: string;
  name: string;
  startTime: string;
  endTime: string;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type AuditAction =
  | 'BOOTSTRAP_ADMIN'
  | 'CREATE_ACCOUNT'
  | 'UPDATE_ACCOUNT'
  | 'SUSPEND_ACCOUNT'
  | 'ACTIVATE_ACCOUNT'
  | 'RESET_PASSWORD'
  | 'DELETE_ACCOUNT'
  | 'CREATE_SHIFT'
  | 'UPDATE_SHIFT'
  | 'DELETE_SHIFT'
  | 'CREATE_INVENTORY_ITEM'
  | 'UPDATE_INVENTORY_ITEM'
  | 'DELETE_INVENTORY_ITEM'
  | 'STOCK_SUPPLY'
  | 'STOCK_WASTE'
  | 'STOCK_ADJUSTMENT'
  | 'CREATE_CATEGORY'
  | 'DELETE_CATEGORY'
  | 'CREATE_PRODUCT'
  | 'UPDATE_PRODUCT'
  | 'DELETE_PRODUCT'
  | 'REQUEST_CANCEL'
  | 'APPROVE_CANCEL'
  | 'REJECT_CANCEL'
  | 'CANCEL_ORDER'
  | 'SEED_DEMO_DATA'
  | 'UPDATE_WIFI_SETTINGS'
  | 'MANUAL_ATTENDANCE_CREATE'
  | 'MANUAL_ATTENDANCE_UPDATE'
  | 'MANUAL_ATTENDANCE_DELETE'
  | 'GENERATE_PAYROLL_DRAFTS'
  | 'UPDATE_PAYROLL_DRAFT'
  | 'APPROVE_PAYROLL'
  | 'UNAPPROVE_PAYROLL'
  | 'PAY_PAYROLL'
  | 'CANCEL_PAYROLL_PAYMENT'
  | 'CREATE_ADVANCE'
  | 'UPDATE_ADVANCE_INSTALLMENT'
  | 'DEFER_ADVANCE_MONTH'
  | 'CLOSE_ADVANCE'
  | 'APPROVE_ADVANCE_REQUEST'
  | 'REJECT_ADVANCE_REQUEST'
  | 'SEED_PAYROLL_DEMO'
  | 'CREATE_EXPENSE_CATEGORY'
  | 'UPDATE_EXPENSE_CATEGORY'
  | 'CREATE_EXPENSE'
  | 'UPDATE_EXPENSE'
  | 'DELETE_EXPENSE'
  | 'CREATE_RECURRING_EXPENSE'
  | 'UPDATE_RECURRING_EXPENSE'
  | 'DELETE_RECURRING_EXPENSE'
  | 'AUTO_GENERATE_RECURRING_EXPENSE'
  | 'SEED_EXPENSES_DEMO'
  | 'CREATE_SHIFT_CLOSING'
  | 'UPDATE_SHIFT_CLOSING'
  | 'REBUILD_DAILY_SUMMARIES'
  | 'EXPORT_BACKUP'
  | 'CREATE_CAFE'
  | 'UPDATE_CAFE'
  | 'TOGGLE_CAFE_STATUS'
  | 'CREATE_ADMIN_INVITE'
  | 'CANCEL_ADMIN_INVITE'
  | 'CLAIM_ADMIN_INVITE'
  | 'CREATE_CUSTOMER'
  | 'UPDATE_CUSTOMER'
  | 'DELETE_CUSTOMER'
  | 'CUSTOMER_DEBT_PAYMENT'
  | 'UPDATE_CREDIT_SETTINGS';

export interface AuditLogEntry {
  id: string;
  cafeId: string;
  action: AuditAction;
  targetUid: string;
  targetUsername: string;
  performedByUid: string;
  performedByUsername: string;
  details: string;
  createdAt: Date | null;
}

export interface CreateWorkerInput {
  fullName: string;
  username: string;
  password: string;
  phone: string;
  monthlySalary: number;
  shiftId: string;
  restDays: number[];
  status: AccountStatus;
}

export interface UpdateWorkerInput {
  fullName: string;
  phone: string;
  monthlySalary: number;
  shiftId: string;
  restDays: number[];
  status: AccountStatus;
}

export interface ShiftInput {
  name: string;
  startTime: string;
  endTime: string;
}

export type WifiConnectionErrorCode =
  | 'permission_denied'
  | 'gps_disabled'
  | 'wifi_disabled'
  | 'not_supported';

export interface ApprovedWifiNetwork {
  ssid: string;
  bssid: string;
}

export interface WifiNetworkInfo {
  ssid: string | null;
  bssid?: string | null;
  isWifiEnabled: boolean;
  permissionStatus?: 'granted' | 'denied' | 'location_disabled' | 'unknown';
  errorCode?: WifiConnectionErrorCode;
}

export interface WifiProvider {
  getCurrentNetwork(): Promise<WifiNetworkInfo>;
  isConnectedToCafe(expected?: string | ApprovedWifiNetwork[]): Promise<boolean>;
}

// --- Phase 2: Inventory, Products & Sales ---

export type InventoryUnit = 'kg' | 'g' | 'L' | 'ml' | 'piece';
export type StockMovementType = 'supply' | 'sale' | 'waste' | 'adjustment' | 'return';

export interface InventoryItem {
  id: string;
  cafeId: string;
  name: string;
  unit: InventoryUnit;
  currentQty: number;
  minThreshold: number;
  unitCost: number;
  lastMovementId: string;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface InventoryItemInput {
  name: string;
  unit: InventoryUnit;
  currentQty: number;
  minThreshold: number;
  unitCost: number;
}

export interface SupplyInput {
  quantity: number;
  totalCost: number;
  supplier: string;
  movementDate: string;
}

export interface WasteInput {
  quantity: number;
  reason: string;
}

export interface AdjustmentInput {
  newQty: number;
  reason: string;
}

export interface StockMovement {
  id: string;
  cafeId: string;
  itemId: string;
  itemName: string;
  type: StockMovementType;
  quantityDelta: number;
  unit: InventoryUnit;
  totalCost: number;
  supplier: string;
  reason: string;
  orderId: string;
  movementDate: string;
  performedByUid: string;
  performedByUsername: string;
  createdAt: Date | null;
}

export interface ProductCategory {
  id: string;
  cafeId: string;
  nameAr: string;
  nameEn: string;
  nameFr: string;
  sortOrder: number;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface CategoryInput {
  nameAr: string;
  nameEn: string;
  nameFr: string;
  sortOrder?: number;
}

export interface RecipeItem {
  itemId: string;
  quantity: number;
  unit: InventoryUnit;
}

export interface Product {
  id: string;
  cafeId: string;
  nameAr: string;
  nameEn: string;
  nameFr: string;
  categoryId: string;
  price: number;
  imageUrl: string;
  isActive: boolean;
  recipe: RecipeItem[];
  computedCost: number;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ProductInput {
  nameAr: string;
  nameEn: string;
  nameFr: string;
  categoryId: string;
  price: number;
  imageUrl: string;
  isActive: boolean;
  recipe: RecipeItem[];
}

export interface OrderItem {
  productId: string;
  nameAr: string;
  nameEn: string;
  nameFr: string;
  unitPrice: number;
  costAtSale?: number;
  quantity: number;
  lineTotal: number;
}

export type OrderStatus = 'completed' | 'cancelled';
export type OrderPaymentMethod = 'cash' | 'credit';

export interface Order {
  id: string;
  cafeId: string;
  dateKey: string;
  orderNumber: number;
  items: OrderItem[];
  totalAmount: number;
  totalCost?: number;
  isOfflineOrder?: boolean;
  paymentMethod: OrderPaymentMethod;
  customerId?: string;
  customerName?: string;
  note: string;
  status: OrderStatus;
  workerUid: string;
  workerUsername: string;
  shiftId: string;
  cancelReason: string;
  cancelledByUid: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type CancelRequestStatus = 'pending' | 'approved' | 'rejected';

export interface CancelRequest {
  id: string;
  cafeId: string;
  orderId: string;
  orderNumber: number;
  orderTotal: number;
  reason: string;
  status: CancelRequestStatus;
  requestedByUid: string;
  requestedByUsername: string;
  reviewedByUid: string;
  reviewedByUsername: string;
  reviewNote: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

// --- Phase 3: Wi-Fi Attendance & Settings ---

export type VerificationMethod = 'wifi_mock' | 'wifi_capacitor' | 'manual_admin';

export interface CafeAttendanceSettings {
  cafeId: string;
  allowedNetworks: ApprovedWifiNetwork[];
  lateToleranceMinutes: number;
  earlyLeaveToleranceMinutes: number;
  mockModeEnabled: boolean;
  autoAttendanceDeductionEnabled: boolean;
  latePenaltyPerMinute: number;
  absencePenaltyPerDay: number;
  shiftClosingDiffThreshold: number;
  defaultCustomerCreditLimit?: number;
  maxCustomerCreditLimit?: number;
  updatedBy: string;
  updatedAt: Date | null;
}

export interface CafeAttendanceSettingsInput {
  allowedNetworks: ApprovedWifiNetwork[];
  lateToleranceMinutes: number;
  earlyLeaveToleranceMinutes: number;
  mockModeEnabled: boolean;
  autoAttendanceDeductionEnabled: boolean;
  latePenaltyPerMinute: number;
  absencePenaltyPerDay: number;
  shiftClosingDiffThreshold?: number;
  defaultCustomerCreditLimit?: number;
  maxCustomerCreditLimit?: number;
}

export interface AttendanceRecord {
  id: string;
  cafeId: string;
  workerUid: string;
  workerUsername: string;
  workerFullName: string;
  shiftId: string;
  shiftName: string;
  shiftStartTime: string;
  shiftEndTime: string;
  dateKey: string;
  monthKey: string;
  checkInAt: Date | null;
  checkOutAt: Date | null;
  verificationMethod: VerificationMethod;
  ssid: string;
  bssid: string;
  isMock: boolean;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  workedMinutes: number;
  isManualEdit: boolean;
  manualEditReason: string;
  editedByUid: string;
  editedByUsername: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ManualAttendanceInput {
  workerUid: string;
  dateKey: string;
  checkInTime: string; // HH:mm
  checkOutTime: string; // HH:mm or empty if still open
  reason: string;
}

export type WorkerLiveStatus =
  | 'working'
  | 'not_arrived'
  | 'late'
  | 'checked_out'
  | 'absent';

export interface MonthlyWorkerSummary {
  worker: UserAccount;
  daysPresent: number;
  totalWorkedMinutes: number;
  totalLateMinutes: number;
  totalEarlyLeaveMinutes: number;
  absences: number;
}

// --- Phase 4: Payroll, Bonuses/Deductions & Advances ---

export type AdvanceStatus = 'active' | 'closed';
export type AdvanceRequestStatus = 'pending' | 'approved' | 'rejected';
export type PayrollStatus = 'draft' | 'approved' | 'paid';

export interface CashAdvance {
  id: string;
  cafeId: string;
  workerUid: string;
  workerUsername: string;
  workerFullName: string;
  totalAmount: number;
  remainingBalance: number;
  installmentAmount: number;
  installmentsCount: number;
  paidInstallmentsCount: number;
  advanceDate: string; // YYYY-MM-DD
  deferredMonths: string[]; // YYYY-MM[]
  note: string;
  status: AdvanceStatus;
  requestId: string;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface CreateAdvanceInput {
  workerUid: string;
  totalAmount: number;
  advanceDate: string;
  mode: 'by_count' | 'by_amount';
  installmentsCount: number;
  installmentAmount: number;
  note: string;
}

export interface AdvanceRequest {
  id: string;
  cafeId: string;
  workerUid: string;
  workerUsername: string;
  workerFullName: string;
  amount: number;
  installmentsCount: number;
  reason: string;
  status: AdvanceRequestStatus;
  reviewedByUid: string;
  reviewedByUsername: string;
  reviewNote: string;
  createdAdvanceId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface PayrollAdjustmentItem {
  id: string;
  type: 'bonus' | 'deduction';
  amount: number;
  reason: string;
  dateKey: string;
}

export interface AttendanceDeductionBreakdown {
  enabled: boolean;
  totalLateMinutes: number;
  latePenaltyPerMinute: number;
  lateDeductionAmount: number;
  absentDays: number;
  absencePenaltyPerDay: number;
  absenceDeductionAmount: number;
  totalCalculated: number;
  appliedAmount: number;
  overridden: boolean;
}

export interface PayrollAdvanceLine {
  advanceId: string;
  plannedAmount: number;
  deductedAmount: number;
  carriedOverAmount: number;
  note: string;
}

export interface PayrollSlip {
  id: string; // deterministic: `${workerUid}_${monthKey}`
  cafeId: string;
  workerUid: string;
  workerUsername: string;
  workerFullName: string;
  monthKey: string;
  workerReadKey: string; // `${workerUid}_${status}` for zero-index rule-safe worker queries
  baseSalary: number;
  bonuses: PayrollAdjustmentItem[];
  deductions: PayrollAdjustmentItem[];
  attendanceBreakdown: AttendanceDeductionBreakdown;
  advanceInstallments: PayrollAdvanceLine[];
  totalBonuses: number;
  totalManualDeductions: number;
  attendanceDeductionAmount: number;
  totalAdvancesDeducted: number;
  carriedOverAdvanceAmount: number;
  netSalary: number;
  status: PayrollStatus;
  approvedByUid: string;
  approvedByUsername: string;
  approvedAt: Date | null;
  paidAt: Date | null;
  paidByUid: string;
  paidByUsername: string;
  paymentMethod: 'cash';
  cancelPaymentReason: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

// --- Phase 5: Expenses, Recurring Expenses, Daily Summaries & Reports ---

export interface ExpenseCategory {
  id: string;
  cafeId: string;
  nameAr: string;
  nameEn: string;
  nameFr: string;
  isHidden: boolean;
  sortOrder: number;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ExpenseCategoryInput {
  nameAr: string;
  nameEn: string;
  nameFr: string;
  sortOrder?: number;
}

export interface Expense {
  id: string;
  cafeId: string;
  amount: number;
  expenseDate: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  categoryId: string;
  categoryNameAr: string;
  categoryNameEn: string;
  categoryNameFr: string;
  description: string;
  supplier: string;
  receiptUrl: string;
  recurringId: string;
  editReason: string;
  createdBy: string;
  createdByUsername: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ExpenseInput {
  amount: number;
  expenseDate: string;
  categoryId: string;
  description: string;
  supplier: string;
  receiptUrl: string;
}

export interface RecurringExpense {
  id: string;
  cafeId: string;
  title: string;
  amount: number;
  dayOfMonth: number;
  categoryId: string;
  categoryNameAr: string;
  categoryNameEn: string;
  categoryNameFr: string;
  supplier: string;
  isActive: boolean;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface RecurringExpenseInput {
  title: string;
  amount: number;
  dayOfMonth: number;
  categoryId: string;
  supplier: string;
  isActive: boolean;
}

export interface DailySummary {
  id: string; // `${cafeId}_${dateKey}`
  cafeId: string;
  dateKey: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  completedOrdersCount: number;
  cancelledOrdersCount: number;
  totalSales: number;
  cancelledAmount: number;
  totalCost: number;
  totalItemsSold: number;
  lastOrderId: string;
  updatedAt: Date | null;
}

export interface PaginatedResult<T> {
  items: T[];
  hasMore: boolean;
  lastDoc: unknown | null;
}

// --- Phase 6: Shift Closing & In-App Notifications ---

export interface ShiftClosing {
  id: string; // deterministic: `${cafeId}_${shiftKey}_${dateKey}`
  cafeId: string;
  dateKey: string;
  monthKey: string;
  shiftId: string;
  shiftKey: string;
  shiftName: string;
  workerUid: string;
  workerUsername: string;
  workerFullName: string;
  expectedCash: number;
  actualCash: number;
  difference: number;
  ordersCount: number;
  note: string;
  isAdminEdited: boolean;
  editReason: string;
  editedByUid: string;
  editedByUsername: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ShiftClosingInput {
  actualCash: number;
  note: string;
}

export type NotificationType =
  | 'cancel_request'
  | 'advance_request'
  | 'low_stock'
  | 'negative_stock'
  | 'forgot_checkout'
  | 'shift_closing_diff'
  | 'cancel_reviewed'
  | 'advance_reviewed'
  | 'payroll_approved';

export type NotificationTargetTab =
  | 'cancellations'
  | 'advanceRequests'
  | 'inventory'
  | 'attendance'
  | 'shiftClosings'
  | 'orders'
  | 'payroll';

export interface AppNotification {
  id: string;
  cafeId: string;
  recipientRole: 'admin' | 'worker';
  recipientUid: string;
  type: NotificationType;
  targetTab: NotificationTargetTab;
  referenceId: string;
  actorName: string;
  itemName: string;
  amount: number;
  orderNumber: number;
  monthKey: string;
  dateKey: string;
  decision: string;
  isRead: boolean;
  createdByUid: string;
  createdAt: Date | null;
}

// --- Phase 7: Customer Credit / Deferred Payment & Debt Management ---

export type CustomerStatus = 'active' | 'blocked';
export type CustomerTransactionType = 'credit_sale' | 'payment' | 'credit_cancel';

export interface CustomerAccount {
  id: string;
  cafeId: string;
  fullName: string;
  phone: string;
  note: string;
  creditLimit: number;
  currentDebt: number;
  totalCreditSales: number;
  totalPaid: number;
  status: CustomerStatus;
  lastTxId: string;
  lastTransactionAt: Date | null;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface CustomerInput {
  fullName: string;
  phone: string;
  note: string;
  creditLimit: number;
  status: CustomerStatus;
}

export interface CustomerTransaction {
  id: string;
  cafeId: string;
  customerId: string;
  customerName: string;
  type: CustomerTransactionType;
  amount: number;
  signedDelta: number;
  balanceAfter: number;
  orderId: string;
  orderNumber: number;
  note: string;
  dateKey: string;
  performedByUid: string;
  performedByUsername: string;
  createdAt: Date | null;
}

