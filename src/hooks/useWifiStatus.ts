import {useCallback, useEffect, useState} from 'react';
import {
  DEFAULT_ALLOWED_NETWORKS,
  mockWifiProvider,
  MockWifiState,
  WIFI_MOCK_EVENT,
} from '../services/wifiProvider';
import {getWifiProvider} from '../services/wifiProviderFactory';
import {CafeAttendanceSettings, WifiNetworkInfo} from '../types/models';

export function useWifiStatus(settings?: CafeAttendanceSettings | null) {
  const mockModeEnabled = settings?.mockModeEnabled ?? false;
  const allowedNetworks =
    settings?.allowedNetworks && settings.allowedNetworks.length > 0
      ? settings.allowedNetworks
      : mockModeEnabled
        ? DEFAULT_ALLOWED_NETWORKS
        : [];

  const [network, setNetwork] = useState<WifiNetworkInfo>({
    ssid: null,
    bssid: null,
    isWifiEnabled: true,
  });
  const [isCafeWifi, setIsCafeWifi] = useState(false);
  const [mockState, setMockStateValue] = useState<MockWifiState>(() =>
    mockWifiProvider.getMockState()
  );

  const {provider, isMock, isNativeCapacitor} = getWifiProvider(mockModeEnabled);
  const webMockBlocked = !isNativeCapacitor && !mockModeEnabled;

  const refresh = useCallback(async () => {
    if (webMockBlocked) {
      setNetwork({
        ssid: null,
        bssid: null,
        isWifiEnabled: false,
        permissionStatus: 'granted',
      });
      setIsCafeWifi(false);
      return;
    }
    mockWifiProvider.setAllowedNetworks(allowedNetworks);
    const [info, connected] = await Promise.all([
      provider.getCurrentNetwork(),
      provider.isConnectedToCafe(allowedNetworks),
    ]);
    setNetwork(info);
    setIsCafeWifi(connected);
    setMockStateValue(mockWifiProvider.getMockState());
  }, [provider, webMockBlocked, JSON.stringify(allowedNetworks)]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const handler = () => {
      void refresh();
    };
    const visibilityHandler = () => {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    };
    window.addEventListener(WIFI_MOCK_EVENT, handler);
    window.addEventListener('focus', handler);
    window.addEventListener('online', handler);
    document.addEventListener('visibilitychange', visibilityHandler);

    let intervalId: number | undefined;
    if (isNativeCapacitor && !mockModeEnabled) {
      intervalId = window.setInterval(() => {
        void refresh();
      }, 15000);
    }

    return () => {
      window.removeEventListener(WIFI_MOCK_EVENT, handler);
      window.removeEventListener('focus', handler);
      window.removeEventListener('online', handler);
      document.removeEventListener('visibilitychange', visibilityHandler);
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
    };
  }, [refresh, isNativeCapacitor, mockModeEnabled]);

  const setMockState = useCallback(
    async (state: MockWifiState) => {
      mockWifiProvider.setMockState(state);
      await refresh();
    },
    [refresh]
  );

  const toggleSimulatedWifi = useCallback(async () => {
    const next: MockWifiState = mockState === 'cafe' ? 'other' : 'cafe';
    await setMockState(next);
  }, [mockState, setMockState]);

  return {
    network,
    isCafeWifi,
    isMock,
    isNativeCapacitor,
    webMockBlocked,
    mockState,
    refresh,
    setMockState,
    toggleSimulatedWifi,
  };
}
