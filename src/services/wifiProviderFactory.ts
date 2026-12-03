import {WifiProvider} from '../types/models';
import {capacitorWifiProvider} from './capacitorWifiProvider';
import {mockWifiProvider} from './wifiProvider';

export interface ResolvedWifiProvider {
  provider: WifiProvider;
  isMock: boolean;
  isNativeCapacitor: boolean;
}

export function isCapacitorNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (
    window as unknown as {
      Capacitor?: {
        isNativePlatform?: () => boolean;
      };
    }
  ).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

/**
 * Single central factory choosing between MockWifiProvider (Web / Test Mode)
 * and CapacitorWifiProvider (Native Android Build with mockModeEnabled === false).
 */
export function getWifiProvider(mockModeEnabled: boolean = false): ResolvedWifiProvider {
  const isNative = isCapacitorNativeRuntime();

  if (isNative && !mockModeEnabled) {
    return {
      provider: capacitorWifiProvider,
      isMock: false,
      isNativeCapacitor: true,
    };
  }

  return {
    provider: mockWifiProvider,
    isMock: true,
    isNativeCapacitor: isNative,
  };
}
