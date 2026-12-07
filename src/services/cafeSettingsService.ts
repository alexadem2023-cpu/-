import {
  doc,
  DocumentData,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  ApprovedWifiNetwork,
  CafeAttendanceSettings,
  CafeAttendanceSettingsInput,
  UserAccount,
} from '../types/models';
import {requireCafeId} from '../utils/formatters';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {normalizeBssid, normalizeSsid} from './wifiProvider';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

export function createDefaultCafeSettings(cafeId: string = ''): CafeAttendanceSettings {
  return {
    cafeId,
    allowedNetworks: [],
    lateToleranceMinutes: 10,
    earlyLeaveToleranceMinutes: 10,
    mockModeEnabled: false,
    autoAttendanceDeductionEnabled: false,
    latePenaltyPerMinute: 0.05,
    absencePenaltyPerDay: 25,
    shiftClosingDiffThreshold: 5,
    defaultCustomerCreditLimit: 50,
    maxCustomerCreditLimit: 0,
    updatedBy: '',
    updatedAt: null,
  };
}

export function mapCafeSettingsDoc(
  cafeId: string,
  data: DocumentData
): CafeAttendanceSettings {
  const rawNetworks = Array.isArray(data.allowedNetworks)
    ? data.allowedNetworks
    : [];
  const allowedNetworks: ApprovedWifiNetwork[] = rawNetworks
    .filter(
      (n): n is {ssid: unknown; bssid: unknown} =>
        typeof n === 'object' && n !== null
    )
    .map((n) => ({
      ssid: normalizeSsid(String(n.ssid || '')),
      bssid: normalizeBssid(String(n.bssid || '')),
    }))
    .filter((n) => n.ssid.length > 0 && n.bssid.length > 0)
    .slice(0, 10);

  return {
    cafeId: String(data.cafeId || cafeId),
    allowedNetworks,
    lateToleranceMinutes:
      typeof data.lateToleranceMinutes === 'number'
        ? Math.max(0, Math.min(180, Math.round(data.lateToleranceMinutes)))
        : 10,
    earlyLeaveToleranceMinutes:
      typeof data.earlyLeaveToleranceMinutes === 'number'
        ? Math.max(0, Math.min(180, Math.round(data.earlyLeaveToleranceMinutes)))
        : 10,
    mockModeEnabled:
      typeof data.mockModeEnabled === 'boolean' ? data.mockModeEnabled : false,
    autoAttendanceDeductionEnabled:
      typeof data.autoAttendanceDeductionEnabled === 'boolean'
        ? data.autoAttendanceDeductionEnabled
        : false,
    latePenaltyPerMinute:
      typeof data.latePenaltyPerMinute === 'number'
        ? Math.max(0, Math.min(1000, Number(data.latePenaltyPerMinute.toFixed(3))))
        : 0.05,
    absencePenaltyPerDay:
      typeof data.absencePenaltyPerDay === 'number'
        ? Math.max(0, Math.min(5000, Number(data.absencePenaltyPerDay.toFixed(3))))
        : 25,
    shiftClosingDiffThreshold:
      typeof data.shiftClosingDiffThreshold === 'number'
        ? Math.max(0, Math.min(10000, Number(data.shiftClosingDiffThreshold.toFixed(3))))
        : 5,
    defaultCustomerCreditLimit:
      typeof data.defaultCustomerCreditLimit === 'number'
        ? Math.max(0, Math.min(1000000, Number(data.defaultCustomerCreditLimit.toFixed(3))))
        : 50,
    maxCustomerCreditLimit:
      typeof data.maxCustomerCreditLimit === 'number'
        ? Math.max(0, Math.min(1000000, Number(data.maxCustomerCreditLimit.toFixed(3))))
        : 0,
    updatedBy: String(data.updatedBy || ''),
    updatedAt: toDate(data.updatedAt),
  };
}

export function subscribeToCafeSettings(
  cafeId: string,
  onData: (settings: CafeAttendanceSettings) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData(createDefaultCafeSettings(''));
    return () => {};
  }
  const path = `cafeSettings/${cafeId}`;
  return onSnapshot(
    doc(db, 'cafeSettings', cafeId),
    (snap) => {
      if (!snap.exists()) {
        onData(createDefaultCafeSettings(cafeId));
      } else {
        onData(mapCafeSettingsDoc(cafeId, snap.data()));
      }
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function saveCafeSettings(
  adminUser: UserAccount,
  input: CafeAttendanceSettingsInput
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  const cleanedNetworks: ApprovedWifiNetwork[] = input.allowedNetworks
    .map((n) => ({
      ssid: normalizeSsid(n.ssid).slice(0, 64),
      bssid: normalizeBssid(n.bssid).slice(0, 32),
    }))
    .filter((n) => n.ssid.length > 0 && n.bssid.length > 0)
    .slice(0, 10);

  const lateToleranceMinutes = Math.max(
    0,
    Math.min(180, Math.round(Number(input.lateToleranceMinutes) || 0))
  );
  const earlyLeaveToleranceMinutes = Math.max(
    0,
    Math.min(180, Math.round(Number(input.earlyLeaveToleranceMinutes) || 0))
  );

  const autoAttendanceDeductionEnabled = Boolean(
    input.autoAttendanceDeductionEnabled
  );
  const latePenaltyPerMinute = Math.max(
    0,
    Math.min(1000, Number((Number(input.latePenaltyPerMinute) || 0).toFixed(3)))
  );
  const absencePenaltyPerDay = Math.max(
    0,
    Math.min(5000, Number((Number(input.absencePenaltyPerDay) || 0).toFixed(3)))
  );
  const shiftClosingDiffThreshold = Math.max(
    0,
    Math.min(10000, Number((Number(input.shiftClosingDiffThreshold ?? 5) || 0).toFixed(3)))
  );

  const defaultCustomerCreditLimit = Math.max(
    0,
    Math.min(1000000, Number((Number(input.defaultCustomerCreditLimit ?? 50) || 0).toFixed(3)))
  );
  const maxCustomerCreditLimit = Math.max(
    0,
    Math.min(1000000, Number((Number(input.maxCustomerCreditLimit ?? 0) || 0).toFixed(3)))
  );

  const batch = writeBatch(db);
  batch.set(doc(db, 'cafeSettings', cafeId), {
    cafeId,
    allowedNetworks: cleanedNetworks,
    lateToleranceMinutes,
    earlyLeaveToleranceMinutes,
    mockModeEnabled: Boolean(input.mockModeEnabled),
    autoAttendanceDeductionEnabled,
    latePenaltyPerMinute,
    absencePenaltyPerDay,
    shiftClosingDiffThreshold,
    defaultCustomerCreditLimit,
    maxCustomerCreditLimit,
    updatedBy: adminUser.uid,
    updatedAt: serverTimestamp(),
  });

  const auditRef = createAuditDocRef();
  batch.set(
    auditRef,
    buildAuditPayload({
      id: auditRef.id,
      cafeId,
      action: 'UPDATE_WIFI_SETTINGS',
      targetUid: cafeId,
      targetUsername: cafeId,
      performedByUid: adminUser.uid,
      performedByUsername: adminUser.username,
      details: `networks=${cleanedNetworks.length}, lateTol=${lateToleranceMinutes}m, earlyTol=${earlyLeaveToleranceMinutes}m, mock=${Boolean(input.mockModeEnabled)}, autoDed=${autoAttendanceDeductionEnabled}, diffAlert=${shiftClosingDiffThreshold.toFixed(3)}`,
    })
  );

  await batch.commit();
}
