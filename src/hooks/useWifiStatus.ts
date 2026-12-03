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

  const refresh = useCallback(async () => {
    mockWifiProvider.setAllowedNetworks(allowedNetworks);
    const [info, connected] = await Promise.all([
      provider.getCurrentNetwork(),
      provider.isConnectedToCafe(allowedNetworks),
    ]);
    setNetwork(info);
    setIsCafeWifi(connected);
    setMockStateValue(mockWifiProvider.getMockState());
  }, [provider, JSON.stringify(allowedNetworks)]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const handler = () => {
      void refresh();
    };
    window.addEventListener(WIFI_MOCK_EVENT, handler);
    return () => window.removeEventListener(WIFI_MOCK_EVENT, handler);
  }, [refresh]);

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
    mockState,
    refresh,
    setMockState,
    toggleSimulatedWifi,
  };
}
