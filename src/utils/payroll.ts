import {
  AttendanceDeductionBreakdown,
  AttendanceRecord,
  CafeAttendanceSettings,
  CashAdvance,
  LanguageCode,
  PayrollAdjustmentItem,
  PayrollAdvanceLine,
  PayrollSlip,
  Shift,
  UserAccount,
} from '../types/models';
import {
  calculateWorkerAbsencesForMonth,
  getEffectiveLateMinutes,
} from './attendance';
import {roundTND} from './units';

export function buildAttendanceDeductionBreakdown(params: {
  worker: UserAccount;
  attendanceRecords: AttendanceRecord[];
  monthKey: string;
  settings: CafeAttendanceSettings;
  shifts?: Shift[];
  existingOverride?: {overridden: boolean; appliedAmount: number};
  now?: Date;
}): AttendanceDeductionBreakdown {
  const {
    worker,
    attendanceRecords,
    monthKey,
    settings,
    shifts = [],
    existingOverride,
    now,
  } = params;
  const monthRecs = attendanceRecords.filter(
    (r) => r.workerUid === worker.uid && r.monthKey === monthKey
  );
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));

  const presentDateKeys = new Set<string>();
  let totalLateMinutes = 0;
  for (const r of monthRecs) {
    presentDateKeys.add(r.dateKey);
    const shift = shiftMap.get(r.shiftId || worker.shiftId);
    totalLateMinutes += getEffectiveLateMinutes(
      r,
      shift,
      settings.lateToleranceMinutes
    );
  }

  const absentDays = calculateWorkerAbsencesForMonth(
    worker,
    presentDateKeys,
    monthKey,
    now
  );

  const enabled = Boolean(settings.autoAttendanceDeductionEnabled);
  const latePenaltyPerMinute = Math.max(0, Number(settings.latePenaltyPerMinute || 0));
  const absencePenaltyPerDay = Math.max(0, Number(settings.absencePenaltyPerDay || 0));

  const lateDeductionAmount = enabled
    ? roundTND(totalLateMinutes * latePenaltyPerMinute)
    : 0;
  const absenceDeductionAmount = enabled
    ? roundTND(absentDays * absencePenaltyPerDay)
    : 0;
  const totalCalculated = roundTND(lateDeductionAmount + absenceDeductionAmount);

  const isOverridden = Boolean(existingOverride?.overridden);
  const appliedAmount = isOverridden
    ? roundTND(Math.max(0, existingOverride?.appliedAmount ?? 0))
    : totalCalculated;

  return {
    enabled,
    totalLateMinutes,
    latePenaltyPerMinute,
    lateDeductionAmount,
    absentDays,
    absencePenaltyPerDay,
    absenceDeductionAmount,
    totalCalculated,
    appliedAmount,
    overridden: isOverridden,
  };
}

export function allocateAdvanceInstallments(params: {
  workerAdvances: CashAdvance[];
  monthKey: string;
  availableAfterDeductions: number;
}): {
  lines: PayrollAdvanceLine[];
  totalAdvancesDeducted: number;
  carriedOverAdvanceAmount: number;
} {
  const {workerAdvances, monthKey, availableAfterDeductions} = params;

  const eligible = workerAdvances
    .filter(
      (adv) =>
        adv.status === 'active' &&
        adv.remainingBalance > 0 &&
        adv.advanceDate.slice(0, 7) <= monthKey &&
        !(adv.deferredMonths || []).includes(monthKey)
    )
    .sort((a, b) => {
      const dateCmp = a.advanceDate.localeCompare(b.advanceDate);
      return dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
    })
    .slice(0, 20);

  let remainingBudget = roundTND(Math.max(0, availableAfterDeductions));
  const lines: PayrollAdvanceLine[] = [];
  let totalAdvancesDeducted = 0;
  let carriedOverAdvanceAmount = 0;

  for (const adv of eligible) {
    const plannedAmount = roundTND(
      Math.max(0, Math.min(adv.remainingBalance, adv.installmentAmount))
    );
    if (plannedAmount <= 0) continue;

    const deductedAmount = roundTND(Math.min(plannedAmount, remainingBudget));
    const carriedOverAmount = roundTND(Math.max(0, plannedAmount - deductedAmount));

    remainingBudget = roundTND(Math.max(0, remainingBudget - deductedAmount));
    totalAdvancesDeducted = roundTND(totalAdvancesDeducted + deductedAmount);
    carriedOverAdvanceAmount = roundTND(carriedOverAdvanceAmount + carriedOverAmount);

    lines.push({
      advanceId: adv.id,
      plannedAmount,
      deductedAmount,
      carriedOverAmount,
      note: (adv.note || '').slice(0, 200),
    });
  }

  return {
    lines,
    totalAdvancesDeducted,
    carriedOverAdvanceAmount,
  };
}

