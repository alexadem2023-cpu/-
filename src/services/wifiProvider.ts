import {ApprovedWifiNetwork, WifiNetworkInfo, WifiProvider} from '../types/models';

export type MockWifiState = 'cafe' | 'other' | 'disconnected';

const STATE_STORAGE_KEY = 'cafe_mock_wifi_state';
const LEGACY_STORAGE_KEY = 'cafe_mock_wifi_connected';
export const WIFI_MOCK_EVENT = 'cafe-wifi-mock-changed';

export const DEFAULT_ALLOWED_NETWORKS: ApprovedWifiNetwork[] = [
  {
    ssid: 'Cafe_Main_WiFi',
    bssid: '00:11:22:33:44:55',
  },
];

export function normalizeBssid(bssid: string | null | undefined): string {
  return (bssid || '').trim().toUpperCase();
}

export function normalizeSsid(ssid: string | null | undefined): string {
  return (ssid || '').trim();
}

export function matchesAllowedNetworks(
  info: WifiNetworkInfo,
  allowedNetworks: ApprovedWifiNetwork[]
): boolean {
  if (!info.isWifiEnabled || !info.ssid || !info.bssid) {
    return false;
  }
  const currentSsid = normalizeSsid(info.ssid);
  const currentBssid = normalizeBssid(info.bssid);
  if (!currentSsid || !currentBssid) {
    return false;
  }

  return allowedNetworks.some(
    (net) =>
      normalizeSsid(net.ssid) === currentSsid &&
      normalizeBssid(net.bssid) === currentBssid
  );
}

/**
 * Mock implementation of WifiProvider for web & local testing before Capacitor native plugin integration.
 * Supports 3 explicit test states: 'cafe', 'other', and 'disconnected'.
 */
export class MockWifiProvider implements WifiProvider {
  private allowedNetworks: ApprovedWifiNetwork[] = DEFAULT_ALLOWED_NETWORKS;

  public setAllowedNetworks(networks: ApprovedWifiNetwork[]): void {
    this.allowedNetworks =
      networks.length > 0 ? networks : DEFAULT_ALLOWED_NETWORKS;
  }

  public getMockState(): MockWifiState {
    if (typeof window === 'undefined') return 'cafe';
    const saved = window.localStorage.getItem(STATE_STORAGE_KEY);
    if (saved === 'cafe' || saved === 'other' || saved === 'disconnected') {
      return saved;
    }
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === 'false') return 'other';
    return 'cafe';
  }

  public setMockState(state: MockWifiState): void {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STATE_STORAGE_KEY, state);
      window.localStorage.setItem(LEGACY_STORAGE_KEY, String(state === 'cafe'));
      window.dispatchEvent(new CustomEvent(WIFI_MOCK_EVENT));
    }
  }

  public setSimulatedConnected(connected: boolean): void {
    this.setMockState(connected ? 'cafe' : 'other');
  }

  public async getCurrentNetwork(): Promise<WifiNetworkInfo> {
    const state = this.getMockState();

    if (state === 'disconnected') {
      return {
        ssid: null,
        bssid: null,
        isWifiEnabled: false,
        permissionStatus: 'granted',
        errorCode: 'wifi_disabled',
      };
    }

    if (state === 'other') {
      return {
        ssid: 'External_Network',
        bssid: 'AA:BB:CC:DD:EE:FF',
        isWifiEnabled: true,
        permissionStatus: 'granted',
      };
    }

    const target = this.allowedNetworks[0] || DEFAULT_ALLOWED_NETWORKS[0];
    return {
      ssid: target.ssid,
      bssid: normalizeBssid(target.bssid),
      isWifiEnabled: true,
      permissionStatus: 'granted',
    };
  }

  public async isConnectedToCafe(
    expected?: string | ApprovedWifiNetwork[]
  ): Promise<boolean> {
    const info = await this.getCurrentNetwork();
    if (!info.isWifiEnabled || !info.ssid || !info.bssid) {
      return false;
    }

    if (typeof expected === 'string') {
      const targetSsid = normalizeSsid(expected);
      const matchingNet = this.allowedNetworks.find(
        (n) => normalizeSsid(n.ssid) === targetSsid
      );
      if (matchingNet) {
        return matchesAllowedNetworks(info, [matchingNet]);
      }
      return normalizeSsid(info.ssid) === targetSsid;
    }

    const targetList =
      Array.isArray(expected) && expected.length > 0
        ? expected
        : this.allowedNetworks;

    return matchesAllowedNetworks(info, targetList);
  }
}

export const wifiProvider = new MockWifiProvider();
export const mockWifiProvider = wifiProvider;
