import {doc, serverTimestamp, writeBatch} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {InventoryUnit, RecipeItem, UserAccount} from '../types/models';
import {DEFAULT_CAFE_ID, requireCafeId} from '../utils/formatters';
import {convertUnit, roundTND} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {getDefaultExpenseCategoriesForCafe} from './expenseService';

function scopeSeedId(cafeId: string, rawId: string): string {
  return cafeId === DEFAULT_CAFE_ID ? rawId : `${cafeId}_${rawId}`;
}

/**
 * Optional one-click seed utility for Admin:
 * Adds 4 standard categories, 8 raw inventory items, and 5 cafe products with recipes.
 */
export async function seedDemoData(adminUser: UserAccount): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  const now = serverTimestamp();

  const categories = [
    {id: 'cat_coffee', nameAr: 'قهوة', nameEn: 'Coffee', nameFr: 'Café', sortOrder: 1},
    {id: 'cat_juice', nameAr: 'عصير', nameEn: 'Juice', nameFr: 'Jus', sortOrder: 2},
    {id: 'cat_water', nameAr: 'ماء', nameEn: 'Water', nameFr: 'Eau', sortOrder: 3},
    {id: 'cat_other', nameAr: 'أخرى', nameEn: 'Other', nameFr: 'Autres', sortOrder: 4},
  ].map((c) => ({...c, id: scopeSeedId(cafeId, c.id)}));

  const inventoryItems: {
    id: string;
    name: string;
    unit: InventoryUnit;
    currentQty: number;
    minThreshold: number;
    unitCost: number;
  }[] = (
    [
      {id: 'inv_coffee_beans', name: 'بن قهوة', unit: 'kg', currentQty: 15, minThreshold: 2, unitCost: 48.0},
      {id: 'inv_milk', name: 'حليب', unit: 'L', currentQty: 24, minThreshold: 6, unitCost: 1.45},
      {id: 'inv_sugar', name: 'سكر', unit: 'kg', currentQty: 10, minThreshold: 2, unitCost: 1.6},
      {id: 'inv_cups', name: 'أكواب', unit: 'piece', currentQty: 250, minThreshold: 50, unitCost: 0.09},
      {id: 'inv_lids', name: 'أغطية', unit: 'piece', currentQty: 250, minThreshold: 50, unitCost: 0.05},
      {id: 'inv_water_bottles', name: 'مياه معدنية 0.5 لتر', unit: 'piece', currentQty: 72, minThreshold: 15, unitCost: 0.45},
      {id: 'inv_oranges', name: 'برتقال طازج', unit: 'kg', currentQty: 12, minThreshold: 3, unitCost: 2.8},
      {id: 'inv_cocoa', name: 'شوكولاتة بودرة', unit: 'kg', currentQty: 3, minThreshold: 0.5, unitCost: 22.0},
    ] as {
      id: string;
      name: string;
      unit: InventoryUnit;
      currentQty: number;
      minThreshold: number;
      unitCost: number;
    }[]
  ).map((i) => ({...i, id: scopeSeedId(cafeId, i.id)}));

  const invLookup = new Map(inventoryItems.map((i) => [i.id, i]));
  const computeSeedCost = (recipe: RecipeItem[]) => {
    let cost = 0;
    for (const r of recipe) {
      const mat = invLookup.get(r.itemId);
      if (!mat) continue;
      cost += convertUnit(r.quantity, r.unit, mat.unit) * mat.unitCost;
    }
    return roundTND(cost);
  };

  const rawProducts: {
    id: string;
    nameAr: string;
    nameEn: string;
    nameFr: string;
    categoryId: string;
    price: number;
    recipe: RecipeItem[];
  }[] = [
    {
      id: 'prod_espresso',
      nameAr: 'إسبريسو',
      nameEn: 'Espresso',
      nameFr: 'Expresso',
      categoryId: 'cat_coffee',
      price: 2.0,
      recipe: [
        {itemId: 'inv_coffee_beans', quantity: 9, unit: 'g'},
        {itemId: 'inv_cups', quantity: 1, unit: 'piece'},
      ],
    },
    {
      id: 'prod_latte',
      nameAr: 'لاتيه',
      nameEn: 'Latte',
      nameFr: 'Café Latte',
      categoryId: 'cat_coffee',
      price: 3.8,
      recipe: [
        {itemId: 'inv_coffee_beans', quantity: 18, unit: 'g'},
        {itemId: 'inv_milk', quantity: 200, unit: 'ml'},
        {itemId: 'inv_cups', quantity: 1, unit: 'piece'},
        {itemId: 'inv_lids', quantity: 1, unit: 'piece'},
      ],
    },
    {
      id: 'prod_cappuccino',
      nameAr: 'كابتشينو',
      nameEn: 'Cappuccino',
      nameFr: 'Cappuccino',
      categoryId: 'cat_coffee',
      price: 3.5,
      recipe: [
        {itemId: 'inv_coffee_beans', quantity: 18, unit: 'g'},
        {itemId: 'inv_milk', quantity: 150, unit: 'ml'},
        {itemId: 'inv_cocoa', quantity: 5, unit: 'g'},
        {itemId: 'inv_cups', quantity: 1, unit: 'piece'},
        {itemId: 'inv_lids', quantity: 1, unit: 'piece'},
      ],
    },
    {
      id: 'prod_orange_juice',
      nameAr: 'عصير برتقال طازج',
      nameEn: 'Fresh Orange Juice',
      nameFr: "Jus d'orange frais",
      categoryId: 'cat_juice',
      price: 4.5,
      recipe: [
        {itemId: 'inv_oranges', quantity: 350, unit: 'g'},
        {itemId: 'inv_cups', quantity: 1, unit: 'piece'},
        {itemId: 'inv_lids', quantity: 1, unit: 'piece'},
      ],
    },
    {
      id: 'prod_water',
      nameAr: 'ماء معدني',
      nameEn: 'Mineral Water',
      nameFr: 'Eau minérale',
      categoryId: 'cat_water',
      price: 1.2,
      recipe: [{itemId: 'inv_water_bottles', quantity: 1, unit: 'piece'}],
    },
  ];

  const products = rawProducts.map((p) => ({
    ...p,
    id: scopeSeedId(cafeId, p.id),
    categoryId: scopeSeedId(cafeId, p.categoryId),
    recipe: p.recipe.map((r) => ({...r, itemId: scopeSeedId(cafeId, r.itemId)})),
  }));

  try {
    const batch = writeBatch(db);

    for (const c of categories) {
      batch.set(doc(db, 'categories', c.id), {
        id: c.id,
        cafeId,
        nameAr: c.nameAr,
        nameEn: c.nameEn,
        nameFr: c.nameFr,
        sortOrder: c.sortOrder,
        createdBy: adminUser.uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const inv of inventoryItems) {
      batch.set(doc(db, 'inventory', inv.id), {
        id: inv.id,
        cafeId,
        name: inv.name,
        unit: inv.unit,
        currentQty: inv.currentQty,
        minThreshold: inv.minThreshold,
        unitCost: inv.unitCost,
        lastMovementId: '',
        createdBy: adminUser.uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const p of products) {
      batch.set(doc(db, 'products', p.id), {
        id: p.id,
        cafeId,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        nameFr: p.nameFr,
        categoryId: p.categoryId,
        price: roundTND(p.price),
        imageUrl: '',
        isActive: true,
        recipe: p.recipe,
        computedCost: computeSeedCost(p.recipe),
        createdBy: adminUser.uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'SEED_DEMO_DATA',
        targetUid: cafeId,
        targetUsername: 'Demo Seed',
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: 'Seeded 4 categories, 8 inventory items, and 5 products with recipes.',
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed');
  }
}

/**
 * Optional one-click Phase 4 seed helper for Admin:
 * Creates sample active cash advances & draft payroll slips with bonuses/deductions
 * for active workers in the current month so payroll & advances can be tested right away.
 */
export async function seedPayrollDemoData(params: {
  adminUser: UserAccount;
  workers: UserAccount[];
  monthKey: string;
}): Promise<number> {
  const {adminUser, workers, monthKey} = params;
  const cafeId = requireCafeId(adminUser.cafeId);
  const activeWorkers = workers.filter(
    (w) => w.cafeId === cafeId && w.role === 'worker' && w.status === 'active'
  );
  if (activeWorkers.length === 0) return 0;

  const now = serverTimestamp();
  const batch = writeBatch(db);
  const todayKey = `${monthKey}-05`;

  const firstWorker = activeWorkers[0];
  const advId = scopeSeedId(
    cafeId,
    `demo_adv_${firstWorker.uid.slice(0, 12)}_${monthKey.replace('-', '')}`
  );
  const advTotal = 200;
  const advInstallment = 50;

  batch.set(doc(db, 'advances', advId), {
    id: advId,
    cafeId,
    workerUid: firstWorker.uid,
    workerUsername: firstWorker.username,
    workerFullName: firstWorker.fullName,
    totalAmount: advTotal,
    remainingBalance: advTotal,
    installmentAmount: advInstallment,
    installmentsCount: 4,
    paidInstallmentsCount: 0,
    advanceDate: todayKey,
    deferredMonths: [],
    note: 'سلفة تجريبية لاختبار الأقساط',
    status: 'active',
    requestId: '',
    createdBy: adminUser.uid,
    createdAt: now,
    updatedAt: now,
  });

  for (let i = 0; i < activeWorkers.length; i++) {
    const w = activeWorkers[i];
    const baseSalary = w.monthlySalary > 0 ? roundTND(w.monthlySalary) : 850;
    const bonusAmount = i === 0 ? 45 : 25;
    const bonuses = [
      {
        id: `demo_b_${i + 1}`,
        type: 'bonus' as const,
        amount: bonusAmount,
        reason: 'حافز التزام وجودة خدمة',
        dateKey: `${monthKey}-10`,
      },
    ];
    const advLines =
      i === 0
        ? [
            {
              advanceId: advId,
              plannedAmount: advInstallment,
              deductedAmount: advInstallment,
              carriedOverAmount: 0,
              note: 'سلفة تجريبية لاختبار الأقساط',
            },
          ]
        : [];
    const totalAdv = i === 0 ? advInstallment : 0;
    const netSalary = roundTND(Math.max(0, baseSalary + bonusAmount - totalAdv));
    const payrollId = `${w.uid}_${monthKey}`;

    batch.set(doc(db, 'payroll', payrollId), {
      id: payrollId,
      cafeId,
      workerUid: w.uid,
      workerUsername: w.username,
      workerFullName: w.fullName,
      monthKey,
      workerReadKey: `${w.uid}_draft`,
      baseSalary,
      bonuses,
      deductions: [],
      attendanceBreakdown: {
        enabled: false,
        totalLateMinutes: 0,
        latePenaltyPerMinute: 0.05,
        lateDeductionAmount: 0,
        absentDays: 0,
        absencePenaltyPerDay: 25,
        absenceDeductionAmount: 0,
        totalCalculated: 0,
        appliedAmount: 0,
        overridden: false,
      },
      advanceInstallments: advLines,
      totalBonuses: bonusAmount,
      totalManualDeductions: 0,
      attendanceDeductionAmount: 0,
      totalAdvancesDeducted: totalAdv,
      carriedOverAdvanceAmount: 0,
      netSalary,
      status: 'draft',
      approvedByUid: '',
      approvedByUsername: '',
      approvedAt: null,
      paidAt: null,
      paidByUid: '',
      paidByUsername: '',
      paymentMethod: 'cash',
      cancelPaymentReason: '',
      createdAt: now,
      updatedAt: now,
    });
  }

  const auditRef = createAuditDocRef();
  batch.set(
    auditRef,
    buildAuditPayload({
      id: auditRef.id,
      cafeId,
      action: 'SEED_PAYROLL_DEMO',
      targetUid: cafeId,
      targetUsername: monthKey,
      performedByUid: adminUser.uid,
      performedByUsername: adminUser.username,
      details: `Seeded sample cash advance and ${activeWorkers.length} draft payroll slip(s) for ${monthKey}.`,
    })
  );

  try {
    await batch.commit();
    return activeWorkers.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'payroll');
  }
}

/**
 * Optional one-click Phase 5 seed helper for Admin:
 * Ensures the 8 default expense categories exist, adds 2 monthly recurring expenses
 * (Rent & Fiber Internet), and seeds 4 realistic operational expenses for the given month.
 */
export async function seedExpensesDemoData(params: {
  adminUser: UserAccount;
  monthKey: string;
}): Promise<number> {
  const {adminUser, monthKey} = params;
  const cafeId = requireCafeId(adminUser.cafeId);
  const now = serverTimestamp();
  const batch = writeBatch(db);

  const defaultCats = getDefaultExpenseCategoriesForCafe(cafeId);

  for (const cat of defaultCats) {
    batch.set(
      doc(db, 'expenseCategories', cat.id),
      {
        id: cat.id,
        cafeId,
        nameAr: cat.nameAr,
        nameEn: cat.nameEn,
        nameFr: cat.nameFr,
        isHidden: false,
        sortOrder: cat.sortOrder,
        createdBy: adminUser.uid,
        createdAt: now,
        updatedAt: now,
      },
      {merge: false}
    );
  }

  const rentCat = defaultCats[4];
  const internetCat = defaultCats[2];
  const elecCat = defaultCats[0];
  const waterCat = defaultCats[1];
  const pinsportCat = defaultCats[3];
  const cleanCat = defaultCats[6];

  const recRentId = scopeSeedId(cafeId, 'demo_rec_rent');
  const recNetId = scopeSeedId(cafeId, 'demo_rec_internet');

  batch.set(doc(db, 'recurringExpenses', recRentId), {
    id: recRentId,
    cafeId,
    title: 'إيجار محل المقهى',
    amount: 1200.0,
    dayOfMonth: 1,
    categoryId: rentCat.id,
    categoryNameAr: rentCat.nameAr,
    categoryNameEn: rentCat.nameEn,
    categoryNameFr: rentCat.nameFr,
    supplier: 'مالك العقار',
    isActive: true,
    createdBy: adminUser.uid,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'recurringExpenses', recNetId), {
    id: recNetId,
    cafeId,
    title: 'اشتراك الإنترنت الألياف البصرية',
    amount: 75.0,
    dayOfMonth: 5,
    categoryId: internetCat.id,
    categoryNameAr: internetCat.nameAr,
    categoryNameEn: internetCat.nameEn,
    categoryNameFr: internetCat.nameFr,
    supplier: 'Tunisie Telecom',
    isActive: true,
    createdBy: adminUser.uid,
    createdAt: now,
    updatedAt: now,
  });

  const sampleExpenses = [
    {
      id: `${recRentId}_${monthKey}`,
      amount: 1200.0,
      expenseDate: `${monthKey}-01`,
      cat: rentCat,
      description: 'إيجار محل المقهى الشهري',
      supplier: 'مالك العقار',
      recurringId: recRentId,
    },
    {
      id: `${recNetId}_${monthKey}`,
      amount: 75.0,
      expenseDate: `${monthKey}-05`,
      cat: internetCat,
      description: 'اشتراك الإنترنت الألياف البصرية',
      supplier: 'Tunisie Telecom',
      recurringId: recNetId,
    },
    {
      id: scopeSeedId(cafeId, `demo_exp_elec_${monthKey.replace('-', '')}`),
      amount: 148.5,
      expenseDate: `${monthKey}-08`,
      cat: elecCat,
      description: 'فاتورة الكهرباء الشهرية (STEG)',
      supplier: 'STEG',
      recurringId: '',
    },
    {
      id: scopeSeedId(cafeId, `demo_exp_water_${monthKey.replace('-', '')}`),
      amount: 36.25,
      expenseDate: `${monthKey}-10`,
      cat: waterCat,
      description: 'فاتورة استهلاك الماء (SONEDE)',
      supplier: 'SONEDE',
      recurringId: '',
    },
    {
      id: scopeSeedId(cafeId, `demo_exp_pinsport_${monthKey.replace('-', '')}`),
      amount: 90.0,
      expenseDate: `${monthKey}-12`,
      cat: pinsportCat,
      description: 'تجديد اشتراك البث الرياضي Pinsport',
      supplier: 'Pinsport',
      recurringId: '',
    },
    {
      id: scopeSeedId(cafeId, `demo_exp_clean_${monthKey.replace('-', '')}`),
      amount: 42.0,
      expenseDate: `${monthKey}-14`,
      cat: cleanCat,
      description: 'مواد تنظيف وتعقيم للمطبخ والطاولات',
      supplier: 'تجهيزات النظافة',
      recurringId: '',
    },
  ];

  for (const item of sampleExpenses) {
    batch.set(doc(db, 'expenses', item.id), {
      id: item.id,
      cafeId,
      amount: item.amount,
      expenseDate: item.expenseDate,
      monthKey,
      categoryId: item.cat.id,
      categoryNameAr: item.cat.nameAr,
      categoryNameEn: item.cat.nameEn,
      categoryNameFr: item.cat.nameFr,
      description: item.description,
      supplier: item.supplier,
      receiptUrl: '',
      recurringId: item.recurringId,
      editReason: '',
      createdBy: adminUser.uid,
      createdByUsername: adminUser.username,
      createdAt: now,
      updatedAt: now,
    });
  }

  const auditRef = createAuditDocRef();
  batch.set(
    auditRef,
    buildAuditPayload({
      id: auditRef.id,
      cafeId,
      action: 'SEED_EXPENSES_DEMO',
      targetUid: cafeId,
      targetUsername: monthKey,
      performedByUid: adminUser.uid,
      performedByUsername: adminUser.username,
      details: `Seeded 8 expense categories, 2 recurring expenses, and ${sampleExpenses.length} expenses for ${monthKey}.`,
    })
  );

  try {
    await batch.commit();
    return sampleExpenses.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'expenses');
  }
}