export function recomputePayrollFields(params: {
  baseSalary: number;
  bonuses: PayrollAdjustmentItem[];
  deductions: PayrollAdjustmentItem[];
  attendanceBreakdown: AttendanceDeductionBreakdown;
  workerAdvances: CashAdvance[];
  monthKey: string;
}) {
  const safeBase = roundTND(Math.max(0, params.baseSalary));
  const totalBonuses = roundTND(
    params.bonuses.reduce((sum, b) => sum + Math.max(0, b.amount), 0)
  );
  const totalManualDeductions = roundTND(
    params.deductions.reduce((sum, d) => sum + Math.max(0, d.amount), 0)
  );
  const attendanceDeductionAmount = roundTND(
    Math.max(0, params.attendanceBreakdown.appliedAmount)
  );

  const availableBeforeAdvances = roundTND(
    Math.max(
      0,
      safeBase + totalBonuses - totalManualDeductions - attendanceDeductionAmount
    )
  );

  const advResult = allocateAdvanceInstallments({
    workerAdvances: params.workerAdvances,
    monthKey: params.monthKey,
    availableAfterDeductions: availableBeforeAdvances,
  });

  const netSalary = roundTND(
    Math.max(0, availableBeforeAdvances - advResult.totalAdvancesDeducted)
  );

  return {
    baseSalary: safeBase,
    totalBonuses,
    totalManualDeductions,
    attendanceDeductionAmount,
    advanceInstallments: advResult.lines,
    totalAdvancesDeducted: advResult.totalAdvancesDeducted,
    carriedOverAdvanceAmount: advResult.carriedOverAdvanceAmount,
    netSalary,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildStandalonePayslipHtml(params: {
  slip: PayrollSlip;
  cafeName: string;
  language: LanguageCode;
  currencyShort: string;
  labels: {
    printTitle: string;
    periodLabel: string;
    workerInfoLabel: string;
    statusLabel: string;
    baseSalaryLabel: string;
    bonusesTitle: string;
    deductionsTitle: string;
    attendanceBreakdownTitle: string;
    advanceInstallmentsTitle: string;
    netSalaryLabel: string;
    paymentMethodCash: string;
    signatureWorker: string;
    signatureAdmin: string;
  };
}): string {
  const {slip, cafeName, language, currencyShort, labels} = params;
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const fmt = (n: number) => `${n.toFixed(3)} ${escapeHtml(currencyShort)}`;

  const bonusRows = slip.bonuses
    .map(
      (b) =>
        `<tr><td>${escapeHtml(b.reason)} (${escapeHtml(b.dateKey)})</td><td class="num">+${fmt(b.amount)}</td></tr>`
    )
    .join('');

  const deductionRows = slip.deductions
    .map(
      (d) =>
        `<tr><td>${escapeHtml(d.reason)} (${escapeHtml(d.dateKey)})</td><td class="num">-${fmt(d.amount)}</td></tr>`
    )
    .join('');

  const advanceRows = slip.advanceInstallments
    .map(
      (a) =>
        `<tr><td>${escapeHtml(a.note || labels.advanceInstallmentsTitle)}</td><td class="num">-${fmt(a.deductedAmount)}</td></tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="${language}" dir="${dir}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(labels.printTitle)} - ${escapeHtml(slip.workerFullName)} (${escapeHtml(slip.monthKey)})</title>
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', Tahoma, Arial, sans-serif; color: #1c1917; background: #fff; margin: 0; padding: 24px; direction: ${dir}; }
  .sheet { max-width: 720px; margin: 0 auto; border: 1px solid #d6d3d1; border-radius: 12px; padding: 24px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #3B2314; padding-bottom: 14px; margin-bottom: 18px; }
  .brand { font-size: 20px; font-weight: 800; color: #3B2314; }
  .title { font-size: 16px; font-weight: 700; margin-top: 4px; }
  .meta { font-size: 13px; color: #57534e; line-height: 1.6; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 18px; background: #fafaf9; padding: 12px; border-radius: 8px; border: 1px solid #e7e5e4; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }
  th, td { padding: 8px 10px; border-bottom: 1px solid #e7e5e4; text-align: start; }
  th { background: #f5f5f4; font-weight: 700; }
  .num { text-align: end; font-variant-numeric: tabular-nums; font-weight: 600; direction: ltr; }
  .net-box { display: flex; justify-content: space-between; align-items: center; background: #3B2314; color: #fff; padding: 14px 18px; border-radius: 10px; font-size: 16px; font-weight: 800; margin-top: 8px; }
  .signs { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-top: 40px; padding-top: 16px; }
  .sign-box { border-top: 1px dashed #a8a29e; padding-top: 8px; font-size: 12px; color: #57534e; text-align: center; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">${escapeHtml(cafeName)}</div>
        <div class="title">${escapeHtml(labels.printTitle)}</div>
      </div>
      <div class="meta">
        <div><strong>${escapeHtml(labels.periodLabel)}:</strong> ${escapeHtml(slip.monthKey)}</div>
        <div><strong>${escapeHtml(labels.statusLabel)}:</strong> ${escapeHtml(slip.status)}</div>
        <div>${escapeHtml(labels.paymentMethodCash)}</div>
      </div>
    </div>
    <div class="grid">
      <div><strong>${escapeHtml(labels.workerInfoLabel)}:</strong> ${escapeHtml(slip.workerFullName)} (@${escapeHtml(slip.workerUsername)})</div>
      <div class="num"><strong>${escapeHtml(labels.baseSalaryLabel)}:</strong> ${fmt(slip.baseSalary)}</div>
    </div>
    <table>
      <tbody>
        <tr><td><strong>${escapeHtml(labels.baseSalaryLabel)}</strong></td><td class="num">${fmt(slip.baseSalary)}</td></tr>
        ${bonusRows}
        ${deductionRows}
        <tr><td>${escapeHtml(labels.attendanceBreakdownTitle)}</td><td class="num">-${fmt(slip.attendanceDeductionAmount)}</td></tr>
        ${advanceRows}
      </tbody>
    </table>
    <div class="net-box">
      <span>${escapeHtml(labels.netSalaryLabel)}</span>
      <span>${fmt(slip.netSalary)}</span>
    </div>
    <div class="signs">
      <div class="sign-box">${escapeHtml(labels.signatureWorker)}</div>
      <div class="sign-box">${escapeHtml(labels.signatureAdmin)}</div>
    </div>
  </div>
</body>
</html>`;
}
