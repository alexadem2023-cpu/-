import {ApprovedWifiNetwork, WifiNetworkInfo, WifiProvider} from '../types/models';
import {matchesAllowedNetworks, normalizeBssid, normalizeSsid} from './wifiProvider';

/**
 * ============================================================================
 * CapacitorWifiProvider (READY FOR ANDROID CONVERSION - INACTIVE IN WEB BUILD)
 * ============================================================================
 *
 * كيف يتم تفعيله عند التحويل إلى تطبيق أندرويد عبر Capacitor:
 * 1. ثبّت حزمة الواي فاي الأصلية:
 *    npm install @capgo/capacitor-wifi
 *    npx cap sync android
 *
 * 2. أضف الأذونات التالية في android/app/src/main/AndroidManifest.xml:
 *    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
 *    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
 *    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
 *    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
 *
 *    ملاحظة أندرويد مهمة (Android 9+):
 *    نظام أندرويد يمنع قراءة اسم الشبكة (SSID) وعنوان الراوتر (BSSID) ما لم:
 *    - يوافق المستخدم على إذن الموقع الدقيق (ACCESS_FINE_LOCATION).
 *    - تكون خدمة الموقع (GPS / Location) مفعلة في الهاتف.
 *
 * 3. استبدل استدعاءات Placeholder أدناه باستدعاءات CapacitorWifi الفعلية:
 *    import { CapacitorWifi } from '@capgo/capacitor-wifi';
 */

interface CapacitorWifiPluginShape {
  checkPermissions?: () => Promise<{location?: string}>;
  requestPermissions?: () => Promise<{location?: string}>;
  getSsid?: () => Promise<{ssid?: string}>;
  getBssid?: () => Promise<{bssid?: string}>;
}

export class CapacitorWifiProvider implements WifiProvider {
  private getNativeWifiPlugin(): CapacitorWifiPluginShape | null {
    if (typeof window === 'undefined') return null;
    const cap = (
      window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          Plugins?: Record<string, unknown>;
        };
      }
    ).Capacitor;

    if (!cap?.isNativePlatform?.()) {
      return null;
    }

    // Supports either @capgo/capacitor-wifi ('CapacitorWifi') or @capacitor-community/wifi ('Wifi')
    const plugin = cap.Plugins?.CapacitorWifi || cap.Plugins?.Wifi;
    return (plugin as CapacitorWifiPluginShape) || null;
  }

  public async getCurrentNetwork(): Promise<WifiNetworkInfo> {
    const plugin = this.getNativeWifiPlugin();

    if (!plugin) {
      return {
        ssid: null,
        bssid: null,
        isWifiEnabled: false,
        permissionStatus: 'unknown',
        errorCode: 'not_supported',
      };
    }

    try {
      // 1. Check & request runtime Location permission required by Android to read SSID/BSSID
      if (plugin.checkPermissions && plugin.requestPermissions) {
        let perm = await plugin.checkPermissions();
        if (perm.location !== 'granted') {
          perm = await plugin.requestPermissions();
        }
        if (perm.location !== 'granted') {
          return {
            ssid: null,
            bssid: null,
            isWifiEnabled: false,
            permissionStatus: 'denied',
            errorCode: 'permission_denied',
          };
        }
      }

      // 2. Read SSID & BSSID from native Wi-Fi manager
      const [ssidRes, bssidRes] = await Promise.all([
        plugin.getSsid ? plugin.getSsid() : Promise.resolve({ssid: ''}),
        plugin.getBssid ? plugin.getBssid() : Promise.resolve({bssid: ''}),
      ]);

      const rawSsid = normalizeSsid(ssidRes?.ssid).replace(/^"|"$/g, '');
      const rawBssid = normalizeBssid(bssidRes?.bssid);

      // Android returns "<unknown ssid>" or "02:00:00:00:00:00" when GPS/Location is turned off
      if (
        rawSsid === '<unknown ssid>' ||
        rawBssid === '02:00:00:00:00:00'
      ) {
        return {
          ssid: null,
          bssid: null,
          isWifiEnabled: true,
          permissionStatus: 'location_disabled',
          errorCode: 'gps_disabled',
        };
      }

      if (!rawSsid || !rawBssid) {
        return {
          ssid: null,
          bssid: null,
          isWifiEnabled: false,
          permissionStatus: 'granted',
          errorCode: 'wifi_disabled',
        };
      }

      return {
        ssid: rawSsid,
        bssid: rawBssid,
        isWifiEnabled: true,
        permissionStatus: 'granted',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('location') && (msg.includes('off') || msg.includes('disabled') || msg.includes('gps'))) {
        return {
          ssid: null,
          bssid: null,
          isWifiEnabled: true,
          permissionStatus: 'location_disabled',
          errorCode: 'gps_disabled',
        };
      }
      if (msg.includes('permission') || msg.includes('denied')) {
        return {
          ssid: null,
          bssid: null,
          isWifiEnabled: false,
          permissionStatus: 'denied',
          errorCode: 'permission_denied',
        };
      }
      return {
        ssid: null,
        bssid: null,
        isWifiEnabled: false,
        permissionStatus: 'unknown',
        errorCode: 'wifi_disabled',
      };
    }
  }

  public async isConnectedToCafe(
    expected?: string | ApprovedWifiNetwork[]
  ): Promise<boolean> {
    const info = await this.getCurrentNetwork();
    if (!info.isWifiEnabled || !info.ssid || !info.bssid) {
      return false;
    }

    if (Array.isArray(expected)) {
      if (expected.length === 0) return false;
      return matchesAllowedNetworks(info, expected);
    }

    if (typeof expected === 'string' && expected.trim()) {
      return normalizeSsid(info.ssid) === normalizeSsid(expected);
    }

    return false;
  }
}

export const capacitorWifiProvider = new CapacitorWifiProvider();
