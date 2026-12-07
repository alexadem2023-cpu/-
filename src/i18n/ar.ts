export interface TranslationSchema {
  appName: string;
  currencyShort: string;
  currencyFull: string;
  paymentCashOnly: string;
  common: {
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    create: string;
    confirm: string;
    close: string;
    search: string;
    loading: string;
    errorTitle: string;
    retry: string;
    noData: string;
    active: string;
    suspended: string;
    admin: string;
    worker: string;
    unassigned: string;
    all: string;
    requiredField: string;
    comingSoon: string;
    phaseTwoNotice: string;
    phaseThreeNotice: string;
    back: string;
    hidden: string;
    visible: string;
    notes: string;
    optional: string;
    approve: string;
    reject: string;
    pending: string;
    approved: string;
    rejected: string;
    completed: string;
    cancelled: string;
    loadMore: string;
    loadingMore: string;
    noMoreData: string;
    exportCsv: string;
    printPdf: string;
    downloadHtml: string;
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    signInButton: string;
    signingIn: string;
    signOutButton: string;
    googleSignInButton: string;
    googleSigningIn: string;
    googleAdminHint: string;
    orDivider: string;
    setupTitle: string;
    setupSubtitle: string;
    cafeNameLabel: string;
    cafeNamePlaceholder: string;
    adminFullNameLabel: string;
    adminFullNamePlaceholder: string;
    adminPhoneLabel: string;
    adminPhonePlaceholder: string;
    createAdminButton: string;
    creatingAdmin: string;
    noSelfSignupNote: string;
    cafeCodeLabel: string;
    cafeCodePlaceholder: string;
    cafeCodeHint: string;
    cafeLoginTab: string;
    ownerLoginTab: string;
    ownerEmailLabel: string;
    ownerEmailPlaceholder: string;
    ownerSignInHint: string;
    errors: {
      invalidCredentials: string;
      invalidUsernameFormat: string;
      weakPassword: string;
      usernameInUse: string;
      accountSuspended: string;
      accountNotFound: string;
      emailAuthDisabled: string;
      tooManyRequests: string;
      networkError: string;
      unknown: string;
      invalidCafeCode: string;
      cafeNotFound: string;
      cafeSuspended: string;
      invalidOwnerEmail: string;
      notOwner: string;
      cafeCodeInUse: string;
      invalidCafeName: string;
      invalidFullName: string;
      accountOrCafeSuspended: string;
      reservedCafeCode: string;
      loginRateLimited: string;
      bootstrapCheckFailed: string;
      googlePopupClosed: string;
      googlePopupBlocked: string;
      googleUnauthorizedDomain: string;
      googleAuthDisabled: string;
      accountExistsDifferentCredential: string;
      sessionVerificationFailed: string;
      permissionDenied: string;
      transactionConflict: string;
      quotaExceeded: string;
      crossTenantDenied: string;
      noOutstandingDebt: string;
      invalidPaymentAmount: string;
      exceedsGlobalCreditLimit: string;
      orderNotFound: string;
      alreadyCancelled: string;
      tooManyIngredients: string;
      reasonRequired: string;
      offlineNotAllowed: string;
      wifiRequired: string;
      alreadyCheckedIn: string;
    };
  };
  nav: {
    dashboard: string;
    workers: string;
    shifts: string;
    auditLog: string;
    settings: string;
    salesPos: string;
    inventory: string;
    products: string;
    orders: string;
    cancellations: string;
    attendance: string;
    payroll: string;
    advances: string;
    advanceRequests: string;
    expenses: string;
    reports: string;
    shiftClosings: string;
    customers: string;
    ownerCafes: string;
    home: string;
    more: string;
  };
  dashboard: {
    welcomePrefix: string;
    subtitle: string;
    totalWorkers: string;
    activeWorkers: string;
    suspendedWorkers: string;
    totalShifts: string;
    todaySales: string;
    todayCups: string;
    topProduct: string;
    lowStockAlertsTitle: string;
    noLowStockAlerts: string;
    pendingCancelAlertsTitle: string;
    noPendingCancels: string;
    reviewNow: string;
    monthlyPayrollTotal: string;
    outstandingAdvancesTotal: string;
    pendingAdvanceRequests: string;
    reviewAdvanceRequests: string;
    seedDemoButton: string;
    seedDemoLoading: string;
    seedDemoDone: string;
    currencyLabel: string;
    paymentMethodLabel: string;
    quickActions: string;
    addWorkerAction: string;
    addShiftAction: string;
    upcomingModulesTitle: string;
    upcomingInventoryTitle: string;
    upcomingInventoryDesc: string;
    monthSales: string;
    monthExpenses: string;
    approxNetProfit: string;
    vsLastMonth: string;
    noPrevMonthData: string;
    quickExpensesAction: string;
    quickReportsAction: string;
    shiftClosingDiffAlertTitle: string;
    offlineOrdersRebuildHint: string;
    rebuildNowAction: string;
    totalCustomerDebts: string;
    indebtedCustomersCount: string;
    quickCustomersAction: string;
  };
  workers: {
    title: string;
    subtitle: string;
    addWorker: string;
    editWorker: string;
    searchPlaceholder: string;
    filterAll: string;
    filterActive: string;
    filterSuspended: string;
    emptyTitle: string;
    emptyDesc: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    usernameImmutableHint: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    salaryLabel: string;
    salaryPlaceholder: string;
    shiftLabel: string;
    restDaysLabel: string;
    restDaysHint: string;
    weekdays: {
      sun: string;
      mon: string;
      tue: string;
      wed: string;
      thu: string;
      fri: string;
      sat: string;
    };
    statusLabel: string;
    resetPassword: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    suspendAccount: string;
    activateAccount: string;
    deleteAccount: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    suspendConfirmTitle: string;
    suspendConfirmDesc: string;
    createdSuccess: string;
    updatedSuccess: string;
    statusChangedSuccess: string;
    deletedSuccess: string;
    passwordResetSuccess: string;
    passwordResetRequiresFunction: string;
  };
  shifts: {
    title: string;
    subtitle: string;
    addShift: string;
    editShift: string;
    emptyTitle: string;
    emptyDesc: string;
    nameLabel: string;
    namePlaceholder: string;
    startTimeLabel: string;
    endTimeLabel: string;
    assignedWorkersCount: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    createdSuccess: string;
    updatedSuccess: string;
    deletedSuccess: string;
  };
  inventory: {
    title: string;
    subtitle: string;
    addItem: string;
    editItem: string;
    emptyTitle: string;
    emptyDesc: string;
    nameLabel: string;
    namePlaceholder: string;
    unitLabel: string;
    currentQtyLabel: string;
    minThresholdLabel: string;
    unitCostLabel: string;
    lowStockBadge: string;
    negativeStockBadge: string;
    recordSupply: string;
    recordWaste: string;
    adjustStock: string;
    supplyQuantityLabel: string;
    supplyPriceLabel: string;
    supplierLabel: string;
    supplierPlaceholder: string;
    supplyDateLabel: string;
    wasteQuantityLabel: string;
    wasteReasonLabel: string;
    wasteReasonPlaceholder: string;
    newQtyLabel: string;
    adjustReasonLabel: string;
    movementsTitle: string;
    noMovements: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    createdSuccess: string;
    updatedSuccess: string;
    supplySuccess: string;
    wasteSuccess: string;
    adjustSuccess: string;
    deletedSuccess: string;
    productWasteButton: string;
    productWasteTitle: string;
    productWasteDesc: string;
    consumptionKindLabel: string;
    consumptionKindWaste: string;
    consumptionKindReturned: string;
    consumptionKindInternal: string;
    selectProductLabel: string;
    productCountLabel: string;
    noRecipeTag: string;
    deductionPreviewLabel: string;
    productWasteReasonPlaceholder: string;
    recordProductWasteButton: string;
    productNoRecipeError: string;
    productWasteSuccess: string;
    units: {
      kg: string;
      g: string;
      L: string;
      ml: string;
      piece: string;
    };
    movementTypes: {
      supply: string;
      sale: string;
      waste: string;
      adjustment: string;
      return: string;
    };
  };
  products: {
    title: string;
    subtitle: string;
    addProduct: string;
    editProduct: string;
    manageCategories: string;
    addCategory: string;
    categoryNameAr: string;
    categoryNameEn: string;
    categoryNameFr: string;
    emptyTitle: string;
    emptyDesc: string;
    nameArLabel: string;
    nameEnLabel: string;
    nameFrLabel: string;
    priceLabel: string;
    categoryLabel: string;
    imageUrlLabel: string;
    imageUrlPlaceholder: string;
    activeLabel: string;
    recipeTitle: string;
    addIngredient: string;
    ingredientMaterial: string;
    ingredientQty: string;
    ingredientUnit: string;
    noRecipeHint: string;
    computedCostLabel: string;
    profitMarginLabel: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    createdSuccess: string;
    updatedSuccess: string;
    deletedSuccess: string;
    categoryCreatedSuccess: string;
    categoryDeletedSuccess: string;
    noCategoriesWarning: string;
    consumptionRulesButton: string;
    consumptionRulesTitle: string;
    consumptionRulesSubtitle: string;
    categoryRulesTab: string;
    batchYieldTab: string;
    entryModeLabel: string;
    entryModeByBatch: string;
    entryModeDirect: string;
    switchToBatchHint: string;
    categoryBatchHint: string;
    categoryDirectHint: string;
    productsInCategoryCount: string;
    perServingShort: string;
    removedFromCategoryHint: string;
    clearFromCategory: string;
    batchQtyLabel: string;
    servingsCountLabel: string;
    perServingComputedLabel: string;
    selectAllProducts: string;
    clearSelection: string;
    applyCategoryRulesButton: string;
    applyBatchRuleButton: string;
    rulesNoChangesError: string;
    rulesAppliedSuccess: string;
  };
  pos: {
    title: string;
    cartTitle: string;
    emptyCart: string;
    emptyProducts: string;
    noteLabel: string;
    notePlaceholder: string;
    confirmOrder: string;
    confirmingOrder: string;
    orderSuccessPrefix: string;
    lowStockWarningTitle: string;
    lowStockWarningDesc: string;
    maxCartItemsWarning: string;
    orderSplitRequiredError: string;
    totalLabel: string;
    itemsCountLabel: string;
    todayShiftOrdersTitle: string;
    noShiftOrdersToday: string;
    requestCancel: string;
    cancelReasonLabel: string;
    cancelReasonPlaceholder: string;
    submitCancelRequest: string;
    cancelRequestSent: string;
    cancelRequestedBadge: string;
    offlineOrderBadge: string;
    offlineModePosNotice: string;
    viewMaterialsButton: string;
    materialsSheetTitle: string;
    materialsEmpty: string;
    materialsSearchPlaceholder: string;
    materialsLowOnlyFilter: string;
    materialsAvailableBadge: string;
    materialsMinThresholdPrefix: string;
    dataSyncError: string;
    paymentMethodLabel: string;
    payCashOption: string;
    payCreditOption: string;
    confirmCreditOrder: string;
    selectCustomerLabel: string;
    searchCustomerPlaceholder: string;
    noActiveCustomersHint: string;
    currentDebtShort: string;
    creditLimitShort: string;
    availableCreditShort: string;
    creditLimitExceededError: string;
    creditRequiresOnlineError: string;
    creditCustomerRequiredError: string;
    creditZeroAmountError: string;
    customerBlockedError: string;
    creditSaleBadge: string;
    cashSaleBadge: string;
    quickAddCustomerButton: string;
    orderSplitCreditError: string;
  };
  orders: {
    title: string;
    subtitle: string;
    filterAll: string;
    filterCompleted: string;
    filterCancelled: string;
    orderNumberPrefix: string;
    directCancelButton: string;
    directCancelTitle: string;
    directCancelDesc: string;
    directCancelKeepDeductedDesc: string;
    cancelSuccess: string;
    cancelSuccessKeepDeducted: string;
    stockImpactLabel: string;
    stockKeepDeductedOption: string;
    stockRestoreOption: string;
    emptyTitle: string;
    emptyDesc: string;
    byWorkerLabel: string;
    cancelReasonPrefix: string;
    cashBadge: string;
    creditBadge: string;
    customerLabel: string;
    creditCancelledRestored: string;
  };
  cancellations: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyDesc: string;
    approveTitle: string;
    approveDesc: string;
    approveKeepDeductedDesc: string;
    rejectTitle: string;
    rejectDesc: string;
    reviewNoteLabel: string;
    reviewNotePlaceholder: string;
    approvedSuccess: string;
    approvedKeepDeductedSuccess: string;
    rejectedSuccess: string;
    requestedByLabel: string;
  };
  audit: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyDesc: string;
    byLabel: string;
    targetLabel: string;
    actions: {
      BOOTSTRAP_ADMIN: string;
      CREATE_ACCOUNT: string;
      UPDATE_ACCOUNT: string;
      SUSPEND_ACCOUNT: string;
      ACTIVATE_ACCOUNT: string;
      RESET_PASSWORD: string;
      DELETE_ACCOUNT: string;
      CREATE_SHIFT: string;
      UPDATE_SHIFT: string;
      DELETE_SHIFT: string;
      CREATE_INVENTORY_ITEM: string;
      UPDATE_INVENTORY_ITEM: string;
      DELETE_INVENTORY_ITEM: string;
      STOCK_SUPPLY: string;
      STOCK_WASTE: string;
      STOCK_ADJUSTMENT: string;
      CREATE_CATEGORY: string;
      DELETE_CATEGORY: string;
      CREATE_PRODUCT: string;
      UPDATE_PRODUCT: string;
      DELETE_PRODUCT: string;
      REQUEST_CANCEL: string;
      APPROVE_CANCEL: string;
      REJECT_CANCEL: string;
      CANCEL_ORDER: string;
      SEED_DEMO_DATA: string;
      UPDATE_WIFI_SETTINGS: string;
      MANUAL_ATTENDANCE_CREATE: string;
      MANUAL_ATTENDANCE_UPDATE: string;
      MANUAL_ATTENDANCE_DELETE: string;
      GENERATE_PAYROLL_DRAFTS: string;
      UPDATE_PAYROLL_DRAFT: string;
      APPROVE_PAYROLL: string;
      UNAPPROVE_PAYROLL: string;
      PAY_PAYROLL: string;
      CANCEL_PAYROLL_PAYMENT: string;
      CREATE_ADVANCE: string;
      UPDATE_ADVANCE_INSTALLMENT: string;
      DEFER_ADVANCE_MONTH: string;
      CLOSE_ADVANCE: string;
      APPROVE_ADVANCE_REQUEST: string;
      REJECT_ADVANCE_REQUEST: string;
      SEED_PAYROLL_DEMO: string;
      CREATE_EXPENSE_CATEGORY: string;
      UPDATE_EXPENSE_CATEGORY: string;
      CREATE_EXPENSE: string;
      UPDATE_EXPENSE: string;
      DELETE_EXPENSE: string;
      CREATE_RECURRING_EXPENSE: string;
      UPDATE_RECURRING_EXPENSE: string;
      DELETE_RECURRING_EXPENSE: string;
      AUTO_GENERATE_RECURRING_EXPENSE: string;
      SEED_EXPENSES_DEMO: string;
      CREATE_SHIFT_CLOSING: string;
      UPDATE_SHIFT_CLOSING: string;
      REBUILD_DAILY_SUMMARIES: string;
      EXPORT_BACKUP: string;
      CREATE_CAFE: string;
      UPDATE_CAFE: string;
      TOGGLE_CAFE_STATUS: string;
      CREATE_ADMIN_INVITE: string;
      CANCEL_ADMIN_INVITE: string;
      CLAIM_ADMIN_INVITE: string;
      CREATE_CUSTOMER: string;
      UPDATE_CUSTOMER: string;
      DELETE_CUSTOMER: string;
      CUSTOMER_DEBT_PAYMENT: string;
      UPDATE_CREDIT_SETTINGS: string;
    };
  };
  attendance: {
    title: string;
    subtitle: string;
    workerTabTitle: string;
    checkInButton: string;
    checkOutButton: string;
    checkingIn: string;
    checkingOut: string;
    checkInSuccess: string;
    checkOutSuccess: string;
    alreadyCheckedInError: string;
    mustConnectWifiHint: string;
    workingDurationLabel: string;
    networkStatusCafe: string;
    networkStatusOther: string;
    networkStatusDisconnected: string;
    permissionDeniedAlert: string;
    gpsDisabledAlert: string;
    mockModeLabel: string;
    realModeLabel: string;
    mockConnectCafe: string;
    mockConnectOther: string;
    mockDisconnect: string;
    myMonthlyHistoryTitle: string;
    noMonthlyRecords: string;
    liveWorkersStatusTitle: string;
    statuses: {
      working: string;
      not_arrived: string;
      late: string;
      checked_out: string;
      absent: string;
    };
    forgotCheckoutAlertTitle: string;
    forgotCheckoutHoursSuffix: string;
    closeNowAction: string;
    dailyLogTab: string;
    monthlySummaryTab: string;
    filterDateLabel: string;
    filterMonthLabel: string;
    filterWorkerLabel: string;
    filterShiftLabel: string;
    addManualButton: string;
    editManualTitle: string;
    addManualTitle: string;
    deleteManualTitle: string;
    deleteManualDesc: string;
    checkInLabel: string;
    checkOutLabel: string;
    hoursLabel: string;
    lateLabel: string;
    earlyLeaveLabel: string;
    daysPresentLabel: string;
    totalHoursLabel: string;
    totalLateLabel: string;
    absencesLabel: string;
    manualEditBadge: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    reasonRequiredError: string;
    manualSavedSuccess: string;
    manualDeletedSuccess: string;
    stillWorkingLabel: string;
    minutesUnit: string;
    hoursShort: string;
    minutesShort: string;
    noRecordsForFilter: string;
    offlineDisabledHint: string;
    webMockDisabledAlert: string;
    syncPermissionError: string;
  };
  workerHome: {
    greeting: string;
    roleLabel: string;
    shiftSectionTitle: string;
    noShiftAssigned: string;
    shiftHoursLabel: string;
    salarySectionTitle: string;
    monthlySalaryLabel: string;
    cafePolicyTitle: string;
    wifiSectionTitle: string;
    wifiConnected: string;
    wifiDisconnected: string;
    wifiNetworkLabel: string;
    wifiPhaseHint: string;
    materialsCardTitle: string;
    materialsCountLabel: string;
    materialsLowCountLabel: string;
    viewMaterialsAction: string;
  };
  settings: {
    title: string;
    subtitle: string;
    languageLabel: string;
    themeLabel: string;
    themeLight: string;
    themeDark: string;
    cafeInfoTitle: string;
    wifiSimulationTitle: string;
    wifiSimulationDesc: string;
    wifiToggleButton: string;
    installAppTitle: string;
    installAppDesc: string;
    installButton: string;
    installIosButton: string;
    installIosTitle: string;
    installIosSteps: string;
    offlineBanner: string;
    syncingBanner: string;
    accountSectionTitle: string;
    wifiAdminTitle: string;
    wifiAdminDesc: string;
    allowedNetworksLabel: string;
    ssidLabel: string;
    ssidPlaceholder: string;
    bssidLabel: string;
    bssidPlaceholder: string;
    addNetworkButton: string;
    useCurrentNetworkButton: string;
    noNetworksAdded: string;
    lateToleranceLabel: string;
    earlyLeaveToleranceLabel: string;
    mockModeToggleLabel: string;
    saveWifiSettingsButton: string;
    wifiSettingsSaved: string;
    duplicateOrInvalidNetwork: string;
    payrollAdminTitle: string;
    payrollAdminDesc: string;
    autoAttendanceDeductionLabel: string;
    latePenaltyPerMinuteLabel: string;
    absencePenaltyPerDayLabel: string;
    savePayrollSettingsButton: string;
    payrollSettingsSaved: string;
    shiftClosingAdminTitle: string;
    shiftClosingDiffThresholdLabel: string;
    shiftClosingDiffThresholdHint: string;
    saveShiftClosingSettingsButton: string;
    shiftClosingSettingsSaved: string;
    rebuildSummariesButton: string;
    rebuildingSummaries: string;
    rebuildSummariesDone: string;
    exportBackupButton: string;
    exportingBackup: string;
    exportBackupDone: string;
    changePasswordTitle: string;
    changePasswordDesc: string;
    currentPasswordLabel: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmNewPasswordLabel: string;
    confirmNewPasswordPlaceholder: string;
    changePasswordButton: string;
    changingPassword: string;
    passwordChangedSuccess: string;
    passwordMinLengthError: string;
    passwordMismatchError: string;
    wrongCurrentPassword: string;
    weakNewPassword: string;
    requiresRecentLoginError: string;
    googleLinkTitle: string;
    googleLinkDesc: string;
    googleLinkedLabel: string;
    googleNotLinkedLabel: string;
    linkGoogleButton: string;
    linkingGoogle: string;
    unlinkGoogleButton: string;
    unlinkingGoogle: string;
    googleLinkedSuccess: string;
    googleUnlinkedSuccess: string;
    googleAlreadyInUseError: string;
    cannotUnlinkSoleProviderError: string;
    googleOnlyNoPasswordNote: string;
    googleRequiresRecentLoginError: string;
    adminInvitesTitle: string;
    adminInvitesDesc: string;
    currentAdminsTitle: string;
    primaryAdminBadge: string;
    secondaryAdminBadge: string;
    noEmailRecorded: string;
    suspendAdminAction: string;
    activateAdminAction: string;
    adminStatusUpdated: string;
    inviteEmailLabel: string;
    inviteEmailPlaceholder: string;
    inviteEmailExactHint: string;
    sendInviteButton: string;
    sendingInvite: string;
    inviteSentSuccess: string;
    invalidInviteEmail: string;
    pendingInvitesTitle: string;
    noPendingInvites: string;
    expiresAtLabel: string;
    cancelInviteButton: string;
    inviteCancelledSuccess: string;
    invitePermissionError: string;
  };
  payroll: {
    title: string;
    subtitle: string;
    workerTabTitle: string;
    monthLabel: string;
    generateDraftsButton: string;
    generatingDrafts: string;
    draftsGeneratedSuccess: string;
    seedDemoButton: string;
    seedDemoLoading: string;
    seedDemoDone: string;
    statuses: {
      draft: string;
      approved: string;
      paid: string;
    };
    totalMonthPayroll: string;
    slipsCountLabel: string;
    emptyTitle: string;
    emptyDesc: string;
    workerEmptyTitle: string;
    workerEmptyDesc: string;
    slipDetailTitle: string;
    baseSalaryLabel: string;
    baseSalaryMonthHint: string;
    bonusesTitle: string;
    deductionsTitle: string;
    addBonus: string;
    addDeduction: string;
    amountLabel: string;
    reasonLabel: string;
    dateLabel: string;
    noAdjustments: string;
    attendanceBreakdownTitle: string;
    attendanceAutoDisabled: string;
    lateDeductionLine: string;
    absenceDeductionLine: string;
    calculatedTotalLabel: string;
    appliedAmountLabel: string;
    overrideCancelDeduction: string;
    restoreCalculatedDeduction: string;
    overriddenBadge: string;
    advanceInstallmentsTitle: string;
    noAdvanceInstallments: string;
    plannedInstallment: string;
    deductedInstallment: string;
    carriedOverBadge: string;
    carriedOverAlertTitle: string;
    carriedOverAlertDesc: string;
    netSalaryLabel: string;
    paymentMethodCash: string;
    approveButton: string;
    unapproveButton: string;
    payCashButton: string;
    cancelPaymentButton: string;
    saveDraftButton: string;
    cancelPaymentTitle: string;
    cancelPaymentDesc: string;
    cancelPaymentReasonLabel: string;
    cancelPaymentReasonPlaceholder: string;
    reasonRequiredError: string;
    draftSavedSuccess: string;
    approvedSuccess: string;
    unapprovedSuccess: string;
    paidSuccess: string;
    paymentCancelledSuccess: string;
    paidOnLabel: string;
    paidByLabel: string;
    approvedByLabel: string;
    lastCancelReasonLabel: string;
    printPayslipButton: string;
    downloadHtmlButton: string;
    printTitle: string;
    cafeHeaderLabel: string;
    workerInfoLabel: string;
    periodLabel: string;
    summarySectionTitle: string;
    signatureWorker: string;
    signatureAdmin: string;
  };
  advances: {
    title: string;
    subtitle: string;
    createButton: string;
    createTitle: string;
    emptyTitle: string;
    emptyDesc: string;
    statuses: {
      active: string;
      closed: string;
    };
    totalOutstandingLabel: string;
    activeCountLabel: string;
    selectWorkerLabel: string;
    totalAmountLabel: string;
    advanceDateLabel: string;
    modeByCount: string;
    modeByAmount: string;
    installmentsCountLabel: string;
    installmentAmountLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    remainingBalanceLabel: string;
    paidOfTotalInstallments: string;
    installmentLabel: string;
    deferredMonthsLabel: string;
    deferredThisMonthBadge: string;
    editInstallmentAction: string;
    deferMonthAction: string;
    closeAdvanceAction: string;
    editInstallmentTitle: string;
    newInstallmentAmountLabel: string;
    deferMonthTitle: string;
    deferMonthLabel: string;
    closeAdvanceTitle: string;
    closeAdvanceDesc: string;
    mandatoryReasonLabel: string;
    mandatoryReasonPlaceholder: string;
    reasonRequiredError: string;
    createdSuccess: string;
    installmentUpdatedSuccess: string;
    monthDeferredSuccess: string;
    closedSuccess: string;
    workerMyAdvancesTitle: string;
    workerNoAdvances: string;
  };
  advanceRequests: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyDesc: string;
    requestButton: string;
    requestTitle: string;
    amountLabel: string;
    installmentsCountLabel: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    submitButton: string;
    requestSentSuccess: string;
    myRequestsTitle: string;
    noMyRequests: string;
    approveTitle: string;
    approveDesc: string;
    rejectTitle: string;
    rejectDesc: string;
    reviewNoteLabel: string;
    reviewNotePlaceholder: string;
    approvedSuccess: string;
    rejectedSuccess: string;
    requestedByLabel: string;
    installmentsSuffix: string;
  };
  expenses: {
    title: string;
    subtitle: string;
    tabExpenses: string;
    tabRecurring: string;
    tabCategories: string;
    addExpense: string;
    editExpense: string;
    deleteExpenseTitle: string;
    deleteExpenseDesc: string;
    addRecurring: string;
    editRecurring: string;
    deleteRecurringTitle: string;
    deleteRecurringDesc: string;
    addCategory: string;
    editCategory: string;
    syncRecurringButton: string;
    syncRecurringDone: string;
    seedDemoButton: string;
    seedDemoLoading: string;
    seedDemoDone: string;
    monthFilterLabel: string;
    categoryFilterLabel: string;
    allMonthsOption: string;
    totalMonthExpenses: string;
    expensesCountLabel: string;
    amountLabel: string;
    dateLabel: string;
    categoryLabel: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    supplierLabel: string;
    supplierPlaceholder: string;
    receiptLabel: string;
    receiptUploadButton: string;
    receiptUploading: string;
    receiptCompressedHint: string;
    receiptStorageFallbackHint: string;
    receiptUrlPlaceholder: string;
    viewReceipt: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    reasonRequiredError: string;
    recurringBadge: string;
    recurringTitleLabel: string;
    recurringTitlePlaceholder: string;
    dayOfMonthLabel: string;
    activeToggleLabel: string;
    categoryNameArLabel: string;
    categoryNameEnLabel: string;
    categoryNameFrLabel: string;
    hideCategory: string;
    showCategory: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyRecurring: string;
    createdSuccess: string;
    updatedSuccess: string;
    deletedSuccess: string;
    recurringSavedSuccess: string;
    recurringDeletedSuccess: string;
    categorySavedSuccess: string;
    payrollExcludedNote: string;
  };
  reports: {
    title: string;
    subtitle: string;
    presetToday: string;
    presetWeek: string;
    presetMonth: string;
    presetCustom: string;
    fromDateLabel: string;
    toDateLabel: string;
    workerFilterLabel: string;
    shiftFilterLabel: string;
    refreshButton: string;
    netProfitSectionTitle: string;
    formulaHint: string;
    salesRevenueLabel: string;
    cogsLabel: string;
    grossProfitLabel: string;
    expensesTotalLabel: string;
    paidPayrollLabel: string;
    netProfitLabel: string;
    completedOrdersLabel: string;
    unitsSoldLabel: string;
    avgOrderValueLabel: string;
    cancelledOrdersLabel: string;
    cancelledExcludedNote: string;
    salesByProductTitle: string;
    salesByCategoryTitle: string;
    salesByWorkerTitle: string;
    peakHoursTitle: string;
    expensesByCategoryTitle: string;
    inventoryReportTitle: string;
    consumptionTitle: string;
    wasteTitle: string;
    lowAndNegativeTitle: string;
    inventoryValuationLabel: string;
    attendanceReportTitle: string;
    attendanceMonthLabel: string;
    ordersCountSuffix: string;
    unitsSuffix: string;
    uncategorizedLabel: string;
    printTitle: string;
    periodLabel: string;
    generatedAtLabel: string;
  };
  shiftClosings: {
    title: string;
    subtitle: string;
    workerCloseShiftButton: string;
    workerShiftClosedBadge: string;
    modalTitle: string;
    modalSubtitle: string;
    dateLabel: string;
    shiftLabel: string;
    ordersCountLabel: string;
    expectedCashLabel: string;
    actualCashLabel: string;
    actualCashPlaceholder: string;
    differenceLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    submitButton: string;
    submitting: string;
    alreadyClosedTitle: string;
    alreadyClosedDesc: string;
    createdSuccess: string;
    offlineBlockedError: string;
    diffExact: string;
    diffSurplus: string;
    diffShortage: string;
    alertThresholdExceeded: string;
    filterAll: string;
    filterFlagged: string;
    emptyTitle: string;
    emptyDesc: string;
    adminEditButton: string;
    adminEditTitle: string;
    adminEditDesc: string;
    editReasonLabel: string;
    editReasonPlaceholder: string;
    reasonRequiredError: string;
    editedBadge: string;
    updatedSuccess: string;
    computedExpectedCashLabel: string;
    expectedCashMismatchBadge: string;
    expectedCashMismatchDesc: string;
  };
  notifications: {
    title: string;
    markAllRead: string;
    emptyTitle: string;
    emptyDesc: string;
    unreadLabel: string;
    newBadge: string;
    types: {
      cancel_request: string;
      advance_request: string;
      low_stock: string;
      negative_stock: string;
      forgot_checkout: string;
      shift_closing_diff: string;
      cancel_reviewed_approved: string;
      cancel_reviewed_rejected: string;
      advance_reviewed_approved: string;
      advance_reviewed_rejected: string;
      payroll_approved: string;
    };
  };
  owner: {
    title: string;
    subtitle: string;
    standaloneBadge: string;
    createCafeButton: string;
    createCafeTitle: string;
    searchPlaceholder: string;
    totalCafes: string;
    activeCafes: string;
    suspendedCafes: string;
    emptyTitle: string;
    emptyDesc: string;
    cafeNameLabel: string;
    cafeNamePlaceholder: string;
    cafeCodeLabel: string;
    cafeCodePlaceholder: string;
    cafeCodeHint: string;
    adminSectionTitle: string;
    adminFullNameLabel: string;
    adminFullNamePlaceholder: string;
    adminUsernameLabel: string;
    adminUsernamePlaceholder: string;
    adminPasswordLabel: string;
    adminPasswordPlaceholder: string;
    adminPhoneLabel: string;
    adminPhonePlaceholder: string;
    adminLoginHint: string;
    cafeCodeBadge: string;
    adminLabel: string;
    createdAtLabel: string;
    legacyBadge: string;
    editNameAction: string;
    editNameTitle: string;
    suspendAction: string;
    activateAction: string;
    toggleConfirmTitle: string;
    toggleConfirmSuspendDesc: string;
    toggleConfirmActivateDesc: string;
    createdSuccess: string;
    updatedSuccess: string;
    statusChangedSuccess: string;
      noAdminLinked: string;
      createdHandoffNotice: string;
      tempPasswordLabel: string;
      copyCredentialsButton: string;
      credentialsCopied: string;
    };
  customers: {
    title: string;
    subtitle: string;
    workerSubtitle: string;
    searchPlaceholder: string;
    filterIndebted: string;
    filterAll: string;
    filterNearLimit: string;
    addCustomer: string;
    editCustomer: string;
    deleteCustomer: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    hasDebtDeleteError: string;
    totalDebtKpi: string;
    indebtedCountKpi: string;
    totalCustomersKpi: string;
    nearOrOverLimitKpi: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    noteLabel: string;
    notePlaceholder: string;
    creditLimitLabel: string;
    creditLimitHint: string;
    statusLabel: string;
    statusActive: string;
    statusBlocked: string;
    currentDebtLabel: string;
    availableCreditLabel: string;
    utilizationLabel: string;
    totalCreditSalesLabel: string;
    totalPaidLabel: string;
    recordPaymentButton: string;
    paymentTitle: string;
    paymentAmountLabel: string;
    paymentFullButton: string;
    paymentNoteLabel: string;
    paymentNotePlaceholder: string;
    paymentConfirmButton: string;
    paymentSuccess: string;
    historyButton: string;
    historyTitle: string;
    noHistory: string;
    txTypeCreditSale: string;
    txTypePayment: string;
    txTypeCreditCancel: string;
    balanceAfterLabel: string;
    ceilingSettingsTitle: string;
    ceilingSettingsDesc: string;
    defaultLimitLabel: string;
    maxCapLabel: string;
    maxCapHint: string;
    saveCeilingSettings: string;
    ceilingSettingsSaved: string;
    exceedsMaxCapError: string;
    nearLimitBadge: string;
    atLimitBadge: string;
    blockedBadge: string;
    createdSuccess: string;
    updatedSuccess: string;
    deletedSuccess: string;
    emptyIndebtedTitle: string;
    emptyIndebtedDesc: string;
    emptyAllTitle: string;
    emptyAllDesc: string;
    workerManageAction: string;
  };
  }

export const ar: TranslationSchema = {
  appName: 'إدارة المقهى',
  currencyShort: 'د.ت',
  currencyFull: 'دينار تونسي (TND)',
  paymentCashOnly: 'الدفع نقدي فقط',
  common: {
    save: 'حفظ',
    cancel: 'إلغاء',
    delete: 'حذف',
    edit: 'تعديل',
    create: 'إنشاء',
    confirm: 'تأكيد',
    close: 'إغلاق',
    search: 'بحث',
    loading: 'جاري التحميل...',
    errorTitle: 'حدث خطأ',
    retry: 'إعادة المحاولة',
    noData: 'لا توجد بيانات',
    active: 'فعّال',
    suspended: 'موقوف',
    admin: 'مدير',
    worker: 'عامل',
    unassigned: 'بدون وردية',
    all: 'الكل',
    requiredField: 'هذا الحقل مطلوب',
    comingSoon: 'قريباً',
    phaseTwoNotice: 'قسم المبيعات والصندوق النقدي متاح الآن.',
    phaseThreeNotice: 'ضبط الحضور التلقائي عبر شبكة المقهى سيتم تفعيله في المرحلة 3.',
    back: 'رجوع',
    hidden: 'مخفي',
    visible: 'ظاهر',
    notes: 'ملاحظات',
    optional: 'اختياري',
    approve: 'موافقة',
    reject: 'رفض',
    pending: 'قيد الانتظار',
    approved: 'مقبول',
    rejected: 'مرفوض',
    completed: 'مكتمل',
    cancelled: 'ملغى',
    loadMore: 'تحميل المزيد',
    loadingMore: 'جاري تحميل المزيد...',
    noMoreData: 'تم عرض كل السجلات',
    exportCsv: 'تصدير CSV',
    printPdf: 'طباعة / PDF',
    downloadHtml: 'حفظ نسخة HTML',
  },
  auth: {
    loginTitle: 'تسجيل الدخول',
    loginSubtitle: 'أدخل اسم المستخدم وكلمة المرور للمتابعة',
    usernameLabel: 'اسم المستخدم',
    usernamePlaceholder: 'مثال: ahmed.worker',
    passwordLabel: 'كلمة المرور',
    passwordPlaceholder: '••••••••',
    signInButton: 'دخول',
    signingIn: 'جاري تسجيل الدخول...',
    signOutButton: 'تسجيل الخروج',
    googleSignInButton: 'الدخول بحساب جوجل (للمدراء)',
    googleSigningIn: 'جاري التحقق عبر جوجل...',
    googleAdminHint: 'للمدراء المدعوين عبر جوجل أو بعد ربط حساب جوجل من الإعدادات. للمدير المُسجَّل مسبقاً: ادخل باسم المستخدم وكلمة المرور أعلاه.',
    orDivider: 'أو',
    setupTitle: 'إعداد المقهى وحساب المدير الأول',
    setupSubtitle: 'إعداد لمرة واحدة عند تشغيل النظام لأول مرة',
    cafeNameLabel: 'اسم المقهى',
    cafeNamePlaceholder: 'مثال: مقهى الياسمين',
    adminFullNameLabel: 'الاسم الكامل للمدير',
    adminFullNamePlaceholder: 'مثال: محمد بن علي',
    adminPhoneLabel: 'رقم الهاتف',
    adminPhonePlaceholder: 'مثال: 20123456',
    createAdminButton: 'إنشاء حساب المدير والبدء',
    creatingAdmin: 'جاري إنشاء الحساب...',
    noSelfSignupNote: 'التسجيل الذاتي معطّل. المدير فقط ينشئ حسابات العمال.',
    cafeCodeLabel: 'رمز المقهى',
    cafeCodePlaceholder: 'مثال: jasmine-cafe (اتركه فارغاً للمقهى الأول)',
    cafeCodeHint: 'يستطيع أصحاب المقاهي الإضافية إدخال رمز مقهاهم هنا، أو تركه فارغاً لحساب المقهى الأساسي.',
    cafeLoginTab: 'دخول المقهى',
    ownerLoginTab: 'الدخول كمالك',
    ownerEmailLabel: 'البريد الإلكتروني للمالك',
    ownerEmailPlaceholder: 'owner@example.com',
    ownerSignInHint: 'دخول مخصص لصاحب المنصة (الموثّق في owners) لإدارة المقاهي دون الحاجة لحساب مقهى.',
    errors: {
      invalidCredentials: 'بيانات الدخول غير صحيحة.',
      invalidUsernameFormat: 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل (أحرف إنجليزية، أرقام، نقطة أو شرطة).',
      weakPassword: 'كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.',
      usernameInUse: 'اسم المستخدم مستخدم مسبقاً في هذا المقهى.',
      accountSuspended: 'تم إيقاف هذا الحساب. يرجى مراجعة المدير.',
      accountNotFound: 'بيانات الحساب غير موجودة أو تم حذفه.',
      emailAuthDisabled: 'يرجى تفعيل تسجيل الدخول بالبريد/كلمة المرور من لوحة تحكم Firebase Authentication أولاً.',
      tooManyRequests: 'محاولات كثيرة متتالية. يرجى الانتظار قليلاً ثم المحاولة.',
      networkError: 'تعذر الاتصال بالشبكة. تحقق من الإنترنت.',
      unknown: 'تعذر إتمام العملية. يرجى المحاولة مجدداً.',
      invalidCafeCode: 'رمز المقهى يجب أن يتكون من 2 إلى 40 حرفاً إنجليزياً صغيراً أو أرقاماً أو شرطة (-).',
      cafeNotFound: 'رمز المقهى غير موجود. تحقق من الرمز وحاول مجدداً.',
      cafeSuspended: 'تم إيقاف هذا المقهى مؤقتاً. تواصل مع المالك.',
      invalidOwnerEmail: 'يرجى إدخال بريد إلكتروني صحيح للمالك.',
      notOwner: 'هذا الحساب غير مصرح له بالدخول كمالك للمنصة.',
      cafeCodeInUse: 'رمز المقهى مستخدم مسبقاً. اختر رمزاً آخر.',
      invalidCafeName: 'يرجى إدخال اسم صحيح للمقهى.',
      invalidFullName: 'الاسم الكامل يجب أن يكون حرفين على الأقل.',
      accountOrCafeSuspended: 'الحساب أو المقهى موقوف.',
      reservedCafeCode: 'رمز المقهى محجوز ولا يمكن استخدامه.',
      loginRateLimited: 'تم تجاوز 5 محاولات دخول فاشلة. يرجى الانتظار {seconds} ثانية.',
      bootstrapCheckFailed: 'تعذّر التحقق من حالة النظام، حاول مجدداً',
      googlePopupClosed: 'تم إغلاق نافذة تسجيل الدخول عبر جوجل قبل الإكمال.',
      googlePopupBlocked: 'تم حظر نافذة جوجل المنبثقة. اسمح بالنوافذ المنبثقة أو افتح التطبيق في تبويب مستقل وحاول مجدداً.',
      googleUnauthorizedDomain: 'نطاق التطبيق غير مضاف في النطاقات المعتمدة (Authorized domains) في إعدادات Firebase Authentication.',
      googleAuthDisabled: 'يرجى تفعيل تسجيل الدخول عبر Google من لوحة تحكم Firebase Authentication أولاً.',
      accountExistsDifferentCredential: 'هذا البريد مرتبط بطريقة دخول أخرى. ادخل بكلمة المرور ثم اربط حساب جوجل من الإعدادات.',
      sessionVerificationFailed: 'تعذر التحقق من بيانات حسابك من الخادم. تحقق من الاتصال وحاول مجدداً.',
      permissionDenied: 'ليس لديك صلاحية تنفيذ هذه العملية أو تعذر التحقق من الصلاحيات.',
      transactionConflict: 'تعارض تزامن البيانات أثناء الحفظ. يرجى المحاولة مجدداً.',
      quotaExceeded: 'تم تجاوز حد الطلبات المسموح مؤقتاً. يرجى المحاولة بعد قليل.',
      crossTenantDenied: 'عملية غير مصرح بها خارج نطاق المقهى.',
      noOutstandingDebt: 'لا يوجد دين قائم لهذا الحريف.',
      invalidPaymentAmount: 'يرجى إدخال مبلغ سداد صحيح أكبر من صفر.',
      exceedsGlobalCreditLimit: 'سقف الحريف يتجاوز الحد الأقصى العام المحدد في الإعدادات.',
      orderNotFound: 'تعذر العثور على الطلب أو طلب الإلغاء.',
      alreadyCancelled: 'هذا الطلب ملغى مسبقاً أو لم يعد مكتملاً.',
      tooManyIngredients: 'عدد المواد الخام في العملية يتجاوز الحد الأقصى للمعاملة الواحدة (8 مواد). قسّم العملية.',
      reasonRequired: 'يرجى كتابة سبب واضح (حرفان على الأقل).',
      offlineNotAllowed: 'تتطلب هذه العملية اتصالاً فعلياً بالإنترنت.',
      wifiRequired: 'يرجى الاتصال بشبكة الواي فاي المعتمدة للمقهى.',
      alreadyCheckedIn: 'تم تسجيل حضورك مسبقاً لوردية نشطة.',
    },
  },
  nav: {
    dashboard: 'الرئيسية',
    workers: 'العمال',
    shifts: 'الورديات',
    auditLog: 'التدقيق',
    settings: 'الإعدادات',
    salesPos: 'نقطة البيع',
    inventory: 'المخزون',
    products: 'المنتجات',
    orders: 'الطلبات',
    cancellations: 'الإلغاءات',
    attendance: 'الحضور',
    payroll: 'الرواتب',
    advances: 'السلف',
    advanceRequests: 'طلبات السلف',
    expenses: 'المصروفات',
    reports: 'التقارير',
    shiftClosings: 'إغلاق الورديات',
    customers: 'الحرفاء والديون',
    ownerCafes: 'إدارة المقاهي',
    home: 'حسابي',
    more: 'المزيد',
  },
  dashboard: {
    welcomePrefix: 'مرحباً،',
    subtitle: 'ملخص المبيعات اليومية والمخزون والفريق',
    totalWorkers: 'إجمالي العمال',
    activeWorkers: 'عمال فعّالون',
    suspendedWorkers: 'حسابات موقوفة',
    totalShifts: 'الورديات',
    todaySales: 'مبيعات اليوم',
    todayCups: 'الوحدات المباعة اليوم',
    topProduct: 'الأكثر مبيعاً اليوم',
    lowStockAlertsTitle: 'تنبيهات انخفاض المخزون',
    noLowStockAlerts: 'جميع المواد الخام فوق الحد الأدنى.',
    pendingCancelAlertsTitle: 'طلبات إلغاء معلقة',
    noPendingCancels: 'لا توجد طلبات إلغاء معلقة.',
    reviewNow: 'مراجعة الطلبات',
    monthlyPayrollTotal: 'مستحقات الرواتب للشهر',
    outstandingAdvancesTotal: 'إجمالي السلف القائمة',
    pendingAdvanceRequests: 'طلبات سلف معلقة',
    reviewAdvanceRequests: 'مراجعة طلبات السلف',
    seedDemoButton: 'إضافة بيانات تجريبية (5 منتجات و8 مواد)',
    seedDemoLoading: 'جاري إضافة البيانات التجريبية...',
    seedDemoDone: 'تمت إضافة الفئات و8 مواد خام و5 منتجات بوصفاتها بنجاح.',
    currencyLabel: 'العملة المعتمدة',
    paymentMethodLabel: 'طريقة الدفع',
    quickActions: 'إجراءات سريعة',
    addWorkerAction: 'إدارة العمال',
    addShiftAction: 'إدارة الورديات',
    upcomingModulesTitle: 'المرحلة القادمة',
    upcomingInventoryTitle: 'الحضور التلقائي عبر Wi-Fi',
    upcomingInventoryDesc: 'التحقق التلقائي من وجود العامل داخل المقهى عند تسجيل الحضور (المرحلة 3).',
    monthSales: 'مبيعات الشهر',
    monthExpenses: 'مصروفات الشهر',
    approxNetProfit: 'الربح الصافي التقديري',
    vsLastMonth: 'مقارنة بالشهر الماضي',
    noPrevMonthData: 'لا توجد بيانات للشهر الماضي بعد',
    quickExpensesAction: 'المصروفات',
    quickReportsAction: 'التقارير المالية',
    shiftClosingDiffAlertTitle: 'تنبيه فرق في إغلاق الوردية',
    offlineOrdersRebuildHint: 'توجد طلبات مسجلة دون اتصال؛ يوصى بإعادة بناء الملخص اليومي عند عودة الإنترنت.',
    rebuildNowAction: 'إعادة البناء',
    totalCustomerDebts: 'ديون الحرفاء القائمة',
    indebtedCustomersCount: 'حرفاء مديونون',
    quickCustomersAction: 'الحرفاء والديون',
  },
  workers: {
    title: 'إدارة العمال',
    subtitle: 'إنشاء وتعديل وإيقاف حسابات فريق العمل',
    addWorker: 'إضافة عامل',
    editWorker: 'تعديل بيانات العامل',
    searchPlaceholder: 'ابحث بالاسم أو اسم المستخدم...',
    filterAll: 'الكل',
    filterActive: 'الفعّالون',
    filterSuspended: 'الموقوفون',
    emptyTitle: 'لا يوجد عمال بعد',
    emptyDesc: 'ابدأ بإضافة أول عامل وتحديد راتبه وورديته.',
    fullNameLabel: 'الاسم الكامل',
    fullNamePlaceholder: 'الاسم واللقب',
    usernameLabel: 'اسم المستخدم',
    usernamePlaceholder: 'أحرف إنجليزية وأرقام فقط',
    usernameImmutableHint: 'لا يمكن تغيير اسم المستخدم بعد الإنشاء',
    passwordLabel: 'كلمة المرور',
    passwordPlaceholder: '8 أحرف على الأقل',
    phoneLabel: 'رقم الهاتف',
    phonePlaceholder: '20123456',
    salaryLabel: 'الراتب الشهري (د.ت)',
    salaryPlaceholder: '850.000',
    shiftLabel: 'الوردية',
    restDaysLabel: 'أيام الراحة الأسبوعية',
    restDaysHint: 'لن تُحتسب أيام الراحة كغياب في ملخص الحضور والرواتب.',
    weekdays: {
      sun: 'الأحد',
      mon: 'الإثنين',
      tue: 'الثلاثاء',
      wed: 'الأربعاء',
      thu: 'الخميس',
      fri: 'الجمعة',
      sat: 'السبت',
    },
    statusLabel: 'حالة الحساب',
    resetPassword: 'إعادة تعيين كلمة المرور',
    newPasswordLabel: 'كلمة المرور الجديدة',
    newPasswordPlaceholder: '8 أحرف على الأقل',
    suspendAccount: 'إيقاف الحساب',
    activateAccount: 'تفعيل الحساب',
    deleteAccount: 'حذف الحساب',
    deleteConfirmTitle: 'حذف حساب العامل',
    deleteConfirmDesc: 'هل أنت متأكد من حذف هذا الحساب نهائياً؟ سيتم تسجيل العملية في سجل التدقيق.',
    suspendConfirmTitle: 'تغيير حالة الحساب',
    suspendConfirmDesc: 'هل تريد إيقاف أو تفعيل وصول هذا العامل للتطبيق؟',
    createdSuccess: 'تم إنشاء حساب العامل بنجاح دون تسجيل خروجك.',
    updatedSuccess: 'تم تحديث بيانات العامل بنجاح.',
    statusChangedSuccess: 'تم تحديث حالة الحساب بنجاح.',
    deletedSuccess: 'تم حذف حساب العامل.',
    passwordResetSuccess: 'تم تحديث كلمة مرور العامل بنجاح.',
    passwordResetRequiresFunction: 'يتطلب تغيير كلمة مرور مستخدم آخر نشر دالة Cloud Function المرفقة في المشروع. تم توثيق المحاولة.',
  },
  shifts: {
    title: 'إدارة الورديات',
    subtitle: 'تعريف أوقات العمل وإسنادها للعمال',
    addShift: 'إضافة وردية',
    editShift: 'تعديل الوردية',
    emptyTitle: 'لا توجد ورديات بعد',
    emptyDesc: 'أنشئ وردية صباحية أو مسائية لإسنادها للعمال.',
    nameLabel: 'اسم الوردية',
    namePlaceholder: 'مثال: الوردية الصباحية',
    startTimeLabel: 'وقت البداية',
    endTimeLabel: 'وقت النهاية',
    assignedWorkersCount: 'عامل مسند',
    deleteConfirmTitle: 'حذف الوردية',
    deleteConfirmDesc: 'هل تريد حذف هذه الوردية؟ تأكد من نقل العمال المرتبطين بها.',
    createdSuccess: 'تم إنشاء الوردية بنجاح.',
    updatedSuccess: 'تم تحديث الوردية بنجاح.',
    deletedSuccess: 'تم حذف الوردية.',
  },
  inventory: {
    title: 'المخزون والمواد الخام',
    subtitle: 'متابعة الكميات، التوريد، الهدر، وحركات المخزون',
    addItem: 'إضافة مادة خام',
    editItem: 'تعديل المادة',
    emptyTitle: 'المخزون فارغ',
    emptyDesc: 'أضف المواد الخام مثل البن والحليب والأكواب أو استخدم البيانات التجريبية.',
    nameLabel: 'اسم المادة',
    namePlaceholder: 'مثال: بن قهوة',
    unitLabel: 'الوحدة',
    currentQtyLabel: 'الكمية الحالية',
    minThresholdLabel: 'الحد الأدنى للتنبيه',
    unitCostLabel: 'تكلفة الوحدة (د.ت)',
    lowStockBadge: 'مخزون منخفض',
    negativeStockBadge: 'رصيد سالب',
    recordSupply: 'توريد',
    recordWaste: 'هدر / تالف',
    adjustStock: 'تعديل يدوي',
    supplyQuantityLabel: 'الكمية الموردة',
    supplyPriceLabel: 'إجمالي سعر الشراء (د.ت)',
    supplierLabel: 'المورد',
    supplierPlaceholder: 'اسم المورد',
    supplyDateLabel: 'تاريخ التوريد',
    wasteQuantityLabel: 'الكمية التالفة',
    wasteReasonLabel: 'سبب الهدر / التلف',
    wasteReasonPlaceholder: 'مثال: تلف عبوة أو انسكاب',
    newQtyLabel: 'الكمية الجديدة الفعلية',
    adjustReasonLabel: 'سبب التعديل',
    movementsTitle: 'سجل حركات المخزون',
    noMovements: 'لا توجد حركات مخزون بعد.',
    deleteConfirmTitle: 'حذف المادة الخام',
    deleteConfirmDesc: 'هل تريد حذف هذه المادة؟ تأكد من إزالتها من وصفات المنتجات.',
    createdSuccess: 'تمت إضافة المادة الخام بنجاح.',
    updatedSuccess: 'تم تحديث بيانات المادة.',
    supplySuccess: 'تم تسجيل التوريد وتحديث الرصيد.',
    wasteSuccess: 'تم تسجيل الهدر وتحديث الرصيد.',
    adjustSuccess: 'تم تعديل الكمية يدوياً.',
    deletedSuccess: 'تم حذف المادة الخام.',
    productWasteButton: 'تلف / استهلاك منتج',
    productWasteTitle: 'تسجيل تلف أو استرجاع منتج جاهز',
    productWasteDesc: 'اختر المنتج وعدد الأكواب/الوحدات التالفة أو المسترجعة ليتم خصم موادها الخام تلقائياً من المخزون.',
    consumptionKindLabel: 'نوع الاستهلاك',
    consumptionKindWaste: 'تالف / مسكوب',
    consumptionKindReturned: 'مسترجع بعد التحضير',
    consumptionKindInternal: 'ضيافة / داخلي',
    selectProductLabel: 'المنتج',
    productCountLabel: 'العدد',
    noRecipeTag: 'بدون وصفة',
    deductionPreviewLabel: 'المواد التي سيتم خصمها من المخزون',
    productWasteReasonPlaceholder: 'مثال: كوب مسكوب أو طلب مسترجع بعد التحضير...',
    recordProductWasteButton: 'خصم من المخزون',
    productNoRecipeError: 'هذا المنتج لا يحتوي على مواد خام في وصفته.',
    productWasteSuccess: 'تم خصم مواد المنتج من المخزون وتسجيل الحركة.',
    units: {
      kg: 'كغ (kg)',
      g: 'غ (g)',
      L: 'لتر (L)',
      ml: 'مل (ml)',
      piece: 'قطعة',
    },
    movementTypes: {
      supply: 'توريد',
      sale: 'بيع',
      waste: 'هدر',
      adjustment: 'تعديل يدوي',
      return: 'إرجاع',
    },
  },
  products: {
    title: 'المنتجات والوصفات',
    subtitle: 'إدارة القائمة، الفئات، وربط كل منتج بمواد المخزون',
    addProduct: 'إضافة منتج',
    editProduct: 'تعديل المنتج',
    manageCategories: 'الفئات',
    addCategory: 'إضافة فئة',
    categoryNameAr: 'الاسم بالعربية',
    categoryNameEn: 'الاسم بالإنجليزية',
    categoryNameFr: 'الاسم بالفرنسية',
    emptyTitle: 'لا توجد منتجات بعد',
    emptyDesc: 'أضف منتجات المقهى مع الوصفة لحساب التكلفة والربح تلقائياً.',
    nameArLabel: 'اسم المنتج (عربي)',
    nameEnLabel: 'اسم المنتج (English)',
    nameFrLabel: 'اسم المنتج (Français)',
    priceLabel: 'سعر البيع (د.ت)',
    categoryLabel: 'الفئة',
    imageUrlLabel: 'رابط الصورة (اختياري)',
    imageUrlPlaceholder: 'https://...',
    activeLabel: 'ظاهر للبيع',
    recipeTitle: 'الوصفة (الاستهلاك لكل وحدة بيع)',
    addIngredient: 'إضافة مادة للوصفة',
    ingredientMaterial: 'المادة الخام',
    ingredientQty: 'الكمية',
    ingredientUnit: 'الوحدة',
    noRecipeHint: 'لا توجد مواد مضافة للوصفة (لن يخصم من المخزون).',
    computedCostLabel: 'التكلفة التقديرية',
    profitMarginLabel: 'هامش الربح',
    deleteConfirmTitle: 'حذف المنتج',
    deleteConfirmDesc: 'هل أنت متأكد من حذف هذا المنتج؟',
    createdSuccess: 'تم إنشاء المنتج بنجاح.',
    updatedSuccess: 'تم تحديث المنتج بنجاح.',
    deletedSuccess: 'تم حذف المنتج.',
    categoryCreatedSuccess: 'تمت إضافة الفئة.',
    categoryDeletedSuccess: 'تم حذف الفئة.',
    noCategoriesWarning: 'أضف فئة منتجات واحدة على الأقل (من زر "الفئات") قبل إنشاء منتج جديد.',
    consumptionRulesButton: 'قواعد السكر والكميات',
    consumptionRulesTitle: 'توزيع السكر والمواد بالدفعة أو الفئة',
    consumptionRulesSubtitle: 'حدّد وتعديل معدل استهلاك المواد (مثال: 1 كغ بن = 80 قهوة، أو حصة السكر لكل قهوة وشاي وعصير).',
    categoryRulesTab: 'حسب الفئة (سكر/مواد)',
    batchYieldTab: 'بالدفعة (مثال: 1 كغ = 80)',
    entryModeLabel: 'طريقة الحساب',
    entryModeByBatch: 'بالعلبة / الدفعة',
    entryModeDirect: 'مباشر للوحدة',
    switchToBatchHint: 'حساب بالدفعة',
    categoryBatchHint: 'حدّد الكمية (مثال: 1 قطعة/علبة سكر) مقسومة على عدد المشروبات في كل فئة (قهوة، شاي، عصير)، أو أدخل 0 للإزالة.',
    categoryDirectHint: 'أدخل الكمية المستهلكة لكل مشروب واحد في كل فئة (قهوة، شاي، عصير)، أو أدخل 0 للإزالة.',
    productsInCategoryCount: 'منتج',
    perServingShort: 'وحدة',
    removedFromCategoryHint: 'ستُزال من الفئة',
    clearFromCategory: 'إزالة من هذه الفئة',
    batchQtyLabel: 'كمية الدفعة',
    servingsCountLabel: 'عدد المشروبات',
    perServingComputedLabel: 'الاستهلاك المحسوب لكل وحدة',
    selectAllProducts: 'تحديد الكل',
    clearSelection: 'إلغاء التحديد',
    applyCategoryRulesButton: 'حفظ وتطبيق على الفئات',
    applyBatchRuleButton: 'تطبيق على المنتجات المحددة',
    rulesNoChangesError: 'أدخل قيمة لفئة واحدة على الأقل قبل الحفظ.',
    rulesAppliedSuccess: 'تم تحديث وصفات {count} منتج بنجاح.',
  },
  pos: {
    title: 'نقطة البيع',
    cartTitle: 'السلة الحالية',
    emptyCart: 'اختر المنتجات لإضافتها للسلة',
    emptyProducts: 'لا توجد منتجات مفعّلة حالياً',
    noteLabel: 'ملاحظة الطلب',
    notePlaceholder: 'مثال: بدون سكر، كوب إضافي...',
    confirmOrder: 'تأكيد الطلب نقداً',
    confirmingOrder: 'جاري تسجيل الطلب...',
    orderSuccessPrefix: 'تم تسجيل الطلب رقم',
    lowStockWarningTitle: 'تنبيه: بعض المواد غير كافية في المخزون',
    lowStockWarningDesc: 'يمكنك إتمام البيع وسيتم تسجيل العجز بالسالب وتنبيه المدير.',
    maxCartItemsWarning: 'الحد الأقصى 7 منتجات مختلفة في الطلب الواحد.',
    orderSplitRequiredError: 'الطلب يتجاوز الحد المسموح به في عملية واحدة (المنتجات الفريدة + المواد الخام الفريدة + 5 > 20). يرجى تقسيم الطلب إلى طلبين.',
    totalLabel: 'المجموع',
    itemsCountLabel: 'الأصناف',
    todayShiftOrdersTitle: 'طلبات ورديتي اليوم',
    noShiftOrdersToday: 'لا توجد طلبات مسجلة في ورديتك اليوم.',
    requestCancel: 'طلب إلغاء',
    cancelReasonLabel: 'سبب طلب الإلغاء',
    cancelReasonPlaceholder: 'مثال: خطأ في الإدخال أو تراجع الزبون',
    submitCancelRequest: 'إرسال طلب الإلغاء',
    cancelRequestSent: 'تم إرسال طلب الإلغاء للمدير.',
    cancelRequestedBadge: 'طلب إلغاء معلق',
    offlineOrderBadge: 'مسجل دون اتصال',
    offlineModePosNotice: 'وضع عدم الاتصال: تُحفظ الطلبات محلياً وتُزامَن تلقائياً عند عودة الإنترنت.',
    viewMaterialsButton: 'المواد الخام',
    materialsSheetTitle: 'المواد الخام والمخزون',
    materialsEmpty: 'لا توجد مواد خام مضافة بعد.',
    materialsSearchPlaceholder: 'ابحث باسم المادة الخام...',
    materialsLowOnlyFilter: 'المنخفض فقط',
    materialsAvailableBadge: 'متوفر',
    materialsMinThresholdPrefix: 'الحد الأدنى:',
    dataSyncError: 'تعذّر تحميل أو مزامنة البيانات. تحقق من الاتصال وصلاحيات الحساب.',
    paymentMethodLabel: 'طريقة الدفع',
    payCashOption: 'نقداً',
    payCreditOption: 'بالآجل (دين)',
    confirmCreditOrder: 'تأكيد بالآجل (دين)',
    selectCustomerLabel: 'اختر الحريف',
    searchCustomerPlaceholder: 'ابحث باسم الحريف أو رقم الهاتف...',
    noActiveCustomersHint: 'لا يوجد حرفاء مفعّلون حالياً. أضف حريفاً من قائمة الحرفاء أولاً.',
    currentDebtShort: 'الدين الحالي',
    creditLimitShort: 'سقف الدين',
    availableCreditShort: 'المتاح',
    creditLimitExceededError: 'تجاوز سقف التدين المسموح لهذا الحريف.',
    creditRequiresOnlineError: 'الدفع بالآجل يتطلب اتصالاً بالإنترنت للتحقق من سقف التدين.',
    creditCustomerRequiredError: 'يرجى اختيار الحريف لإتمام الدفع بالآجل.',
    creditZeroAmountError: 'لا يمكن تسجيل طلب بالآجل بمبلغ 0 د.ت.',
    customerBlockedError: 'تم إيقاف الدفع بالآجل لهذا الحريف.',
    creditSaleBadge: 'بالآجل',
    cashSaleBadge: 'نقداً',
    quickAddCustomerButton: 'حريف جديد',
    orderSplitCreditError: 'الطلب بالآجل يتجاوز الحد المسموح به في عملية واحدة. قلل عدد الأصناف أو قسّم الطلب.',
  },
  orders: {
    title: 'الطلبات',
    subtitle: 'سجل الطلبات النقدية وبالآجل اليومية والسابقة',
    filterAll: 'الكل',
    filterCompleted: 'مكتملة',
    filterCancelled: 'ملغاة',
    orderNumberPrefix: 'طلب #',
    directCancelButton: 'إلغاء مباشر',
    directCancelTitle: 'إلغاء الطلب',
    directCancelDesc: 'سيتم تغيير حالة الطلب إلى ملغى وإرجاع كميات الوصفة إلى المخزون.',
    directCancelKeepDeductedDesc: 'سيتم إلغاء الطلب مالياً مع الإبقاء على خصم المواد الخام المستهلكة في التحضير.',
    cancelSuccess: 'تم إلغاء الطلب وإرجاع المخزون بنجاح.',
    cancelSuccessKeepDeducted: 'تم إلغاء الطلب مع بقاء المواد المستهلكة مخصومة من المخزون.',
    stockImpactLabel: 'تأثير الإلغاء على المخزون',
    stockKeepDeductedOption: 'تم التحضير / مسترجع (الإبقاء على الخصم)',
    stockRestoreOption: 'خطأ قبل التحضير (إرجاع للمخزون)',
    emptyTitle: 'لا توجد طلبات بعد',
    emptyDesc: 'ستظهر الطلبات النقدية وبالآجل فور تسجيلها من شاشة البيع.',
    byWorkerLabel: 'العامل:',
    cancelReasonPrefix: 'سبب الإلغاء:',
    cashBadge: 'نقداً',
    creditBadge: 'بالآجل',
    customerLabel: 'الحريف:',
    creditCancelledRestored: 'تم خصم مبلغ الطلب الملغى من دين الحريف.',
  },
  cancellations: {
    title: 'طلبات الإلغاء',
    subtitle: 'مراجعة طلبات العمال لإلغاء الطلبات',
    emptyTitle: 'لا توجد طلبات إلغاء',
    emptyDesc: 'عند إرسال عامل لطلب إلغاء سيظهر هنا للموافقة أو الرفض.',
    approveTitle: 'الموافقة على الإلغاء',
    approveDesc: 'سيتم إلغاء الطلب وإرجاع جميع مواد الوصفة إلى المخزون في عملية واحدة.',
    approveKeepDeductedDesc: 'سيتم إلغاء الطلب مالياً مع الإبقاء على استهلاك البن والسكر والمواد كما هو في المخزون.',
    rejectTitle: 'رفض طلب الإلغاء',
    rejectDesc: 'سيبقى الطلب مكتملاً كما هو ولن يُرجع للمخزون.',
    reviewNoteLabel: 'ملاحظة المدير (اختياري)',
    reviewNotePlaceholder: 'سبب الموافقة أو الرفض...',
    approvedSuccess: 'تمت الموافقة على الإلغاء وإرجاع المخزون.',
    approvedKeepDeductedSuccess: 'تمت الموافقة على الإلغاء مع الإبقاء على خصم المواد المستهلكة.',
    rejectedSuccess: 'تم رفض طلب الإلغاء.',
    requestedByLabel: 'مقدّم الطلب:',
  },
  audit: {
    title: 'سجل التدقيق',
    subtitle: 'توثيق كافة العمليات على الحسابات والمخزون والطلبات',
    emptyTitle: 'السجل فارغ',
    emptyDesc: 'ستظهر هنا كل العمليات الإدارية مع التوقيت والمنفذ.',
    byLabel: 'بواسطة:',
    targetLabel: 'الهدف:',
    actions: {
      BOOTSTRAP_ADMIN: 'تأسيس حساب المدير',
      CREATE_ACCOUNT: 'إنشاء حساب عامل',
      UPDATE_ACCOUNT: 'تعديل بيانات حساب',
      SUSPEND_ACCOUNT: 'إيقاف حساب',
      ACTIVATE_ACCOUNT: 'تفعيل حساب',
      RESET_PASSWORD: 'إعادة تعيين كلمة المرور',
      DELETE_ACCOUNT: 'حذف حساب',
      CREATE_SHIFT: 'إنشاء وردية',
      UPDATE_SHIFT: 'تعديل وردية',
      DELETE_SHIFT: 'حذف وردية',
      CREATE_INVENTORY_ITEM: 'إضافة مادة مخزون',
      UPDATE_INVENTORY_ITEM: 'تعديل مادة مخزون',
      DELETE_INVENTORY_ITEM: 'حذف مادة مخزون',
      STOCK_SUPPLY: 'تسجيل توريد',
      STOCK_WASTE: 'تسجيل هدر / تالف',
      STOCK_ADJUSTMENT: 'تعديل مخزون يدوي',
      CREATE_CATEGORY: 'إضافة فئة منتجات',
      DELETE_CATEGORY: 'حذف فئة منتجات',
      CREATE_PRODUCT: 'إضافة منتج',
      UPDATE_PRODUCT: 'تعديل منتج',
      DELETE_PRODUCT: 'حذف منتج',
      REQUEST_CANCEL: 'طلب إلغاء طلبية',
      APPROVE_CANCEL: 'الموافقة على إلغاء طلبية',
      REJECT_CANCEL: 'رفض إلغاء طلبية',
      CANCEL_ORDER: 'إلغاء مباشر لطلبية',
      SEED_DEMO_DATA: 'إضافة بيانات تجريبية',
      UPDATE_WIFI_SETTINGS: 'تحديث إعدادات شبكة الحضور',
      MANUAL_ATTENDANCE_CREATE: 'إضافة سجل حضور يدوي',
      MANUAL_ATTENDANCE_UPDATE: 'تعديل سجل حضور يدوي',
      MANUAL_ATTENDANCE_DELETE: 'حذف سجل حضور يدوي',
      GENERATE_PAYROLL_DRAFTS: 'إنشاء كشوف رواتب الشهر',
      UPDATE_PAYROLL_DRAFT: 'تعديل مسودة راتب',
      APPROVE_PAYROLL: 'اعتماد كشف راتب',
      UNAPPROVE_PAYROLL: 'إرجاع كشف راتب لمسودة',
      PAY_PAYROLL: 'صرف راتب نقداً',
      CANCEL_PAYROLL_PAYMENT: 'إلغاء صرف راتب',
      CREATE_ADVANCE: 'منح سلفة نقدية',
      UPDATE_ADVANCE_INSTALLMENT: 'تعديل قسط سلفة',
      DEFER_ADVANCE_MONTH: 'تأجيل قسط سلفة لشهر',
      CLOSE_ADVANCE: 'إغلاق سلفة',
      APPROVE_ADVANCE_REQUEST: 'الموافقة على طلب سلفة',
      REJECT_ADVANCE_REQUEST: 'رفض طلب سلفة',
      SEED_PAYROLL_DEMO: 'إضافة بيانات تجريبية للرواتب والسلف',
      CREATE_EXPENSE_CATEGORY: 'إضافة تصنيف مصروفات',
      UPDATE_EXPENSE_CATEGORY: 'تعديل تصنيف مصروفات',
      CREATE_EXPENSE: 'تسجيل مصروف',
      UPDATE_EXPENSE: 'تعديل مصروف',
      DELETE_EXPENSE: 'حذف مصروف',
      CREATE_RECURRING_EXPENSE: 'إنشاء مصروف شهري متكرر',
      UPDATE_RECURRING_EXPENSE: 'تعديل مصروف متكرر',
      DELETE_RECURRING_EXPENSE: 'حذف مصروف متكرر',
      AUTO_GENERATE_RECURRING_EXPENSE: 'توليد تلقائي لمصروف شهري',
      SEED_EXPENSES_DEMO: 'إضافة بيانات تجريبية للمصروفات',
      CREATE_SHIFT_CLOSING: 'إغلاق وردية',
      UPDATE_SHIFT_CLOSING: 'تعديل إغلاق وردية',
      REBUILD_DAILY_SUMMARIES: 'إعادة بناء الملخصات اليومية',
      EXPORT_BACKUP: 'تصدير نسخة احتياطية JSON',
      CREATE_CAFE: 'إنشاء مقهى جديد',
      UPDATE_CAFE: 'تحديث بيانات المقهى',
      TOGGLE_CAFE_STATUS: 'تغيير حالة المقهى',
      CREATE_ADMIN_INVITE: 'دعوة مدير جديد عبر جوجل',
      CANCEL_ADMIN_INVITE: 'إلغاء دعوة مدير',
      CLAIM_ADMIN_INVITE: 'تفعيل حساب مدير عبر دعوة جوجل',
      CREATE_CUSTOMER: 'إضافة حريف جديد',
      UPDATE_CUSTOMER: 'تعديل بيانات وسقف حريف',
      DELETE_CUSTOMER: 'حذف حساب حريف',
      CUSTOMER_DEBT_PAYMENT: 'تسجيل دفعة سداد دين حريف',
      UPDATE_CREDIT_SETTINGS: 'تحديث إعدادات سقف التدين',
    },
  },
  attendance: {
    title: 'الحضور والانصراف',
    subtitle: 'متابعة حالة العمال، السجل اليومي، والملخص الشهري',
    workerTabTitle: 'الحضور والانصراف',
    checkInButton: 'تسجيل الحضور',
    checkOutButton: 'تسجيل الانصراف',
    checkingIn: 'جاري تسجيل الحضور...',
    checkingOut: 'جاري تسجيل الانصراف...',
    checkInSuccess: 'تم تسجيل حضورك بنجاح.',
    checkOutSuccess: 'تم تسجيل انصرافك بنجاح.',
    alreadyCheckedInError: 'لديك تسجيل حضور مفتوح حالياً.',
    mustConnectWifiHint: 'يجب الاتصال بشبكة الواي فاي المعتمدة للمقهى لتفعيل الزر.',
    workingDurationLabel: 'مدة العمل الجارية',
    networkStatusCafe: 'متصل بشبكة المقهى ✅',
    networkStatusOther: 'متصل بشبكة أخرى ❌',
    networkStatusDisconnected: 'بدون اتصال واي فاي',
    permissionDeniedAlert: 'تم رفض إذن الموقع (Location). فعّل الإذن من إعدادات الهاتف لقراءة شبكة الواي فاي.',
    gpsDisabledAlert: 'خدمة الموقع (GPS) مغلقة. شغّل الموقع (GPS) على أندرويد للتحقق من شبكة المقهى.',
    mockModeLabel: 'وضع المحاكاة (للاختبار)',
    realModeLabel: 'الوضع الحقيقي (Capacitor)',
    mockConnectCafe: 'اتصل بشبكة المقهى',
    mockConnectOther: 'اتصل بشبكة أخرى',
    mockDisconnect: 'بدون اتصال',
    myMonthlyHistoryTitle: 'سجل حضوري هذا الشهر',
    noMonthlyRecords: 'لا توجد سجلات حضور مسجلة هذا الشهر.',
    liveWorkersStatusTitle: 'حالة العمال الآن',
    statuses: {
      working: '🟢 يعمل حالياً',
      not_arrived: '⚪ لم يحضر',
      late: '🔴 متأخر',
      checked_out: '⚫ انصرف',
      absent: '🏖️ غائب',
    },
    forgotCheckoutAlertTitle: 'تنبيه: منسي الانصراف (أكثر من 14 ساعة)',
    forgotCheckoutHoursSuffix: 'ساعة مفتوحة',
    closeNowAction: 'تصحيح وإغلاق',
    dailyLogTab: 'السجل اليومي',
    monthlySummaryTab: 'الملخص الشهري',
    filterDateLabel: 'التاريخ',
    filterMonthLabel: 'الشهر',
    filterWorkerLabel: 'العامل',
    filterShiftLabel: 'الوردية',
    addManualButton: 'إضافة حضور يدوي',
    editManualTitle: 'تعديل سجل حضور',
    addManualTitle: 'إضافة سجل حضور يدوي',
    deleteManualTitle: 'حذف سجل الحضور',
    deleteManualDesc: 'أدخل سبب حذف سجل الحضور ليتم توثيقه في سجل التدقيق.',
    checkInLabel: 'الدخول',
    checkOutLabel: 'الخروج',
    hoursLabel: 'الساعات',
    lateLabel: 'التأخير',
    earlyLeaveLabel: 'انصراف مبكر',
    daysPresentLabel: 'أيام الحضور',
    totalHoursLabel: 'إجمالي الساعات',
    totalLateLabel: 'مجموع التأخير',
    absencesLabel: 'الغيابات',
    manualEditBadge: 'معدّل يدوياً',
    reasonLabel: 'السبب (إجباري)',
    reasonPlaceholder: 'مثال: نسيان تسجيل الانصراف أو عطل في الشبكة...',
    reasonRequiredError: 'يجب إدخال سبب واضح للتعديل اليدوي.',
    manualSavedSuccess: 'تم حفظ سجل الحضور وتوثيقه في سجل التدقيق.',
    manualDeletedSuccess: 'تم حذف سجل الحضور وتوثيقه.',
    stillWorkingLabel: 'يعمل الآن',
    minutesUnit: 'د',
    hoursShort: 'س',
    minutesShort: 'د',
    noRecordsForFilter: 'لا توجد سجلات مطابقة للفلتر المحدد.',
    offlineDisabledHint: 'تسجيل الحضور والانصراف يتطلب اتصالاً بالإنترنت لحماية توقيت الخادم.',
    webMockDisabledAlert: 'التحقق التلقائي من Wi-Fi في المتصفح يتطلب تفعيل "وضع المحاكاة (Mock)" من إعدادات المدير، أو استخدام تطبيق Android.',
    syncPermissionError: 'تعذّر حفظ أو مزامنة الحضور بسبب الصلاحيات أو إعدادات الشبكة. تحقق من تفعيل الحساب وإعدادات الحضور.',
  },
  workerHome: {
    greeting: 'أهلاً بك،',
    roleLabel: 'حساب عامل',
    shiftSectionTitle: 'الوردية المسندة',
    noShiftAssigned: 'لم يتم إسناد وردية بعد',
    shiftHoursLabel: 'التوقيت',
    salarySectionTitle: 'البيانات المالية',
    monthlySalaryLabel: 'الراتب الشهري',
    cafePolicyTitle: 'نظام الدفع',
    wifiSectionTitle: 'شبكة المقهى (Wi-Fi)',
    wifiConnected: 'متصل بشبكة المقهى',
    wifiDisconnected: 'غير متصل بشبكة المقهى',
    wifiNetworkLabel: 'الشبكة الحالية:',
    wifiPhaseHint: 'جاهز للربط التلقائي في المرحلة 3',
    materialsCardTitle: 'المواد الخام والمخزون',
    materialsCountLabel: 'مادة مسجلة',
    materialsLowCountLabel: 'منخفض/نافد',
    viewMaterialsAction: 'عرض المواد',
  },
  settings: {
    title: 'الإعدادات',
    subtitle: 'تخصيص اللغة والمظهر ومعلومات التطبيق',
    languageLabel: 'لغة التطبيق',
    themeLabel: 'المظهر',
    themeLight: 'فاتح',
    themeDark: 'داكن',
    cafeInfoTitle: 'بيانات المقهى',
    wifiSimulationTitle: 'اختبار مزود Wi-Fi (المرحلة 3)',
    wifiSimulationDesc: 'تبديل حالة الاتصال الوهمية عبر MockWifiProvider',
    wifiToggleButton: 'تبديل حالة شبكة المقهى',
    installAppTitle: 'تثبيت التطبيق على الهاتف',
    installAppDesc: 'ثبّت التطبيق للوصول السريع والعمل بواجهة مستقلة',
    installButton: 'تثبيت التطبيق',
    installIosButton: 'طريقة التثبيت على iOS',
    installIosTitle: 'التثبيت على iPhone / iPad',
    installIosSteps: '1. اضغط على زر المشاركة في متصفح Safari.\n2. اختر "إضافة إلى الشاشة الرئيسية".',
    offlineBanner: 'وضع عدم الاتصال — يتم عرض البيانات المخزنة مؤقتاً',
    syncingBanner: 'جاري مزامنة العمليات المعلقة مع الخادم...',
    accountSectionTitle: 'الحساب',
    wifiAdminTitle: 'إعدادات شبكة المقهى والحضور (Wi-Fi)',
    wifiAdminDesc: 'تحديد الشبكات المعتمدة (SSID + BSSID) وحدود التسامح ووضع الاختبار',
    allowedNetworksLabel: 'الشبكات المعتمدة',
    ssidLabel: 'اسم الشبكة (SSID)',
    ssidPlaceholder: 'مثال: Cafe_Jasmine_5G',
    bssidLabel: 'عنوان الراوتر (BSSID)',
    bssidPlaceholder: '00:11:22:33:44:55',
    addNetworkButton: 'إضافة شبكة',
    useCurrentNetworkButton: 'استخدم الشبكة الحالية',
    noNetworksAdded: 'لم تتم إضافة شبكات بعد (يُستخدم الافتراضي في المحاكاة).',
    lateToleranceLabel: 'دقائق السماح للتأخير',
    earlyLeaveToleranceLabel: 'دقائق السماح للانصراف المبكر',
    mockModeToggleLabel: 'تفعيل وضع المحاكاة (Mock) للاختبار',
    saveWifiSettingsButton: 'حفظ إعدادات الحضور',
    wifiSettingsSaved: 'تم حفظ إعدادات الحضور والشبكات بنجاح.',
    duplicateOrInvalidNetwork: 'يرجى إدخال SSID وBSSID صحيحين غير مكررين.',
    payrollAdminTitle: 'إعدادات الخصم التلقائي للرواتب',
    payrollAdminDesc: 'ضبط خصم دقائق التأخير وأيام الغياب من كشوف الرواتب (اختياري)',
    autoAttendanceDeductionLabel: 'تفعيل الخصم التلقائي من الحضور والغياب',
    latePenaltyPerMinuteLabel: 'قيمة الخصم لكل دقيقة تأخير (د.ت)',
    absencePenaltyPerDayLabel: 'قيمة الخصم لكل يوم غياب (د.ت)',
    savePayrollSettingsButton: 'حفظ إعدادات الرواتب',
    payrollSettingsSaved: 'تم حفظ إعدادات الخصم التلقائي بنجاح.',
    shiftClosingAdminTitle: 'إعدادات إغلاق الوردية والنسخ الاحتياطي',
    shiftClosingDiffThresholdLabel: 'حد تنبيه فرق الصندوق (د.ت)',
    shiftClosingDiffThresholdHint: 'يصل إشعار للمدير عند تجاوز الفرق بين النقد الفعلي والمتوقع هذا الحد.',
    saveShiftClosingSettingsButton: 'حفظ حد التنبيه',
    shiftClosingSettingsSaved: 'تم حفظ حد تنبيه فرق الصندوق بنجاح.',
    rebuildSummariesButton: 'إعادة بناء الملخص اليومي (dailySummaries)',
    rebuildingSummaries: 'جاري إعادة بناء الملخصات...',
    rebuildSummariesDone: 'تمت إعادة بناء الملخصات اليومية بنجاح',
    exportBackupButton: 'تصدير نسخة احتياطية كاملة (JSON)',
    exportingBackup: 'جاري تصدير النسخة الاحتياطية...',
    exportBackupDone: 'تم تنزيل النسخة الاحتياطية بنجاح',
    changePasswordTitle: 'تغيير كلمة المرور',
    changePasswordDesc: 'أدخل كلمة المرور الحالية ثم اختر كلمة مرور جديدة من 8 أحرف على الأقل.',
    currentPasswordLabel: 'كلمة المرور الحالية',
    newPasswordLabel: 'كلمة المرور الجديدة',
    newPasswordPlaceholder: '8 أحرف على الأقل',
    confirmNewPasswordLabel: 'تأكيد كلمة المرور الجديدة',
    confirmNewPasswordPlaceholder: 'أعد إدخال كلمة المرور الجديدة',
    changePasswordButton: 'تحديث كلمة المرور',
    changingPassword: 'جاري تحديث كلمة المرور...',
    passwordChangedSuccess: 'تم تغيير كلمة المرور بنجاح.',
    passwordMinLengthError: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.',
    passwordMismatchError: 'كلمة المرور الجديدة وتأكيدها غير متطابقين.',
    wrongCurrentPassword: 'كلمة المرور الحالية غير صحيحة.',
    weakNewPassword: 'كلمة المرور الجديدة ضعيفة جداً. اختر كلمة مرور أقوى (8 أحرف على الأقل).',
    requiresRecentLoginError: 'مرّ وقت طويل على تسجيل دخولك. يرجى تسجيل الخروج والدخول مجدداً ثم المحاولة.',
    googleLinkTitle: 'ربط حساب جوجل',
    googleLinkDesc: 'اربط حسابك بحساب جوجل لتسجيل الدخول السريع من زر جوجل.',
    googleLinkedLabel: 'مرتبط بحساب جوجل:',
    googleNotLinkedLabel: 'لا يوجد حساب جوجل مرتبط حالياً.',
    linkGoogleButton: 'ربط حساب جوجل',
    linkingGoogle: 'جاري ربط حساب جوجل...',
    unlinkGoogleButton: 'فك ارتباط جوجل',
    unlinkingGoogle: 'جاري فك الارتباط...',
    googleLinkedSuccess: 'تم ربط حساب جوجل بحسابك بنجاح.',
    googleUnlinkedSuccess: 'تم فك ارتباط حساب جوجل.',
    googleAlreadyInUseError: 'حساب جوجل هذا مرتبط بحساب آخر بالفعل.',
    cannotUnlinkSoleProviderError: 'لا يمكن فك ارتباط جوجل لأنه وسيلة الدخول الوحيدة لهذا الحساب.',
    googleOnlyNoPasswordNote: 'يدخل هذا الحساب عبر جوجل فقط ولا يملك كلمة مرور.',
    googleRequiresRecentLoginError: 'لإكمال ربط أو فك ارتباط جوجل، سجّل الخروج ثم ادخل مجدداً وأعد المحاولة.',
    adminInvitesTitle: 'إدارة حسابات المدراء والدعوات (جوجل)',
    adminInvitesDesc: 'بصفتك المدير الرئيسي، يمكنك دعوة مدراء آخرين للدخول بحساب جوجل وإدارة حالتهم.',
    currentAdminsTitle: 'المدراء الحاليون',
    primaryAdminBadge: 'المدير الرئيسي',
    secondaryAdminBadge: 'مدير',
    noEmailRecorded: 'بدون بريد مسجل',
    suspendAdminAction: 'إيقاف',
    activateAdminAction: 'تفعيل',
    adminStatusUpdated: 'تم تحديث حالة المدير بنجاح.',
    inviteEmailLabel: 'البريد الإلكتروني لحساب جوجل',
    inviteEmailPlaceholder: 'admin@gmail.com',
    inviteEmailExactHint: 'اكتب البريد كما يظهر في حساب جوجل بالضبط (تنتهي صلاحية الدعوة خلال 6 أيام).',
    sendInviteButton: 'إرسال دعوة مدير',
    sendingInvite: 'جاري إرسال الدعوة...',
    inviteSentSuccess: 'تم إنشاء الدعوة بنجاح. يمكن للمدعو الآن الدخول عبر زر جوجل.',
    invalidInviteEmail: 'يرجى إدخال بريد إلكتروني صحيح لحساب جوجل.',
    pendingInvitesTitle: 'الدعوات المعلقة',
    noPendingInvites: 'لا توجد دعوات معلقة حالياً.',
    expiresAtLabel: 'تنتهي في:',
    cancelInviteButton: 'إلغاء الدعوة',
    inviteCancelledSuccess: 'تم إلغاء الدعوة.',
    invitePermissionError: 'هذه العملية متاحة للمدير الرئيسي فقط.',
  },
  payroll: {
    title: 'كشوف الرواتب الشهرية',
    subtitle: 'إنشاء ومراجعة واعتماد وصرف رواتب العمال نقداً',
    workerTabTitle: 'الراتب والسلف',
    monthLabel: 'الشهر',
    generateDraftsButton: 'إنشاء كشوف الشهر',
    generatingDrafts: 'جاري إنشاء الكشوف...',
    draftsGeneratedSuccess: 'تم إنشاء وتحديث مسودات كشوف الرواتب للشهر المحدد.',
    seedDemoButton: 'بيانات تجريبية للرواتب والسلف',
    seedDemoLoading: 'جاري تجهيز البيانات...',
    seedDemoDone: 'تمت إضافة سلف وكشوف رواتب تجريبية بنجاح.',
    statuses: {
      draft: 'مسودة',
      approved: 'معتمد',
      paid: 'مدفوع نقداً',
    },
    totalMonthPayroll: 'إجمالي مستحقات الشهر',
    slipsCountLabel: 'عدد الكشوف',
    emptyTitle: 'لا توجد كشوف لهذا الشهر',
    emptyDesc: 'اضغط على "إنشاء كشوف الشهر" لتوليد مسودات الرواتب تلقائياً للعمال الفعّالين.',
    workerEmptyTitle: 'لا توجد كشوف معتمدة بعد',
    workerEmptyDesc: 'ستظهر كشوف راتبك هنا فور اعتمادها أو صرفها من المدير.',
    slipDetailTitle: 'تفصيل كشف الراتب',
    baseSalaryLabel: 'الراتب الأساسي',
    baseSalaryMonthHint: 'يمكن تعديل الراتب الأساسي لهذا الشهر فقط طالما الكشف مسودة.',
    bonusesTitle: 'الحوافز والمكافآت',
    deductionsTitle: 'الخصومات اليدوية',
    addBonus: 'إضافة حافز',
    addDeduction: 'إضافة خصم',
    amountLabel: 'المبلغ (د.ت)',
    reasonLabel: 'السبب',
    dateLabel: 'التاريخ',
    noAdjustments: 'لا توجد بنود مضافة.',
    attendanceBreakdownTitle: 'تفصيل خصم الحضور والغياب',
    attendanceAutoDisabled: 'الخصم التلقائي للحضور معطّل حالياً من الإعدادات.',
    lateDeductionLine: 'التأخير',
    absenceDeductionLine: 'الغياب (بعد استثناء الراحة)',
    calculatedTotalLabel: 'المحسوب تلقائياً',
    appliedAmountLabel: 'المبلغ المطبّق',
    overrideCancelDeduction: 'إلغاء الخصم',
    restoreCalculatedDeduction: 'استعادة المحسوب',
    overriddenBadge: 'معدّل من المدير',
    advanceInstallmentsTitle: 'أقساط السلف للشهر',
    noAdvanceInstallments: 'لا توجد أقساط سلف مستحقة لهذا الشهر.',
    plannedInstallment: 'القسط المقرر',
    deductedInstallment: 'المخصوم',
    carriedOverBadge: 'مرحل للشهر القادم',
    carriedOverAlertTitle: 'تنبيه: تجاوز الأقساط لصافي الراتب',
    carriedOverAlertDesc: 'تم حماية صافي الراتب عند 0.000 د.ت وترحيل الفائض من السلف للأشهر القادمة:',
    netSalaryLabel: 'صافي الراتب المستحق',
    paymentMethodCash: 'الصرف نقدي فقط',
    approveButton: 'اعتماد الكشف',
    unapproveButton: 'إرجاع لمسودة',
    payCashButton: 'تأكيد الصرف نقداً',
    cancelPaymentButton: 'إلغاء الدفع وإرجاع لمسودة',
    saveDraftButton: 'حفظ التعديلات',
    cancelPaymentTitle: 'إلغاء صرف الراتب',
    cancelPaymentDesc: 'سيتم إرجاع الكشف إلى حالة مسودة وإعادة أرصدة السلف المخصومة في عملية ذرية واحدة.',
    cancelPaymentReasonLabel: 'سبب إلغاء الدفع (إجباري)',
    cancelPaymentReasonPlaceholder: 'مثال: خطأ في الحساب أو تعديل حافز...',
    reasonRequiredError: 'يجب إدخال سبب واضح لإلغاء الدفع.',
    draftSavedSuccess: 'تم حفظ تعديلات مسودة الراتب.',
    approvedSuccess: 'تم اعتماد كشف الراتب.',
    unapprovedSuccess: 'تم إرجاع الكشف إلى حالة مسودة.',
    paidSuccess: 'تم تسجيل صرف الراتب نقداً وتحديث أرصدة السلف.',
    paymentCancelledSuccess: 'تم إلغاء الدفع واستعادة أرصدة السلف.',
    paidOnLabel: 'تاريخ الصرف:',
    paidByLabel: 'تم الصرف بواسطة:',
    approvedByLabel: 'تم الاعتماد بواسطة:',
    lastCancelReasonLabel: 'سبب إلغاء الدفع السابق:',
    printPayslipButton: 'طباعة / تصدير PDF',
    downloadHtmlButton: 'حفظ نسخة للطباعة',
    printTitle: 'بطاقة راتب شهرية',
    cafeHeaderLabel: 'مقهى',
    workerInfoLabel: 'بيانات العامل',
    periodLabel: 'الفترة المالية',
    summarySectionTitle: 'ملخص الحساب',
    signatureWorker: 'توقيع العامل بالاستلام نقداً',
    signatureAdmin: 'توقيع وختم الإدارة',
  },
  advances: {
    title: 'إدارة السلف',
    subtitle: 'منح السلف، جدولة الأقساط الشهرية، التأجيل والإغلاق',
    createButton: 'منح سلفة',
    createTitle: 'تسجيل سلفة نقدية جديدة',
    emptyTitle: 'لا توجد سلف مسجلة',
    emptyDesc: 'سجّل سلفة لعامل ليتم خصم أقساطها تلقائياً في كشوف الرواتب الشهرية.',
    statuses: {
      active: 'سارية',
      closed: 'مغلقة / مسددة',
    },
    totalOutstandingLabel: 'إجمالي السلف القائمة',
    activeCountLabel: 'السلف السارية',
    selectWorkerLabel: 'العامل',
    totalAmountLabel: 'مبلغ السلفة (د.ت)',
    advanceDateLabel: 'تاريخ السلفة',
    modeByCount: 'تحديد عدد الأقساط',
    modeByAmount: 'تحديد قيمة القسط الشهري',
    installmentsCountLabel: 'عدد الأقساط الشهرية',
    installmentAmountLabel: 'قيمة القسط الشهري (د.ت)',
    noteLabel: 'ملاحظة',
    notePlaceholder: 'مثال: سلفة طارئة...',
    remainingBalanceLabel: 'الرصيد المتبقي',
    paidOfTotalInstallments: 'الأقساط المدفوعة:',
    installmentLabel: 'القسط الشهري',
    deferredMonthsLabel: 'أشهر مؤجلة:',
    deferredThisMonthBadge: 'مؤجلة لهذا الشهر',
    editInstallmentAction: 'تعديل القسط',
    deferMonthAction: 'تأجيل شهر',
    closeAdvanceAction: 'إغلاق السلفة',
    editInstallmentTitle: 'تعديل قيمة القسط الشهري',
    newInstallmentAmountLabel: 'القسط الشهري الجديد (د.ت)',
    deferMonthTitle: 'تأجيل القسط لشهر محدد',
    deferMonthLabel: 'الشهر المراد تأجيله',
    closeAdvanceTitle: 'إغلاق السلفة نهائياً',
    closeAdvanceDesc: 'سيتم إغلاق السلفة وإيقاف خصم أي أقساط متبقية في الأشهر القادمة.',
    mandatoryReasonLabel: 'السبب (إجباري للتدقيق)',
    mandatoryReasonPlaceholder: 'اكتب سبب التعديل أو التأجيل أو الإغلاق...',
    reasonRequiredError: 'يجب إدخال السبب للتوثيق في سجل التدقيق.',
    createdSuccess: 'تم تسجيل السلفة النقدية بنجاح.',
    installmentUpdatedSuccess: 'تم تحديث قيمة القسط وتوثيق السبب.',
    monthDeferredSuccess: 'تم تأجيل القسط للشهر المحدد.',
    closedSuccess: 'تم إغلاق السلفة بنجاح.',
    workerMyAdvancesTitle: 'سلفي الحالية والسابقة',
    workerNoAdvances: 'لا توجد سلف مسجلة باسمك.',
  },
  advanceRequests: {
    title: 'طلبات السلف',
    subtitle: 'مراجعة طلبات العمال والموافقة أو الرفض',
    emptyTitle: 'لا توجد طلبات سلف',
    emptyDesc: 'عند تقديم عامل لطلب سلفة سيظهر هنا للمراجعة.',
    requestButton: 'طلب سلفة جديدة',
    requestTitle: 'تقديم طلب سلفة للمدير',
    amountLabel: 'المبلغ المطلوب (د.ت)',
    installmentsCountLabel: 'عدد الأقساط المقترح (أشهر)',
    reasonLabel: 'سبب الطلب',
    reasonPlaceholder: 'مثال: مصاريف عائلية أو ظرف طارئ...',
    submitButton: 'إرسال طلب السلفة',
    requestSentSuccess: 'تم إرسال طلب السلفة للمدير بنجاح.',
    myRequestsTitle: 'سجل طلبات السلف',
    noMyRequests: 'لم ترسل أي طلبات سلف بعد.',
    approveTitle: 'الموافقة ومنح السلفة نقداً',
    approveDesc: 'سيتم إنشاء سلفة فعّالة تلقائياً وتبدأ أقساطها في كشوف الرواتب القادمة.',
    rejectTitle: 'رفض طلب السلفة',
    rejectDesc: 'سيتم تحديث حالة الطلب إلى مرفوض ولن تُنشأ أي سلفة.',
    reviewNoteLabel: 'ملاحظة المدير (اختياري)',
    reviewNotePlaceholder: 'مثال: تمت الموافقة والتسليم نقداً...',
    approvedSuccess: 'تمت الموافقة وإنشاء السلفة بنجاح.',
    rejectedSuccess: 'تم رفض طلب السلفة.',
    requestedByLabel: 'مقدّم الطلب:',
    installmentsSuffix: 'أقساط شهرية',
  },
  expenses: {
    title: 'إدارة المصروفات',
    subtitle: 'تسجيل المصروفات التشغيلية والمتكررة وتصنيفاتها مع الفواتير',
    tabExpenses: 'المصروفات',
    tabRecurring: 'المتكررة شهرياً',
    tabCategories: 'التصنيفات',
    addExpense: 'تسجيل مصروف',
    editExpense: 'تعديل المصروف',
    deleteExpenseTitle: 'حذف المصروف',
    deleteExpenseDesc: 'سيتم حذف هذا المصروف وتوثيق السبب في سجل التدقيق.',
    addRecurring: 'إضافة مصروف متكرر',
    editRecurring: 'تعديل المصروف المتكرر',
    deleteRecurringTitle: 'حذف المصروف المتكرر',
    deleteRecurringDesc: 'سيتم حذف القالب ولن يتم توليد مصروفات تلقائية جديدة منه مستقبلاً.',
    addCategory: 'إضافة تصنيف',
    editCategory: 'تعديل التصنيف',
    syncRecurringButton: 'توليد متكررة الشهر',
    syncRecurringDone: 'تم فحص وتوليد المصروفات المتكررة المستحقة لهذا الشهر.',
    seedDemoButton: 'إضافة بيانات تجريبية للمصروفات',
    seedDemoLoading: 'جاري إضافة بيانات المصروفات...',
    seedDemoDone: 'تمت إضافة تصنيفات ومصروفات تجريبية وقوالب شهرية بنجاح.',
    monthFilterLabel: 'الشهر',
    categoryFilterLabel: 'التصنيف',
    allMonthsOption: 'كل الأشهر',
    totalMonthExpenses: 'إجمالي المصروفات',
    expensesCountLabel: 'عدد العمليات',
    amountLabel: 'المبلغ (د.ت)',
    dateLabel: 'تاريخ المصروف',
    categoryLabel: 'التصنيف',
    descriptionLabel: 'الوصف',
    descriptionPlaceholder: 'مثال: فاتورة الكهرباء لشهر نوفمبر...',
    supplierLabel: 'المورد / الجهة (اختياري)',
    supplierPlaceholder: 'مثال: STEG / SONEDE / Topnet...',
    receiptLabel: 'صورة الفاتورة (اختياري)',
    receiptUploadButton: 'اختر أو التقط صورة (ضغط ≤ 800KB)',
    receiptUploading: 'جاري ضغط ورفع الفاتورة...',
    receiptCompressedHint: 'تم ضغط الصورة بنجاح',
    receiptStorageFallbackHint: 'خدمة Firebase Storage غير مفعّلة في هذا المشروع؛ يمكنك حفظ المصروف بدون صورة أو وضع رابط خارجي للفاتورة.',
    receiptUrlPlaceholder: 'أو ألصق رابط الفاتورة https://... (اختياري)',
    viewReceipt: 'عرض الفاتورة',
    reasonLabel: 'سبب التعديل أو الحذف (إجباري)',
    reasonPlaceholder: 'اكتب السبب للتوثيق في سجل التدقيق...',
    reasonRequiredError: 'يجب إدخال سبب واضح للتعديل أو الحذف.',
    recurringBadge: 'تلقائي شهري',
    recurringTitleLabel: 'عنوان المصروف الشهري',
    recurringTitlePlaceholder: 'مثال: إيجار المحل أو اشتراك الإنترنت',
    dayOfMonthLabel: 'يوم الاستحقاق من الشهر (1-31)',
    activeToggleLabel: 'مفعّل (يتولد تلقائياً مرة واحدة شهرياً)',
    categoryNameArLabel: 'الاسم بالعربية',
    categoryNameEnLabel: 'الاسم بالإنجليزية',
    categoryNameFrLabel: 'الاسم بالفرنسية',
    hideCategory: 'إخفاء',
    showCategory: 'إظهار',
    emptyTitle: 'لا توجد مصروفات مسجلة',
    emptyDesc: 'ابدأ بتسجيل أول مصروف تشغيلي أو فعّل المصروفات الشهرية المتكررة.',
    emptyRecurring: 'لا توجد مصروفات متكررة بعد (مثل الإيجار والإنترنت).',
    createdSuccess: 'تم تسجيل المصروف بنجاح.',
    updatedSuccess: 'تم تحديث المصروف وتوثيق السبب.',
    deletedSuccess: 'تم حذف المصروف وتوثيق السبب.',
    recurringSavedSuccess: 'تم حفظ المصروف المتكرر.',
    recurringDeletedSuccess: 'تم حذف المصروف المتكرر.',
    categorySavedSuccess: 'تم حفظ تصنيف المصروفات.',
    payrollExcludedNote: 'ملاحظة: رواتب العمال المدفوعة لا تُضاف هنا؛ وتُحتسب تلقائياً في التقارير من قسم الرواتب.',
  },
  reports: {
    title: 'التقارير والتحليلات',
    subtitle: 'المبيعات، المخزون، الربح الصافي، الحضور، وتصدير CSV / PDF',
    presetToday: 'اليوم',
    presetWeek: 'الأسبوع',
    presetMonth: 'الشهر',
    presetCustom: 'فترة مخصصة',
    fromDateLabel: 'من تاريخ',
    toDateLabel: 'إلى تاريخ',
    workerFilterLabel: 'العامل (اختياري)',
    shiftFilterLabel: 'الوردية (اختياري)',
    refreshButton: 'تحديث التقرير',
    netProfitSectionTitle: 'تفصيل الربح الصافي للفترة',
    formulaHint: 'المبيعات − تكلفة الوصفات − المصروفات − الرواتب المدفوعة',
    salesRevenueLabel: 'إجمالي المبيعات (المكتملة)',
    cogsLabel: 'تكلفة المواد المستهلكة (الوصفات)',
    grossProfitLabel: 'إجمالي الهامش (قبل المصروفات)',
    expensesTotalLabel: 'المصروفات التشغيلية',
    paidPayrollLabel: 'الرواتب المدفوعة (من كشوف الرواتب)',
    netProfitLabel: 'الربح الصافي',
    completedOrdersLabel: 'الطلبات المكتملة',
    unitsSoldLabel: 'القطع المباعة',
    avgOrderValueLabel: 'متوسط قيمة الطلب',
    cancelledOrdersLabel: 'الطلبات الملغاة',
    cancelledExcludedNote: 'مستثناة من إجمالي المبيعات والربح',
    salesByProductTitle: 'المبيعات حسب المنتج',
    salesByCategoryTitle: 'المبيعات حسب الفئة',
    salesByWorkerTitle: 'الأداء حسب العامل',
    peakHoursTitle: 'ساعات الذروة',
    expensesByCategoryTitle: 'المصروفات حسب التصنيف',
    inventoryReportTitle: 'تقرير المخزون والاستهلاك',
    consumptionTitle: 'الاستهلاك من المبيعات',
    wasteTitle: 'الهدر والتالف',
    lowAndNegativeTitle: 'تنبيهات المخزون (منخفض / سالب)',
    inventoryValuationLabel: 'قيمة المخزون الحالي',
    attendanceReportTitle: 'ملخص الحضور الشهري',
    attendanceMonthLabel: 'شهر الحضور',
    ordersCountSuffix: 'طلب',
    unitsSuffix: 'وحدة',
    uncategorizedLabel: 'أخرى',
    printTitle: 'التقرير المالي والتشغيلي',
    periodLabel: 'الفترة:',
    generatedAtLabel: 'تاريخ الإصدار:',
  },
  shiftClosings: {
    title: 'إغلاق الورديات',
    subtitle: 'مطابقة النقد الفعلي في الصندوق مع المبيعات المتوقعة والفروقات',
    workerCloseShiftButton: 'إغلاق الوردية',
    workerShiftClosedBadge: 'الوردية مغلقة اليوم',
    modalTitle: 'إغلاق الوردية اليومية',
    modalSubtitle: 'احسب المبلغ النقدي الموجود فعلياً في الصندوق لمطابقته مع مبيعات الوردية.',
    dateLabel: 'التاريخ',
    shiftLabel: 'الوردية',
    ordersCountLabel: 'الطلبات المكتملة',
    expectedCashLabel: 'المبيعات النقدية المتوقعة',
    actualCashLabel: 'النقد الموجود فعلياً في الصندوق (د.ت)',
    actualCashPlaceholder: 'مثال: 245.500',
    differenceLabel: 'الفرق (الفعلي − المتوقع)',
    noteLabel: 'ملاحظات الإغلاق (اختياري)',
    notePlaceholder: 'مثال: فكة متبقية أو ملاحظة صندوق...',
    submitButton: 'تأكيد وحفظ إغلاق الوردية',
    submitting: 'جاري الحفظ...',
    alreadyClosedTitle: 'تم إغلاق هذه الوردية مسبقاً اليوم',
    alreadyClosedDesc: 'لا يمكن إغلاق نفس الوردية مرتين في نفس اليوم. المدير فقط يمكنه التعديل.',
    createdSuccess: 'تم حفظ إغلاق الوردية بنجاح.',
    offlineBlockedError: 'إغلاق الوردية يتطلب اتصالاً بالإنترنت لضمان مطابقة المبيعات.',
    diffExact: 'مطابق تماماً',
    diffSurplus: 'زيادة في الصندوق',
    diffShortage: 'نقص في الصندوق',
    alertThresholdExceeded: 'تجاوز حد التنبيه',
    filterAll: 'الكل',
    filterFlagged: 'فروقات متجاوزة للحد',
    emptyTitle: 'لا توجد إغلاقات مسجلة',
    emptyDesc: 'عند قيام العمال بإغلاق الوردية ستظهر السجلات والفروقات هنا.',
    adminEditButton: 'تعديل (المدير)',
    adminEditTitle: 'تعديل سجل إغلاق الوردية',
    adminEditDesc: 'يتطلب تعديل المبلغ الفعلي إدخال سبب واضح للتوثيق في سجل التدقيق.',
    editReasonLabel: 'سبب التعديل (إجباري)',
    editReasonPlaceholder: 'مثال: إعادة عدّ الصندوق أو خطأ إدخال رقمي...',
    reasonRequiredError: 'يجب إدخال سبب واضح لتعديل إغلاق الوردية.',
    editedBadge: 'معدّل من المدير',
    updatedSuccess: 'تم تحديث إغلاق الوردية وتوثيق السبب.',
    computedExpectedCashLabel: 'المبيعات المحسوبة من الطلبات',
    expectedCashMismatchBadge: 'تعارض في المبلغ المتوقع',
    expectedCashMismatchDesc: 'تنبيه: المبلغ المتوقع المسجَّل يختلف عن مجموع الطلبات المكتملة الفعلية.',
  },
  notifications: {
    title: 'الإشعارات',
    markAllRead: 'تعليم الكل كمقروء',
    emptyTitle: 'لا توجد إشعارات',
    emptyDesc: 'ستظهر هنا التنبيهات التشغيلية وطلبات العمال وقرارات المدير.',
    unreadLabel: 'غير مقروء',
    newBadge: 'جديد',
    types: {
      cancel_request: 'طلب إلغاء طلبية',
      advance_request: 'طلب سلفة جديد',
      low_stock: 'تنبيه انخفاض المخزون',
      negative_stock: 'مخزون سالب',
      forgot_checkout: 'نسيان تسجيل الانصراف (> 14 ساعة)',
      shift_closing_diff: 'فرق في إغلاق الوردية',
      cancel_reviewed_approved: 'تمت الموافقة على طلب الإلغاء',
      cancel_reviewed_rejected: 'تم رفض طلب الإلغاء',
      advance_reviewed_approved: 'تمت الموافقة على طلب السلفة',
      advance_reviewed_rejected: 'تم رفض طلب السلفة',
      payroll_approved: 'تم اعتماد كشف راتبك الشهري',
    },
  },
  owner: {
    title: 'إدارة المقاهي',
    subtitle: 'إنشاء مقاهٍ مستقلة وإدارة حالاتها وأدمن كل مقهى مع عزل كامل للبيانات',
    standaloneBadge: 'لوحة المالك المستقلة',
    createCafeButton: 'إنشاء مقهى جديد',
    createCafeTitle: 'إنشاء مقهى جديد وحساب أدمنه',
    searchPlaceholder: 'ابحث باسم المقهى، الرمز، أو الأدمن...',
    totalCafes: 'إجمالي المقاهي',
    activeCafes: 'مقاهٍ فعّالة',
    suspendedCafes: 'مقاهٍ موقوفة',
    emptyTitle: 'لا توجد مقاهٍ بعد',
    emptyDesc: 'ابدأ بإنشاء أول مقهى مستقل مع أدمنه الخاص.',
    cafeNameLabel: 'اسم المقهى',
    cafeNamePlaceholder: 'مثال: مقهى النخيل',
    cafeCodeLabel: 'رمز المقهى (فريد)',
    cafeCodePlaceholder: 'مثال: palm-cafe',
    cafeCodeHint: 'أحرف إنجليزية صغيرة وأرقام وشرطة (-) فقط، من حرفين إلى 40 حرفاً.',
    adminSectionTitle: 'بيانات أدمن المقهى',
    adminFullNameLabel: 'الاسم الكامل للأدمن',
    adminFullNamePlaceholder: 'مثال: سليم الماجري',
    adminUsernameLabel: 'اسم المستخدم',
    adminUsernamePlaceholder: 'مثال: salim.admin',
    adminPasswordLabel: 'كلمة المرور',
    adminPasswordPlaceholder: '8 أحرف على الأقل',
    adminPhoneLabel: 'رقم الهاتف',
    adminPhonePlaceholder: 'مثال: 20123456',
    adminLoginHint: 'يدخل هذا الأدمن وعماله بإدخال رمز المقهى واسم المستخدم وكلمة المرور.',
    cafeCodeBadge: 'الرمز:',
    adminLabel: 'الأدمن:',
    createdAtLabel: 'تاريخ الإنشاء:',
    legacyBadge: 'المقهى الأول',
    editNameAction: 'تعديل الاسم',
    editNameTitle: 'تعديل اسم المقهى',
    suspendAction: 'إيقاف المقهى',
    activateAction: 'تفعيل المقهى',
    toggleConfirmTitle: 'تغيير حالة المقهى',
    toggleConfirmSuspendDesc: 'سيؤدي إيقاف المقهى إلى منع أدمنه وعماله من الدخول أو تنفيذ أي عمليات حتى إعادة تفعيله.',
    toggleConfirmActivateDesc: 'سيتم إعادة تفعيل المقهى والسماح لأدمنه وعماله بالوصول مجدداً.',
    createdSuccess: 'تم إنشاء المقهى وحساب الأدمن بنجاح.',
    updatedSuccess: 'تم تحديث اسم المقهى بنجاح.',
    statusChangedSuccess: 'تم تحديث حالة المقهى بنجاح.',
    noAdminLinked: 'غير محدد',
    createdHandoffNotice: 'سلّم بيانات الدخول للأدمن واطلب منه تغيير كلمة المرور فوراً.',
    tempPasswordLabel: 'كلمة المرور المؤقتة:',
    copyCredentialsButton: 'نسخ بيانات الدخول',
    credentialsCopied: 'تم النسخ',
  },
  customers: {
    title: 'الحرفاء والمديونية',
    subtitle: 'إدارة حسابات الدفع بالآجل، سقف التدين، وقائمة الحرفاء المديونين',
    workerSubtitle: 'قائمة الحرفاء المديونين وتسجيل دفعات السداد النقدية',
    searchPlaceholder: 'ابحث باسم الحريف أو الهاتف...',
    filterIndebted: 'المديونون',
    filterAll: 'كل الحرفاء',
    filterNearLimit: 'قريب / عند السقف',
    addCustomer: 'إضافة حريف',
    editCustomer: 'تعديل الحريف وسقف الدين',
    deleteCustomer: 'حذف الحريف',
    deleteConfirmTitle: 'حذف حساب الحريف',
    deleteConfirmDesc: 'هل أنت متأكد من حذف هذا الحريف؟ لن يؤثر ذلك على الطلبات المسجلة سابقاً.',
    hasDebtDeleteError: 'لا يمكن حذف حريف لديه دين قائم. سدّد الدين أولاً أو قم بإيقاف الدين له.',
    totalDebtKpi: 'إجمالي الديون المستحقة',
    indebtedCountKpi: 'حرفاء مديونون',
    totalCustomersKpi: 'إجمالي الحرفاء',
    nearOrOverLimitKpi: 'قريب / بلغ السقف',
    fullNameLabel: 'اسم الحريف',
    fullNamePlaceholder: 'مثال: سامي بن عمار',
    phoneLabel: 'رقم الهاتف',
    phonePlaceholder: 'مثال: 22334455',
    noteLabel: 'ملاحظة',
    notePlaceholder: 'مثال: زبون يومي، يعمل بالمكتب المجاور...',
    creditLimitLabel: 'سقف التدين المسموح (د.ت)',
    creditLimitHint: 'الحد الأقصى للطلب بالآجل لهذا الحريف (0 = ممنوع الدين).',
    statusLabel: 'حالة الشراء بالآجل',
    statusActive: 'مفعّل للدين',
    statusBlocked: 'موقوف عن الدين',
    currentDebtLabel: 'الدين الحالي',
    availableCreditLabel: 'الرصيد المتاح',
    utilizationLabel: 'نسبة الاستهلاك',
    totalCreditSalesLabel: 'مجموع الآجل',
    totalPaidLabel: 'إجمالي المسدّد',
    recordPaymentButton: 'سداد دفعة',
    paymentTitle: 'تسجيل دفعة سداد نقدية',
    paymentAmountLabel: 'المبلغ المدفوع نقداً (د.ت)',
    paymentFullButton: 'سداد كامل الدين',
    paymentNoteLabel: 'ملاحظة السداد (اختياري)',
    paymentNotePlaceholder: 'مثال: دفعة نقدية جزئية...',
    paymentConfirmButton: 'تأكيد استلام المبلغ',
    paymentSuccess: 'تم تسجيل الدفعة وتحديث دين الحريف بنجاح.',
    historyButton: 'كشف الحساب',
    historyTitle: 'سجل حركات الحريف',
    noHistory: 'لا توجد حركات دين أو سداد مسجلة لهذا الحريف بعد.',
    txTypeCreditSale: 'شراء بالآجل',
    txTypePayment: 'دفعة سداد نقدي',
    txTypeCreditCancel: 'إلغاء طلب بالآجل',
    balanceAfterLabel: 'الرصيد بعد العملية:',
    ceilingSettingsTitle: 'إعدادات سقف التدين العام',
    ceilingSettingsDesc: 'حدّد السقف الافتراضي للحرفاء الجدد، والحد الأقصى المسموح به لأي حريف (0 = بلا حد أقصى عام).',
    defaultLimitLabel: 'السقف الافتراضي عند الإضافة (د.ت)',
    maxCapLabel: 'الحد الأقصى العام للسقف (د.ت)',
    maxCapHint: 'أدخل 0 للسماح بأي سقف مخصص لكل حريف، أو حدّد سقفاً أعلى لا يُتجاوز.',
    saveCeilingSettings: 'حفظ إعدادات السقف',
    ceilingSettingsSaved: 'تم حفظ إعدادات سقف التدين بنجاح.',
    exceedsMaxCapError: 'سقف الحريف يتجاوز الحد الأقصى العام ({max} د.ت).',
    nearLimitBadge: 'قريب من السقف',
    atLimitBadge: 'بلغ السقف',
    blockedBadge: 'موقوف عن الدين',
    createdSuccess: 'تمت إضافة الحريف وتحديد سقف التدين بنجاح.',
    updatedSuccess: 'تم تحديث بيانات الحريف وسقف التدين.',
    deletedSuccess: 'تم حذف حساب الحريف.',
    emptyIndebtedTitle: 'لا يوجد حرفاء مديونون حالياً',
    emptyIndebtedDesc: 'جميع الحرفاء سددوا مستحقاتهم بالكامل.',
    emptyAllTitle: 'لا يوجد حرفاء مسجلون بعد',
    emptyAllDesc: 'أضف الحرفاء الدائمين وحدّد سقف التدين لكل حريف لتفعيل البيع بالآجل.',
    workerManageAction: 'المديونون والسداد',
  },
};
